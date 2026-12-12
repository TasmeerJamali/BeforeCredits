/* Run with BC_PLAYWRIGHT pointing to playwright-core and BC_BROWSER optionally set to webkit. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const pw = require(process.env.BC_PLAYWRIGHT || "playwright-core");
const source = path.resolve(process.env.BC_EXTENSION_DIR || path.join(__dirname, "../browser"));

async function compactControls(page) {
  const failures=await page.evaluate(()=>{
    const errors=[];
    document.body.dir="rtl";
    const card=BeforeCreditsBouncer.card(document,{video:true});
    const {host}=card;
    document.body.append(host);
    const root=host.shadowRoot;
    for (const [w,h] of [[24,24],[24,65],[80,60],[86,54],[103,60],[116,65],[131,65],[160,32],[200,40],[210,90],[240,108],[285,180],[360,600]]) {
      host.style.setProperty("--bc-w",w+"px");
      host.style.setProperty("--bc-h",h+"px");
      const box=host.getBoundingClientRect();
      function check(name) {
        const el=root.querySelector(name), r=el.getBoundingClientRect();
        if (r.left<box.left-.5 || r.right>box.right+.5 || r.top<box.top-.5 || r.bottom>box.bottom+.5 ||
            r.width<24 || r.height<(w>=280 && h>=160 ? 44 : 24) || getComputedStyle(el).direction!=="ltr")
          errors.push([w,h,name,r.toJSON()]);
      }
      check(".go");
      card.opened();
      check(".close");
      card.shut(true);
      check(".go");
    }
    host.remove();
    return errors;
  });
  assert.deepEqual(failures,[],"controls fit the visible slice even on RTL pages");
}

async function main() {
  const engine = process.env.BC_BROWSER || "chromium";
  const browser = await pw[engine].launch({headless:true,
    ...(process.env.BC_CHROMIUM && engine==="chromium" ? {executablePath:process.env.BC_CHROMIUM} : {})});
  try {
    const page = await browser.newPage({viewport:{width:850,height:740}});
    const errors=[],remote=[];
    page.on("pageerror",e=>errors.push(String(e)));
    page.on("request",r=>{if (/^https?:/.test(r.url())) remote.push(r.url());});
    const clip=fs.readFileSync(path.join(source,"practice.webm")).toString("base64");
    await page.setContent(`<html><body style="margin:0;background:#101b1e;color:#efe7d0;font:16px system-ui">
      <main style="margin:20px;width:790px"><article id="topic" style="background:#300">Spoiler alert — synthetic post</article>
      <p id="safe">Ordinary text stays readable.</p><div style="display:flex;gap:12px"><article id="other"><video id="a" style="width:285px;height:180px" loop playsinline preload="metadata" src="data:video/webm;base64,${clip}"></video></article>
      <article id="matched">Doomsday fixture <video id="b" style="width:410px;height:240px" preload="metadata" loop src="data:video/webm;base64,${clip}"></video></article></div>
      <div style="height:1600px"></div></main></body></html>`);
    await page.addStyleTag({path:path.join(source,"guard.css")});
    assert.equal(await page.locator("html").evaluate(el=>getComputedStyle(el).opacity),"1","unprotected host");
    for (const name of ["matcher.js","bouncer.js","guard.js"]) await page.addScriptTag({path:path.join(source,name)});
    await page.evaluate(()=>{
      window.bounces=0; window.slams=0;
      window.guard=BeforeCreditsGuard.start({coverAllMedia:true,presets:{doomsday:true,general:true},onBounce:n=>window.bounces+=n,onSlam:()=>window.slams++});
    });
    await page.waitForFunction(()=>document.querySelectorAll("[data-bc-card]:not([hidden])").length===3);
    await page.waitForTimeout(680);
    const post=page.locator('[data-bc-card="post"]');
    const cards=page.locator('[data-bc-card="video"]');
    const b=page.locator("#b");
    const right=cards.nth(1);
    assert.deepEqual(await page.evaluate(()=>[document.querySelector("#topic").inert,document.querySelector("#safe").inert,document.querySelector("#matched").inert,window.bounces]),[true,false,true,3]);
    assert.equal(await post.locator(".back").evaluate(el=>getComputedStyle(el).backgroundColor),"rgb(18, 51, 56)");
    await page.locator("#topic").evaluate(el=>el.style.height="20px");
    await post.locator(".meta").waitFor({state:"visible"});
    assert.equal(await post.locator(".meta").innerText(),"Spoiler bounced");
    const button=right.getByRole("button",{name:"Preview this video muted for 15 seconds"});
    await button.evaluate(el=>el.click());
    assert.equal(await b.getAttribute("data-bc-preview"),null);
    if (process.env.BC_SCREENSHOT_DIR) {
      fs.mkdirSync(process.env.BC_SCREENSHOT_DIR,{recursive:true});
      await page.screenshot({path:path.join(process.env.BC_SCREENSHOT_DIR,engine+"-cards.png")});
    }
    await button.focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(()=>document.querySelector("#b").hasAttribute("data-bc-preview"));
    const close=right.getByRole("button",{name:"End muted preview and cover this video"});
    assert.equal(await close.evaluate(el=>el.matches(":focus")),true,"Enter moves focus to Cover now");
    assert.deepEqual(await page.evaluate(()=>[
      getComputedStyle(document.querySelector("#b")).opacity,getComputedStyle(document.querySelector("#b")).visibility,
      document.querySelector("#b").muted,getComputedStyle(document.querySelector("#a")).opacity,document.querySelector("#matched").inert
    ]),["1","visible",true,"0",true]);
    await page.waitForTimeout(1210);
    assert.equal(await post.evaluate(el=>el.shadowRoot.querySelector(".stage").getAnimations({subtree:true}).length),0,"the resting mascot has no running animation");
    assert.match(await right.locator(".clock").innerText(),/1[34]s/);
    await page.keyboard.press("Space");
    await button.waitFor();
    assert.equal(await button.evaluate(el=>el.matches(":focus")),true,"keyboard close returns focus to Preview");
    await page.keyboard.press("Enter");
    await close.waitFor();
    await page.evaluate(()=>window.scrollTo(0,1100));
    await page.waitForFunction(()=>!document.querySelector("#b").hasAttribute("data-bc-preview"));
    await page.evaluate(()=>window.scrollTo(0,0));
    await button.waitFor();
    assert.equal(await right.locator(".line").innerText(),"Time’s up, uh-uh!");
    await button.click();
    await page.waitForFunction(()=>document.querySelector("#b").hasAttribute("data-bc-preview"));
    await page.locator("#matched").evaluate(el=>{el.firstChild.data="New unrelated reel on its recycled card";});
    await page.waitForFunction(()=>!document.querySelector("#b").hasAttribute("data-bc-preview"));
    await button.click();
    await page.waitForFunction(()=>document.querySelector("#b").hasAttribute("data-bc-preview"));
    await page.waitForFunction(()=>!document.querySelector("#b").hasAttribute("data-bc-preview"),null,{timeout:17500});
    assert.equal(await right.locator(".line").innerText(),"Time’s up, uh-uh!");
    await page.evaluate(()=>{document.querySelector("#topic").textContent="No plot information here.";});
    await page.waitForFunction(()=>!document.querySelector("#topic").inert);
    assert.equal(await post.count(),0);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.evaluate(()=>window.guard.replay());
    assert.equal(await right.locator(".door").first().evaluate(el=>getComputedStyle(el).animationName),"none");
    await page.evaluate(()=>window.guard.destroy());
    assert.deepEqual(await page.evaluate(()=>[
      document.documentElement.hasAttribute("data-bc-mode"),document.documentElement.hasAttribute("data-bc-pending"),
      document.querySelectorAll("[data-bc-block],[data-bc-preview],[data-bc-card]").length,document.querySelector("#a").muted,
      document.querySelector("#b").playsInline,document.querySelector("#matched").inert
    ]),[false,false,0,false,false,false]);
    await compactControls(page);
    assert.deepEqual(errors,[]); assert.deepEqual(remote,[]);
    console.log(engine+" passed: opaque covers, exact video, synthetic-click rejection, keyboard focus, countdown, scroll and 15s expiry, recycling, idle and reduced motion, compact RTL controls, restoration and zero remote requests.");
  } finally { await browser.close(); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
