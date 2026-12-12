/* Real extension, disposable Chromium profile and two loopback fixture hosts. No internet is needed. */
const {chromium}=require(process.env.BC_PLAYWRIGHT || "playwright-core");
const {mkdtempSync,rmSync}=require("node:fs"), {tmpdir}=require("node:os"), path=require("node:path");
const assert=require("node:assert/strict"), http=require("node:http");
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,description) {
  const end=Date.now()+7000;
  while(Date.now()<end){if(await fn()) return;await delay(40);}
  throw Error("Timed out: "+description);
}
function tone() {
  const rate=11025, samples=rate*2, data=Buffer.alloc(44+samples*2);
  data.write("RIFF"); data.writeUInt32LE(data.length-8,4); data.write("WAVEfmt ",8);
  data.writeUInt32LE(16,16); data.writeUInt16LE(1,20); data.writeUInt16LE(1,22);
  data.writeUInt32LE(rate,24); data.writeUInt32LE(rate*2,28); data.writeUInt16LE(2,32);
  data.writeUInt16LE(16,34); data.write("data",36); data.writeUInt32LE(samples*2,40);
  for (let n=0;n<samples;n++) data.writeInt16LE(Math.round(2800*Math.sin(n*2*Math.PI*440/rate)),44+n*2);
  return data;
}
(async()=>{
  const dir=path.resolve(process.env.BC_EXTENSION_DIR || path.join(__dirname,"../browser")), profile=mkdtempSync(path.join(tmpdir(),"bc-popup-"));
  const sample=tone();
  const pageHTML=`<!doctype html><html><body>
    <article id="safe">Bread recipe reel<video id="ordinary" width="220" height="60" loop src="/clip.wav"></video></article>
    <article id="avengers">Avengers reminder<video id="topic" width="220" height="60" controls src="/clip.wav"></video></article>
    <article id="night">Movie night</article><article id="general">Ending explained</article><article id="custom">#StarHarborSpoilers</article>
    <button id="start">Play recipe</button>
    <script>
      start.onclick=async()=>{
        if(!window.meter){const ac=new AudioContext();window.meter=ac.createAnalyser();ac.createMediaElementSource(ordinary).connect(meter).connect(ac.destination);await ac.resume();}
        ordinary.volume=.65;await ordinary.play();
      };
      requestAnimationFrame(()=>{window.firstFrame={curtain:getComputedStyle(document.documentElement).opacity==="0",marked:avengers.inert,videoHidden:getComputedStyle(topic).opacity==="0" || getComputedStyle(topic).visibility==="hidden"};});
    </script></body></html>`;
  const server=http.createServer((req,res)=>{
    if (req.url==="/clip.wav") {res.setHeader("Content-Type","audio/wav");res.end(sample);return;}
    res.setHeader("Content-Type","text/html; charset=utf-8");res.end(pageHTML);
  });
  await new Promise(done=>server.listen(0,"127.0.0.1",done));
  const base="http://127.0.0.1:"+server.address().port, other="http://localhost:"+server.address().port;
  let ctx;
  try {
    ctx=await chromium.launchPersistentContext(profile,{channel:process.env.BC_CHROMIUM?undefined:"chromium",headless:true,
      executablePath:process.env.BC_CHROMIUM || undefined,args:["--mute-audio","--disable-extensions-except="+dir,"--load-extension="+dir]});
    const worker=ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker"), page=ctx.pages()[0];
    // Route the actual default host to an in-memory fixture. No request leaves the test.
    await ctx.route("https://x.com/**",route=>route.fulfill(route.request().url().endsWith("/clip.wav") ? {contentType:"audio/wav",body:sample} : {contentType:"text/html",body:pageHTML}));
    await page.goto("https://x.com/beforecredits-test"); await page.waitForFunction(()=>window.firstFrame);
    const socialFrame=await page.evaluate(()=>window.firstFrame);
    assert.ok(socialFrame.curtain || (socialFrame.marked && socialFrame.videoHidden),"fresh default social feed protected by first paint");
    const socialId=await worker.evaluate(async()=>(await chrome.tabs.query({url:"https://x.com/*"}))[0].id);
    assert.equal(await worker.evaluate(async id=>(await chrome.tabs.get(id)).mutedInfo.muted,socialId),false,"social host uses per-match silencing");
    await page.goto(base);
    await page.waitForFunction(()=>window.firstFrame);
    assert.deepEqual(await page.evaluate(()=>window.firstFrame),{curtain:false,marked:false,videoHidden:false});
    const tab=await worker.evaluate(async url=>(await chrome.tabs.query({url:url+"/*"}))[0].id,base);
    const muted=()=>worker.evaluate(async id=>(await chrome.tabs.get(id)).mutedInfo.muted,tab);
    await until(async()=>!await muted(),"ordinary site keeps its sound");
    const cdp=await ctx.newCDPSession(page), opened=ctx.waitForEvent("page");
    await cdp.send("Target.createTarget",{url:worker.url().replace(/worker\.js$/,"popup.html"),background:true});
    const popup=await opened;
    const errors=[];
    popup.on("pageerror", error=>errors.push(error.message));
    await popup.setViewportSize({width:392,height:600});
    const check=async id=>popup.locator("#"+id).check({force:true}), uncheck=async id=>popup.locator("#"+id).uncheck({force:true});
    const blocked=async id=>page.locator("#"+id).evaluate(e=>e.inert);
    const read=()=>worker.evaluate(()=>chrome.storage.local.get(null));
    await popup.getByText("Site off",{exact:true}).waitFor();
    assert.equal(await popup.locator("#soundFx").isChecked(),false);
    assert.equal(await popup.locator("#coverAllMedia").isChecked(),false);
    assert.equal(await popup.locator("#general").isChecked(),false);
    assert.equal(await popup.locator("#hostname").textContent(),"127.0.0.1");
    assert.equal(await popup.getByRole("switch",{name:/Protect this site/}).count(),1);
    assert.equal(await popup.locator("#toggle").isVisible(),false);
    const resetSite=popup.getByRole("button",{name:"Use site default",exact:true});
    assert.equal(await resetSite.isVisible(),false,"no reset for an inherited site");
    await check("site"); await popup.getByText("Guard on",{exact:true}).waitFor();
    assert.equal(await resetSite.isVisible(),true,"show reset for an explicit opt-in");
    await until(async()=>await blocked("avengers") && !await muted(),"one-click topic protection");
    await page.reload(); await page.waitForFunction(()=>window.firstFrame);
    const first=await page.evaluate(()=>window.firstFrame);
    assert.ok(first.curtain || (first.marked && first.videoHidden),"previously opted-in site protected by first animation frame");
    await page.locator("#start").click();
    await page.waitForFunction(()=>{
      if(!window.meter || ordinary.paused || ordinary.muted || ordinary.volume!==.65 || ordinary.currentTime<.12) return false;
      const bins=new Uint8Array(meter.frequencyBinCount);meter.getByteFrequencyData(bins);return bins.some(value=>value>30);
    });
    assert.equal(await muted(),false);
    assert.equal(await page.locator("#topic").evaluate(v=>v.muted && v.paused),true);
    assert.equal(await blocked("general"),false,"general pack is inactive on first install");
    console.log("PASS matching reel silenced, unrelated reel advancing with decoded sound and original tab mute state");
    await check("general"); await until(()=>blocked("general"),"explicit general preset");
    await uncheck("doomsday"); await until(async()=>!await blocked("avengers") && await blocked("general"),"disable only Avengers");
    await uncheck("general"); await until(async()=>!await blocked("general"),"disable general pack");
    await popup.getByText("No filters",{exact:true}).waitFor();
    await popup.locator("#title").fill("Star Harbor"); await popup.locator("#add").click();
    await until(()=>blocked("custom"),"custom title immediately catches compact spoiler hashtag");
    await popup.locator("#title").fill(" star harbor "); await popup.locator("#add").click();
    await popup.getByText("That title is already active.").waitFor();
    assert.deepEqual((await read()).titles,["Star Harbor"]);
    await popup.locator("#title").fill("");
    await popup.getByText("Test a caption").click();
    const caption=popup.locator("#caption"),match=popup.locator("#match");
    await caption.fill("#StarHarborSpoilers"); assert.match(await match.textContent(),/^Text match/);
    const localOnly="A quiet recipe with cardamom";
    await caption.fill(localOnly); assert.match(await match.textContent(),/^No text match/);
    assert.ok(!JSON.stringify(await read()).includes(localOnly),"test caption stays out of storage");
    await caption.fill("Movie night");
    await popup.getByText("My extra words").click();
    await popup.locator("#terms").fill("A".repeat(121));
    await popup.getByText("Save on this device").click();
    await popup.getByText(/up to 100 phrases/).waitFor();
    assert.deepEqual((await read()).terms || [],[],"no silent truncation of custom phrases");
    await popup.locator("#terms").fill("Movie night");
    assert.match(await match.textContent(),/^No text match/,"only saved words are used");
    await popup.getByText("Save on this device").click(); await until(()=>blocked("night"),"save custom words");
    await until(async()=>/^Text match/.test(await match.textContent()),"saved words update an open caption check");
    await popup.getByText("Test a caption").click();
    await popup.getByRole("button",{name:"Remove Star Harbor"}).click();
    await until(async()=>!await blocked("custom"),"remove custom pack");
    await until(()=>popup.evaluate(()=>document.activeElement.id==="title"),"focus returns after removing last title");
    await popup.getByText("My extra words").click();
    console.log("PASS duplicate title, length validation, saved-only local caption test and removal focus");
    await check("doomsday"); await check("general");
    await popup.getByText("Reveal this page…").click();
    assert.equal(await popup.evaluate(()=>document.activeElement.id),"cancel");
    await popup.keyboard.press("Escape");
    assert.equal(await popup.evaluate(()=>document.activeElement.id),"toggle");
    await popup.getByText("Reveal this page…").click(); await popup.getByText("Keep protection on").click();
    assert.equal(await page.locator("html").getAttribute("data-bc-mode"),"guard");
    await popup.getByText("Reveal this page…").click(); await popup.getByText("Yes, reveal for 15 seconds").click();
    await page.waitForSelector("[data-bc-mode=revealed]"); await popup.getByText("Cover again now").click();
    await page.waitForSelector("[data-bc-mode=guard]");
    console.log("PASS local custom/title packs, independent presets, confirm/cancel reveal and re-cover");
    await check("coverAllMedia");
    await until(async()=>await muted() && await page.locator("#ordinary").evaluate(v=>v.muted && v.paused),"opt-in covers ordinary reel and mutes tab");
    await check("soundFx");
    await until(async()=> (await worker.evaluate(()=>chrome.runtime.getContexts({contextTypes:["OFFSCREEN_DOCUMENT"]}))).length===1,"isolated audio document");
    await delay(850);
    const played=await worker.evaluate(()=>playFx("slam"));
    assert.equal(played.played,true,"real Web Audio context accepted the shutter cue");
    assert.equal(await muted(),true,"protected tab stays muted during extension-owned audio");
    const rate=await worker.evaluate(()=>playFx("bounce")); assert.equal(rate.played,false);
    await uncheck("soundFx"); await until(async()=>!(await read()).soundFx,"FX disabled");
    await uncheck("coverAllMedia");
    await until(async()=>!await muted() && await page.locator("#ordinary").evaluate(v=>!v.muted),"leaving all-media restores extension-owned mute");
    assert.equal(await popup.locator("#general").isChecked(),true,"saved general preset survives changes to media mode");
    console.log("PASS all-media opt-in, offscreen FX, rate limit, restore and saved preset persistence");
    const sibling=await ctx.newPage(); await sibling.goto(base+"/sibling");
    await sibling.waitForSelector("[data-bc-mode=guard]"); await delay(350);
    const baseline=(await read()).bounceToday.total;
    const add=p=>p.evaluate(()=>{const a=document.createElement("article");a.textContent="Avengers";document.body.append(a);});
    await Promise.all([add(page),add(sibling)]);
    await until(async()=>(await read()).bounceToday.total===baseline+2,"two concurrent tab increments");
    await until(async()=>Number((await popup.locator("#total").innerText()).toString().replace(/,/g,""))===baseline+2,"live daily count");
    await worker.evaluate(()=>chrome.storage.local.set({bounceToday:{day:"1999-12-31",total:99}}));
    await add(page); await until(async()=>(await read()).bounceToday.total===1,"local date rollover");
    await sibling.close();
    await check("strict"); await until(async()=>!!(await read()).strict,"strict mode saved");
    await until(()=>worker.evaluate(async()=>{
      const [script]=await chrome.scripting.getRegisteredContentScripts({ids:["bc-first-paint"]});
      return script?.matches.includes("http://*/*");
    }),"strict curtain registered before navigating");
    await popup.getByText("Reveal this page…").click();
    const response=await page.goto(other);
    assert.equal(response?.status(),200,"second fixture host must serve the test page");
    await page.waitForSelector("[data-bc-mode=guard]"); await page.waitForFunction(()=>window.firstFrame);
    await popup.getByText("localhost",{exact:true}).waitFor();
    await popup.getByText("Reveal this page…").waitFor();
    assert.equal(await popup.locator("#cancel").isVisible(),false,"a new page requires a fresh reveal confirmation");
    const strictFrame=await page.evaluate(()=>window.firstFrame); assert.ok(strictFrame.curtain || strictFrame.marked);
    assert.equal(await muted(),false,"strict site coverage does not select all-media muting");
    assert.equal(await page.locator("#ordinary").evaluate(v=>v.muted),false);
    assert.equal(await resetSite.isVisible(),false,"no reset on a second host inheriting strict mode");
    await uncheck("site");
    await popup.getByText("Site off",{exact:true}).waitFor();
    await page.goto(base); await page.waitForSelector("[data-bc-mode=guard]");
    await popup.getByText("127.0.0.1",{exact:true}).waitFor();
    await uncheck("site");
    await until(async()=>!(await blocked("avengers")) && !(await muted()),"explicit site exception even in strict mode");
    await page.reload(); await page.waitForFunction(()=>window.firstFrame);
    assert.deepEqual(await page.evaluate(()=>window.firstFrame),{curtain:false,marked:false,videoHidden:false});
    assert.deepEqual((await read()).sites,{"127.0.0.1":false,localhost:false});
    await resetSite.click();
    await popup.getByText("Guard on",{exact:true}).waitFor();
    assert.equal(await resetSite.isVisible(),false);
    assert.equal(await popup.locator("#site").isChecked(),true,"reset inherits strict mode");
    assert.equal(await popup.evaluate(()=>document.activeElement.id),"site","focus moves to the site switch");
    assert.deepEqual((await read()).sites,{localhost:false},"only the selected hostname is removed");
    await until(()=>worker.evaluate(async()=>{
      const [script]=await chrome.scripting.getRegisteredContentScripts({ids:["bc-first-paint"]});
      return script?.excludeMatches?.length===1 && script.excludeMatches[0]==="*://localhost/*";
    }),"strict first-paint exception removed for the current host only");
    await uncheck("strict");
    await popup.getByText("Site off",{exact:true}).waitFor();
    await check("site");
    await check("coverAllMedia");
    await until(muted,"explicit opt-in owns the tab mute");
    await resetSite.click();
    await popup.getByText("Site off",{exact:true}).waitFor();
    await until(async()=>!await muted() && !await blocked("avengers"),"reset opt-in releases the tab and media");
    assert.deepEqual((await read()).sites,{localhost:false});
    assert.equal((await read()).coverAllMedia,true,"reset preserves the global media setting");
    await uncheck("coverAllMedia");
    await check("site");
    console.log("PASS site reset follows strict mode, preserves the other host and restores owned mute");
    await popup.getByText("Guard on",{exact:true}).waitFor();
    await popup.setViewportSize({width:320,height:500});
    assert.ok(await popup.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"narrow popup fits without horizontal scrolling");
    await popup.setViewportSize({width:392,height:600});
    assert.deepEqual(errors,[],"popup script errors");
    console.log("PASS keyboard cancellation, navigation revokes confirmation, narrow popup layout and no popup exceptions");
    if(process.env.BC_POPUP_SCREENSHOT) {
      assert.equal(await popup.locator("details[open]").count(),0);
      await popup.locator("body").screenshot({path:process.env.BC_POPUP_SCREENSHOT});
    }
    console.log("PASS cross-tab counter concurrency, local day rollover, strict first paint, explicit per-site exception and owned mute restoration");
    await worker.evaluate(async()=>{
      const {sites}=await chrome.storage.local.get({sites:{}});
      await chrome.storage.local.set({sites:{...sites,"x.com":false}});
    });
    await until(()=>worker.evaluate(async()=>{
      const [pass]=await chrome.scripting.getRegisteredContentScripts({ids:["bc-social-first-paint-exempt"]});
      return !!pass?.matches.includes("*://x.com/*");
    }),"default social exemption persisted");
    await page.goto("https://x.com/explicitly-off");await page.waitForFunction(()=>window.firstFrame);
    assert.deepEqual(await page.evaluate(()=>window.firstFrame),{curtain:false,marked:false,videoHidden:false});
    console.log("PASS excluded default social site is untouched on its first frame");
    await popup.getByText("x.com",{exact:true}).waitFor();
    await resetSite.click();
    await popup.getByText("Guard on",{exact:true}).waitFor();
    await until(()=>worker.evaluate(async()=>!(await chrome.scripting.getRegisteredContentScripts({ids:["bc-social-first-paint-exempt"]})).length),
      "reset removes the persistent social exemption");
    assert.deepEqual((await read()).sites,{"127.0.0.1":true,localhost:false});
    await page.reload(); await page.waitForFunction(()=>window.firstFrame);
    const resetFrame=await page.evaluate(()=>window.firstFrame);
    assert.ok(resetFrame.curtain || (resetFrame.marked && resetFrame.videoHidden),"social default restored by first paint");
    await worker.evaluate(async id=>chrome.tabs.update(id,{muted:true}),tab);
    assert.equal(await muted(),true,"simulate a tab mute left by a previous BeforeCredits version");
    const sw=await ctx.newCDPSession(popup);
    let active;
    sw.on("ServiceWorker.workerVersionUpdated",event=>{
      const found=event.versions.find(v=>v.scriptURL===worker.url() && v.runningStatus==="running");
      if(found) active=found.versionId;
    });
    await sw.send("ServiceWorker.enable");
    await until(()=>!!active,"locate the extension service worker");
    await sw.send("ServiceWorker.stopWorker",{versionId:active});
    await popup.evaluate(()=>chrome.runtime.sendMessage({type:"bc-sample-fx"}));
    await until(()=>popup.evaluate(async id=>!(await chrome.tabs.get(id)).mutedInfo.muted,tab),"worker startup clears an obsolete extension-owned mute");
    assert.deepEqual(await popup.evaluate(async()=>(await chrome.storage.local.get("sites")).sites),{"127.0.0.1":true,localhost:false});
    assert.equal(await resetSite.isVisible(),false,"worker restart keeps the social site on its default");
    console.log("PASS worker restart releases a mute left by an earlier extension version");
  } finally {
    if(ctx) await ctx.close(); server.closeAllConnections(); await new Promise(done=>server.close(done));
    rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
