/* BC_BROWSER=webkit or chromium. BC_USERSCRIPT optionally selects the exact shipped file.
 * Uses an in-memory userscript-manager adapter. All document navigations are intercepted
 * as synthetic fixtures; the isolated browser does not contact the simulated websites.
 */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const pw = require(process.env.BC_PLAYWRIGHT || "playwright-core");
const repo = path.resolve(__dirname,"..");
const engine = process.env.BC_BROWSER || "chromium";

async function main() {
  const build = fs.mkdtempSync(path.join(os.tmpdir(),"beforecredits-mobile-"));
  let browser;
  try {
    let file=process.env.BC_USERSCRIPT;
    if (!file) {
      execFileSync(process.env.PYTHON || "python",[path.join(repo,"mobile-web/build.py"),"--output",build]);
      file=path.join(build,"BeforeCredits.user.js");
    }
    const code=fs.readFileSync(file,"utf8");
    assert.ok(code.includes(fs.readFileSync(path.join(repo,"LICENSE"),"utf8").trim()));
    assert.ok(!/^\/\/\s+@(?:require|resource|updateURL|downloadURL)\b/m.test(code));
    browser=await pw[engine].launch({headless:true,
      ...(process.env.BC_CHROMIUM && engine==="chromium" ? {executablePath:process.env.BC_CHROMIUM} : {})});
    const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:"block"});
    const stored=new Map(), fetched=[], attempted=[], failures=[];
    let failRead, failWrite, holdWrite, releaseWrite;
    await context.exposeBinding("bcFixtureGet",(_,key,fallback)=>{
      if (key===failRead) throw Error("Unavailable");
      return stored.has(key)?stored.get(key):fallback;
    });
    await context.exposeBinding("bcFixtureSet",async (_,key,value)=>{
      if (key===failWrite) throw Error("Unavailable");
      if (key===holdWrite) {
        holdWrite=null;
        await new Promise(resolve=>{releaseWrite=resolve;});
      }
      stored.set(key,value);
    });
    // Playwright locators cannot pierce closed roots. Open just the controls
    // in the gesture fixtures. The privacy fixture uses the original DOM API
    // and a lexical manager stub, with no saved titles in exposed bindings.
    await context.addInitScript({content:`(() => {
      const privacy = location.pathname === "/private";
      if (!privacy) {
        const attach = Element.prototype.attachShadow;
        Element.prototype.attachShadow = function(options) {
          return attach.call(this, this.dataset.bcUi === "mobile-control" ? {...options, mode:"open"} : options);
        };
      }
      const GM = privacy ? {
        getValue: async (key,fallback) => key === "titles" ? ["Violet Atlas","Private Test Canary"] : fallback
      } : {
        getValue:(key,fallback)=>bcFixtureGet(key,fallback),
        setValue:(key,value)=>bcFixtureSet(key,value)
      };
      ${code}
    })();`});
    const movie=fs.readFileSync(path.join(repo,"browser/practice.webm")).toString("base64");
    // A silent PCM track exercises real unmuted audio playback without making a sound.
    const pcm=Buffer.alloc(44+8000); pcm.write("RIFF");pcm.writeUInt32LE(pcm.length-8,4);pcm.write("WAVEfmt ",8);
    pcm.writeUInt32LE(16,16);pcm.writeUInt16LE(1,20);pcm.writeUInt16LE(1,22);pcm.writeUInt32LE(8000,24);
    pcm.writeUInt32LE(16000,28);pcm.writeUInt16LE(2,32);pcm.writeUInt16LE(16,34);pcm.write("data",36);pcm.writeUInt32LE(pcm.length-44,40);
    const pixel="data:image/gif;base64,R0lGODlhAQABAIABAAAAAP///yH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==";
    const makeVideo=id=>`<video id="${id}" playsinline loop preload="metadata" style="width:280px;height:115px" src="data:video/webm;base64,${movie}"></video>`;
    const markup=`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body>
      <article id="normal">Weekend trail ride. <img id="pic" alt="Trail" src="${pixel}">${makeVideo("v")}
      <audio id="ordinary-audio" loop src="data:audio/wav;base64,${pcm.toString("base64")}"></audio>
      <button id="start-ordinary" onclick="for(const id of ['v','ordinary-audio'])document.getElementById(id).play().catch(e=>{document.getElementById(id).dataset.fixtureDecoder=e.name;});">Play trail recording</button></article>
      <article id="movie">Avengers: Doomsday schedule <img id="topic-pic" src="${pixel}">${makeVideo("topic-v")}</article>
      <article id="gen">Ending explained</article><article id="custom">Violet Atlas screening ${makeVideo("custom-v")}</article>
      <div style="height:1300px"></div></body>`;
    const local="http://127.0.0.1", ordinary="https://offsite.test", social="https://m.youtube.com";
    const fixtureOrigins=[local,ordinary,social];
    await context.route("**/*",async route=>{
      const request=route.request(), url=new URL(request.url());
      if (request.isNavigationRequest() && request.resourceType()==="document" && fixtureOrigins.includes(url.origin)) {
        fetched.push(url.origin); await route.fulfill({status:200,contentType:"text/html",body:markup});
      } else { attempted.push(request.url()); await route.abort(); }
    });
    const page=await context.newPage(); page.on("pageerror",e=>failures.push(String(e)));
    const host=page.locator("[data-bc-ui=mobile-control]");
    const tab=host.locator(".tab"), panel=host.getByRole("dialog");
    const control = name=>panel.getByRole("button",{name:new RegExp(name,"i")});
    const guarded=(id,flag)=>page.waitForFunction(([id,flag])=>document.getElementById(id)?.inert===flag,[id,flag]);
    const mode=value=>page.waitForFunction(x=>(document.documentElement.dataset.bcMode || "off")===x,value);
    async function openPanel() { if (!await panel.isVisible()) await tab.click(); await panel.waitFor(); }
    async function visit(url) { await page.goto(url,{waitUntil:"domcontentloaded"}); await tab.waitFor(); }

    await page.goto(social+"/private",{waitUntil:"domcontentloaded"});
    await host.waitFor(); await mode("guard"); await guarded("custom",true);
    const privateTab=await host.boundingBox();
    await page.touchscreen.tap(privateTab.x+privateTab.width/2,privateTab.y+privateTab.height/2);
    await page.waitForFunction(()=>document.querySelector("[data-bc-ui=mobile-control]").offsetHeight>100);
    assert.ok(await host.evaluate(el=>el.shadowRoot===null && !el.querySelector("textarea,input") &&
      !document.documentElement.outerHTML.includes("Private Test Canary")),"saved titles stay out of the page DOM");
    await page.keyboard.press("Escape");
    await page.waitForFunction(()=>document.querySelector("[data-bc-ui=mobile-control]").offsetHeight<100);

    await visit(local+"/cold"); await mode("off");
    assert.equal(await page.locator("html").evaluate(el=>getComputedStyle(el).opacity),"1");
    assert.equal(await page.locator("#pic").evaluate(el=>getComputedStyle(el).opacity),"1");
    assert.equal(await page.locator("#v").evaluate(el=>el.muted),false);
    await page.locator("#start-ordinary").click();
    // The Windows Playwright WebKit port can reject data-URI media even on an
    // exempt page. All engines still check zero pause/mute writes to neutral players.
    const playing=await page.waitForFunction(()=>["v","ordinary-audio"].every(id=>{const e=document.getElementById(id); return !e.paused && !e.muted && e.currentTime>0;}),null,{timeout:4000})
      .then(()=>true).catch(async error=>{
        const unavailable=await page.evaluate(()=>["v","ordinary-audio"].some(id=>document.getElementById(id).dataset.fixtureDecoder==="NotSupportedError"));
        if (engine==="webkit" && process.platform==="win32" && unavailable) return false;
        throw error;
      });
    await page.evaluate(()=>{
      window.ordinaryMediaWrites=[];
      const muted=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,"muted");
      for (const id of ["v","ordinary-audio"]) {
        const element=document.getElementById(id), pause=element.pause;
        element.pause=function(){window.ordinaryMediaWrites.push([id,"pause"]);return pause.call(this);};
        Object.defineProperty(element,"muted",{configurable:true,get(){return muted.get.call(this);},set(value){
          window.ordinaryMediaWrites.push([id,"muted",value]);muted.set.call(this,value);
        }});
      }
    });
    await openPanel(); await control("Protect this site").click(); await mode("guard");
    await guarded("movie",true); await guarded("gen",false); await guarded("custom",false);
    assert.equal(await control("Cover all media").getAttribute("aria-pressed"),"false");
    assert.equal(await control("General movie").getAttribute("aria-pressed"),"false");
    assert.deepEqual(await page.evaluate(()=>[window.ordinaryMediaWrites,...["v","ordinary-audio"].map(id=>document.getElementById(id).muted),
      getComputedStyle(document.querySelector("#pic")).opacity,document.querySelector("#topic-v").muted]),[[],false,false,"1",true]);
    if (playing) assert.equal(await page.evaluate(()=>["v","ordinary-audio"].every(id=>!document.getElementById(id).paused)),true);
    await control("Cover all media").click();
    await page.waitForFunction(()=>document.querySelector("#v").muted && document.querySelector("#v").paused && getComputedStyle(document.querySelector("#pic")).opacity==="0");
    await control("Cover all media").click();
    await page.waitForFunction(()=>!document.querySelector("#v").muted && getComputedStyle(document.querySelector("#pic")).opacity==="1");
    await control("Avengers").click(); await guarded("movie",false);
    await control("General movie").click(); await guarded("gen",true);
    await control("General movie").click(); await guarded("gen",false);
    const titles=panel.getByLabel("Your titles"), save=control("Save titles");
    for(const invalid of ["a".repeat(121), "!!!", Array.from({length:41},(_,i)=>"Title "+i).join("\n")]) {
      await titles.fill(invalid);
      await save.click();
      assert.equal(await titles.getAttribute("aria-invalid"),"true");
      assert.equal(await titles.inputValue(),invalid);
      assert.equal(stored.has("titles"),false);
    }
    await titles.fill("Violet Atlas\nViolet Atlas\nviolet atlas");
    await control("Save titles").click(); await guarded("custom",true);
    await panel.getByText("Titles saved on this device.").waitFor();
    assert.deepEqual(stored.get("titles"),["Violet Atlas"]);
    await panel.getByText("Test a caption").click();
    const caption=panel.getByLabel("Check text against active packs");
    await caption.fill("#VioletAtlasEnding");
    await panel.getByText(/^Text match\./).waitFor();
    await caption.fill("Trail ride");
    await panel.getByText(/^No text match\./).waitFor();
    assert.equal([...stored.values()].includes("Trail ride"),false);
    assert.equal(await control("Sound FX").getAttribute("aria-pressed"),"false");
    await control("Sound FX").click();
    assert.equal(await control("Sound FX").getAttribute("aria-pressed"),"true");
    assert.deepEqual(await page.evaluate(()=>[document.getElementById("v").muted,document.getElementById("custom-v").muted]),[false,true]);
    await control("Sound FX").click();
    await control("Reveal page").evaluate(el=>el.click()); await mode("guard");
    await control("Keep shield on").click();
    assert.equal(await host.locator("#bc-caption").inputValue(),"");
    await page.locator("#custom-v").scrollIntoViewIfNeeded();
    const card=page.locator("[data-bc-card=video]");
    await card.getByRole("button",{name:"Preview this video muted for 15 seconds"}).click();
    await page.waitForFunction(()=>document.querySelector("#custom-v").muted && document.querySelector("#custom-v").hasAttribute("data-bc-preview"));
    assert.equal(await card.locator(".watch").isVisible(),true);
    await card.getByRole("button",{name:"End muted preview and cover this video"}).click();
    await page.waitForFunction(()=>!document.querySelector("#custom-v").hasAttribute("data-bc-preview"));
    await openPanel(); await control("Reveal page").click(); await mode("revealed");
    assert.match(await tab.textContent(),/^Re-arm shield · \d+s$/);
    await page.evaluate(()=>history.pushState({},"","/route")); await mode("guard");
    await openPanel(); await control("Reveal page").click(); await mode("revealed");
    await tab.click(); await mode("guard");
    await visit(local+"/again"); await mode("guard"); await guarded("custom",true); await guarded("movie",false);
    await visit(ordinary+"/off"); await mode("off");
    await visit(social+"/default"); await mode("guard"); await guarded("custom",true);
    await openPanel(); await control("Protect all sites").click();
    assert.equal(await control("Protect all sites").getAttribute("aria-pressed"),"true");
    await visit(ordinary+"/strict"); await mode("guard");
    assert.equal(await page.locator("#v").evaluate(el=>el.muted),false,"Protect all sites must preserve ordinary media");
    await openPanel(); await control("Cover all media").click();
    await page.waitForFunction(()=>document.getElementById("v").muted);
    await visit(ordinary+"/strict-media"); await mode("guard");
    assert.equal(await page.locator("#v").evaluate(el=>el.muted),true,"explicitly saved all-media mode persists");
    await openPanel(); await control("Cover all media").click();
    await page.waitForFunction(()=>!document.getElementById("v").muted);
    await openPanel(); await control("Protect this site").click(); await mode("off");
    await visit(ordinary+"/exempt"); await mode("off");
    await visit(local+"/independent"); await mode("guard"); await guarded("custom",true);
    assert.equal(stored.get("strict"),true); assert.equal(stored.get("site:offsite.test"),false);
    assert.equal(stored.get("site:127.0.0.1"),true);
    // Simulate pre-upgrade choice: an explicit saved generic preset stays on.
    stored.set("presets",{doomsday:false,general:true});
    await visit(local+"/migrated"); await mode("guard"); await guarded("gen",true); await guarded("movie",false);
    await visit(ordinary+"/reset"); await mode("off"); await openPanel();
    await control("Use site default").click(); await mode("guard");
    await visit(ordinary+"/inherits"); await mode("guard"); await openPanel();
    assert.equal(await control("Use site default").count(),0);
    // A delayed storage write cannot discard the second gesture or finish last.
    holdWrite="presets";
    await control("General movie").tap(); await guarded("gen",false);
    await control("Avengers").tap(); await guarded("movie",true);
    releaseWrite();
    await panel.getByText("Saving on this device…").waitFor({state:"hidden"});
    assert.deepEqual(stored.get("presets"),{doomsday:true,general:false});
    failWrite="titles";
    await titles.fill("Silver Trail"); await save.click(); await guarded("custom",false);
    await panel.getByText(/^Titles apply only/).waitFor();
    await control("General movie").tap(); await guarded("gen",true);
    assert.equal(await panel.getByText(/^Some changes apply only/).isVisible(),true);
    assert.deepEqual(stored.get("titles"),["Violet Atlas"]);
    failWrite=null;
    await save.click(); await panel.getByText("Titles saved on this device.").waitFor();
    assert.deepEqual(stored.get("titles"),["Silver Trail"]);
    failRead="titles";
    await visit(local+"/read-error"); await openPanel();
    await panel.getByText(/^Some settings could not load/).waitFor();
    await titles.fill("Violet Atlas"); await save.click(); await guarded("custom",true);
    await panel.getByText(/^Titles apply only/).waitFor();
    assert.deepEqual(stored.get("titles"),["Silver Trail"],"unread settings must not be overwritten");
    failRead=null;

    for (const viewport of [{width:320,height:480},{width:568,height:320}]) {
      await page.setViewportSize(viewport);
      await visit(local+"/small"); await openPanel();
      assert.equal(await tab.getAttribute("aria-expanded"),"true");
      assert.ok(await panel.evaluate(el => {
        const rect=el.getBoundingClientRect();
        return rect.top>=0 && rect.left>=0 && rect.right<=innerWidth && rect.bottom<=innerHeight &&
          el.scrollWidth===el.clientWidth && [...el.querySelectorAll("button,summary,textarea")].every(control=>
            control.hidden || control.getBoundingClientRect().height>=44);
      }),"panel fits and buttons have 44px targets at "+viewport.width);
      await titles.focus(); await page.keyboard.press("Escape");
      assert.equal(await tab.getAttribute("aria-expanded"),"false");
      assert.equal(await tab.evaluate(el=>el.getRootNode().activeElement===el),true);
      await openPanel(); await control("Keep shield on").tap();
      assert.equal(await panel.isVisible(),false);
    }
    assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
    assert.ok(fetched.includes(social)); assert.deepEqual(attempted,[]); assert.deepEqual(failures,[]);
    console.log(engine+" mobile passed: "+(playing?"ordinary video/audio kept playing":"ordinary video/audio untouched (Windows WebKit fixture decoder unavailable)")+
      ", matching media, opt-in all-media scope, migration, site reset, caption checks, title limits, storage failures, rapid taps, small screens, keyboard focus, local FX, trusted previews, navigation and no external requests.");
  } finally {
    if (browser) await browser.close();
    fs.rmSync(build,{recursive:true,force:true});
  }
}
main().catch(err=>{console.error(err);process.exitCode=1;});
