/* Run against the actual offline release with BC_PRACTICE_HTML. Set BC_DEMO_VIDEO to export the optional silent MP4. */
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const {pathToFileURL} = require("node:url");
const {execFileSync} = require("node:child_process");
const {chromium} = require(process.env.BC_PLAYWRIGHT || "playwright-core");
const source = path.resolve(process.env.BC_PRACTICE_HTML || path.join(__dirname,"../browser/practice.html"));
const recording = process.env.BC_DEMO_VIDEO;
const debug = process.env.BC_PREVIEW_DIR;
const delay = ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function main(){
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),"bc-practice-"));
  const browser=await chromium.launch({headless:true,executablePath:process.env.BC_CHROMIUM||undefined});
  try{
    const viewport={width:1280,height:800};
    const context=await browser.newContext({offline:true,viewport,
      recordVideo:recording?{dir:scratch,size:viewport}:undefined});
    const page=await context.newPage(); page.setDefaultTimeout(7000);
    const network=[],errors=[];
    page.on("request",q=>{if(/^https?:/.test(q.url()))network.push(q.url());});
    page.on("pageerror",e=>errors.push(e.message));
    const start=Date.now();
    const at=async seconds=>{if(recording)await delay(Math.max(0,start+seconds*1000-Date.now()));};
    const shot=async name=>{if(debug){fs.mkdirSync(debug,{recursive:true});await page.screenshot({path:path.join(debug,name+".png")});}};
    await page.goto(pathToFileURL(source).href);
    await page.waitForFunction(()=>document.querySelector("#first-spoiler")?.inert && document.querySelector("[data-bc-card=post]:not([hidden])"));
    assert.equal(await page.locator("#safe-post").evaluate(e=>getComputedStyle(e).visibility),"visible");
    assert.equal(await page.locator("#practice-video").evaluate(e=>e.muted&&e.paused),true);
    assert.equal(await page.locator("#sound").getAttribute("aria-pressed"),"false");
    await at(1.1);await shot("timeline");
    await page.getByRole("button",{name:"Replay slam animation"}).click();
    assert.equal(await page.locator("#first-spoiler").evaluate(e=>e.inert),true);
    await at(3.5);await page.getByRole("button",{name:"Send incoming spoiler"}).click();
    await page.waitForFunction(()=>document.querySelector("#incoming .message-in")?.inert);
    assert.equal(await page.locator("#feed-heading").textContent(),"Group chat");
    assert.ok(Number(await page.locator("#bounced").textContent())>=2);
    await at(5.1);await shot("chat");
    await at(7);await page.getByRole("button",{name:"Reel",exact:true}).click();
    const inline=page.getByRole("button",{name:"Preview this video muted for 15 seconds"});
    await inline.waitFor();
    await at(8.25);await inline.click();
    await page.waitForFunction(()=>{const v=document.querySelector("video");return Boolean(v.hasAttribute("data-bc-preview")&&v.muted&&!v.paused);});
    await page.getByText(/Muted · 1[45]s/).first().waitFor();
    await at(11);await shot("preview");
    await page.waitForFunction(()=>!document.querySelector("video").hasAttribute("data-bc-preview"),null,{timeout:18000});
    await page.getByText(/Time’s up, uh-uh/).first().waitFor();
    assert.equal(await page.locator("video").evaluate(v=>v.paused&&v.muted&&v.currentTime<17),true);
    await at(24.8);await shot("closed");
    await at(26.2);await page.getByRole("button",{name:"Timeline",exact:true}).click();
    await at(27.3);await page.getByRole("button",{name:"Replay slam animation"}).click();
    await at(31.4);
    const raw=page.video();
    await context.close();
    if(recording) {
      const target=path.resolve(recording);
      execFileSync(process.env.BC_FFMPEG || "ffmpeg",["-hide_banner","-loglevel","error","-y","-i",await raw.path(),"-vf","trim=start=0.65,setpts=PTS-STARTPTS,fps=25,tpad=stop_mode=clone:stop_duration=1","-frames:v","750","-an","-c:v","libx264","-crf","17","-preset","veryfast","-pix_fmt","yuv420p","-movflags","+faststart",target],{windowsHide:true});
    }
    const phone=await browser.newPage({offline:true,viewport:{width:390,height:844},reducedMotion:"reduce"});
    await phone.goto(pathToFileURL(source).href);
    await phone.waitForFunction(()=>document.querySelector("#first-spoiler")?.inert);
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"phone has no horizontal overflow");
    await phone.getByRole("button",{name:"Send incoming spoiler"}).click();
    await phone.waitForFunction(()=>document.querySelector("#incoming .message-in")?.inert);
    if(debug)await phone.screenshot({path:path.join(debug,"mobile.png")});
    await phone.close();
    assert.deepEqual(network,[]);assert.deepEqual(errors,[]);
    console.log("PASS offline mixed feed, replay, real incoming catch, inline preview, real 15s expiry before 17s surprise, closed shutter, small-screen reduced motion, zero HTTP requests");
  }finally{await browser.close();fs.rmSync(scratch,{recursive:true,force:true,maxRetries:4,retryDelay:100});}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
