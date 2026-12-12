/* Run with Playwright Chromium (see README). Uses an isolated disposable profile and loopback HTTP. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require(process.env.BC_PLAYWRIGHT || "playwright-core");
const extension = path.resolve(process.env.BC_EXTENSION_DIR || path.join(__dirname, "../browser"));
const fixture = '<html><head><title>Test feed</title></head><body><main id="feed"><article id="harmless">Meet at the cinema?</article><article id="topic"><p>Doctor <b>Doom</b> mention for testing only.</p></article><div id="chat"><div class="message-in" id="safe">Bring snacks</div></div><div id="clip"><p>Weekend camera roll</p><video id="video" src="/test.webm" autoplay loop></video><img alt="holiday" src="/icon.png"></div><iframe src="/embed"></iframe><div contenteditable="true" id="composer">Doomsday draft</div></main></body></html>';
async function main() {
  const server = http.createServer((req,res) => {
    const requested = req.url.split("?")[0];
    if (requested === "/test.webm" || requested === "/icon.png") {
      const clip = requested === "/test.webm";
      res.setHeader("Content-Type", clip ? "video/webm" : "image/png");
      const data = fs.readFileSync(path.join(extension,clip ? "practice.webm" : "icon48.png"));
      res.setHeader("Accept-Ranges","bytes");
      const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range || "");
      if (range) {
        const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),data.length-1):data.length-1;
        if(start>end){res.writeHead(416,{"Content-Range":"bytes */"+data.length});return res.end();}
        res.writeHead(206,{"Content-Range":"bytes "+start+"-"+end+"/"+data.length,"Content-Length":end-start+1});
        return res.end(data.subarray(start,end+1));
      }
      res.setHeader("Content-Length",data.length);return res.end(data);
    }
    res.setHeader("Content-Type","text/html; charset=utf-8");
    const firstFrame = "<script>requestAnimationFrame(()=>{window.testFirstFrame={firstTextCovered:getComputedStyle(document.documentElement).opacity==='0'||getComputedStyle(document.querySelector('#topic')).visibility==='hidden',firstVideoCovered:getComputedStyle(document.documentElement).opacity==='0'||getComputedStyle(document.querySelector('video')).opacity==='0'};});</script>";
    res.end(req.url === "/embed" ? "<body>Embedded fixture</body>" : fixture.replace("</body>",firstFrame+"</body>"));
  });
  await new Promise(ok => server.listen(0,"127.0.0.1",ok));
  const origin = "http://127.0.0.1:" + server.address().port;
  const profile = fs.mkdtempSync(path.join(os.tmpdir(),"beforecredits-browser-"));
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      executablePath: process.env.BC_CHROMIUM || undefined,
      channel: process.env.BC_CHROMIUM ? undefined : "chromium", headless:true,
      args:["--disable-extensions-except="+extension,"--load-extension="+extension,"--autoplay-policy=no-user-gesture-required"]
    });
    const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
    const page = context.pages()[0];
    const failures = [];
    page.on("pageerror", error => failures.push(String(error)));
    // Loopback is a work site by default. Opt this synthetic social fixture in via the real persisted settings.
    await worker.evaluate(async()=>{
      await chrome.storage.local.set({sites:{"127.0.0.1":true},coverAllMedia:true,presets:{doomsday:true,general:true}});
      for (let i=0;i<100;i++){
        const [guard]=await chrome.scripting.getRegisteredContentScripts({ids:["bc-first-paint"]});
        if(guard?.matches.includes("*://127.0.0.1/*"))return;
        await new Promise(done=>setTimeout(done,30));
      }
      throw Error("Saved fixture host was not registered for first paint");
    });
    await page.goto(origin);
    const tabId = await worker.evaluate(async origin => (await chrome.tabs.query({url:origin+"/*"}))[0].id, origin);
    const send = type => worker.evaluate(([id,type]) => chrome.tabs.sendMessage(id,{type},{frameId:0}),[tabId,type]);
    const wait = predicate => page.waitForFunction(predicate, undefined, {timeout:5000});
    await wait(() => document.documentElement.dataset.bcMode === "guard");
    await wait(() => Boolean(window.testFirstFrame));
    assert.deepEqual(await page.evaluate(()=>window.testFirstFrame),{firstTextCovered:true,firstVideoCovered:true});
    assert.equal(await page.locator("#harmless").evaluate(el=>getComputedStyle(el).visibility),"visible");
    assert.equal(await page.locator("#topic").evaluate(el=>el.inert && getComputedStyle(el).visibility==="hidden"),true);
    assert.equal(await page.locator("#composer").evaluate(el=>getComputedStyle(el).visibility),"visible");
    assert.equal(await page.locator("iframe").evaluate(el=>getComputedStyle(el).opacity),"0");
    assert.equal(await page.locator("#video").evaluate(el=>getComputedStyle(el).opacity==="0" && el.muted && el.paused),true);
    assert.equal((await send("bc-status")).muted,true);
    console.log("PASS initial text filtering, composer, opaque video/image/frame and tab mute");
    await page.evaluate(() => {
      const message = document.createElement("div"); message.className="message-in"; message.id="incoming";
      message.textContent="Ending explained — harmless fixture"; document.querySelector("#chat").append(message);
    });
    await wait(()=>document.querySelector("#incoming").hasAttribute("data-bc-block"));
    assert.equal(await page.locator("#safe").evaluate(el=>getComputedStyle(el).visibility),"visible","new chat message must not hide its safe neighbor");
    await page.locator("#incoming").evaluate(el=>el.firstChild.data="I bought tickets");
    await wait(()=>!document.querySelector("#incoming").inert);
    await page.locator("#incoming").evaluate(el=>el.setAttribute("aria-label","Doctor Doom"));
    await wait(()=>document.querySelector("#incoming").inert);
    console.log("PASS live chat insertion, safe neighbor, node recycling and accessibility labels");
    const bench = await page.evaluate(async () => {
      const samples = [];
      for (let i=0;i<35;i++) {
        const start = performance.now();
        const item = document.createElement("article"); item.textContent="Spoiler alert — synthetic test";
        const done = new Promise(resolve => {
          const observer = new MutationObserver(()=>{if (item.inert) {observer.disconnect();resolve();}});
          observer.observe(item,{attributes:true});
        });
        document.querySelector("#feed").append(item);
        await done; samples.push(performance.now()-start); item.remove();
      }
      return samples.sort((a,b)=>a-b);
    });
    console.log("TIMING DOM insertion → filter marker, 35 messages; median "+bench[17].toFixed(2)+" ms; p95 "+bench[33].toFixed(2)+" ms");
    assert.equal(await page.locator("#harmless").evaluate(el=>getComputedStyle(el).visibility),"visible","adding posts must not mask whole feed");
    await worker.evaluate(()=>chrome.storage.local.set({terms:["violet bicycle"]}));
    await page.locator("#safe").evaluate(el=>el.textContent="The Violet Bicycle arrived!");
    await wait(()=>document.querySelector("#safe").inert);
    await worker.evaluate(()=>chrome.storage.local.set({terms:[]}));
    await wait(()=>!document.querySelector("#safe").inert);
    console.log("PASS local terms update on an existing tab");
    await page.locator("#video").scrollIntoViewIfNeeded();
    const single = await send("bc-preview");
    assert.equal(single?.preview, true, "a silent single-clip reveal is available");
    assert.equal(await page.locator("#video").evaluate(el => el.muted && getComputedStyle(el).opacity === "1"),true);
    assert.equal(await page.locator("#topic").evaluate(el => el.inert),true);
    assert.equal(await page.locator("img").evaluate(el => getComputedStyle(el).opacity),"0");
    assert.equal((await send("bc-status")).muted,true);
    await page.locator("#video").evaluate(el => { el.src = "/test.webm?new"; });
    await wait(()=>!document.querySelector("#video").hasAttribute("data-bc-preview"));
    await page.locator("#video").evaluate(el=>el.src="/test.webm");
    console.log("PASS isolated silent clip reveal and re-cover when source changes");
    assert.equal((await send("bc-reveal")).revealed,true);
    assert.equal(await page.locator("#video").evaluate(el=>getComputedStyle(el).opacity),"1");
    await wait(()=>document.querySelector("#video").readyState >= HTMLMediaElement.HAVE_METADATA);
    await page.locator("#video").evaluate(async el=>{ el.currentTime=17.15; await el.play(); });
    await wait(()=>document.querySelector("#video").currentTime>17.25);
    await send("bc-protect");
    assert.equal(await page.locator("#video").evaluate(el=>getComputedStyle(el).opacity==="0" && el.muted && el.paused),true);
    // Seek straight to the surprise and attempt autoplay while the player is covered.
    await page.locator("#video").evaluate(el=>{el.currentTime=17.5;el.muted=false;el.play().catch(()=>{});});
    await wait(()=>document.querySelector("#video").muted && document.querySelector("#video").paused);
    assert.equal(await page.locator("#video").evaluate(el=>getComputedStyle(el).opacity),"0");
    console.log("PASS actual clip decode, late frame, autoplay retry and immediate re-cover");
    await send("bc-reveal"); await page.evaluate(()=>history.pushState({},"","/next"));
    await wait(()=>document.documentElement.dataset.bcMode==="guard");
    await send("bc-reveal");
    await page.waitForFunction(()=>document.documentElement.dataset.bcMode==="guard",undefined,{timeout:19000});
    assert.equal((await send("bc-status")).muted,true);
    console.log("PASS SPA navigation and timed 15-second re-arm");
    await worker.evaluate(()=>chrome.storage.local.set({
      presets:{doomsday:false,general:false},coverAllMedia:false
    }));
    await wait(()=>!document.querySelector("#topic").inert);
    const settings=()=>worker.evaluate(()=>chrome.storage.local.get(null));
    const beforePractice=await settings();
    const practice = await context.newPage();
    const base = worker.url().replace(/\/[^/]+$/, "");
    await practice.goto(base+"/practice.html");
    await practice.locator("#sound").click();
    await practice.getByRole("button",{name:"Send incoming spoiler"}).click();
    await practice.waitForFunction(()=>document.querySelector("#incoming .message-in")?.inert);
    const bytes = await practice.locator("video").evaluate(async el => {await el.play().catch(()=>{}); return el.duration;});
    assert.ok(bytes >= 17.9 && bytes < 18.1, "18-second practice video metadata");
    await practice.locator("summary").click();
    await practice.getByRole("button",{name:"Reveal page…"}).click();
    assert.equal(await practice.locator("html").getAttribute("data-bc-mode"),"guard");
    await practice.getByRole("button",{name:"Show practice content"}).click();
    assert.equal(await practice.locator("html").getAttribute("data-bc-mode"),"revealed");
    await practice.getByRole("button",{name:"Cover again now"}).click();
    assert.deepEqual(await settings(),beforePractice,"demo activity must not affect saved settings or counts");
    console.log("PASS isolated practice controls, independent matching and packaged video");
    assert.deepEqual(failures,[]);
  } finally {
    if (context) await context.close();
    server.closeAllConnections(); await new Promise(done=>server.close(done));
    fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
