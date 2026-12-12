"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const pw = require(process.env.BC_PLAYWRIGHT || "playwright-core");
const source = path.resolve(process.env.BC_EXTENSION_DIR || path.join(__dirname, "../browser"));
const clip = "data:video/webm;base64," + fs.readFileSync(path.join(source, "practice.webm")).toString("base64");

async function main() {
  const engine = process.env.BC_BROWSER || "chromium";
  const browser = await pw[engine].launch({headless:true, ...(engine==="chromium" && process.env.BC_CHROMIUM ? {executablePath:process.env.BC_CHROMIUM} : {})});
  const failures = [];
  async function fixture(name, html, options, test) {
    const page = await browser.newPage({viewport:{width:800,height:640},reducedMotion:"reduce"});
    page.on("pageerror", err => failures.push(name + ": " + err));
    try {
      await page.setContent('<!doctype html><style>*{box-sizing:border-box}html,body{margin:0}body{font:16px Arial}</style>' + html);
      await page.addStyleTag({path:path.join(source,"guard.css")});
      for (const file of ["matcher.js","bouncer.js","guard.js"]) await page.addScriptTag({path:path.join(source,file)});
      await page.evaluate(options=>{ window.guard=BeforeCreditsGuard.start(options); }, options);
      await page.waitForFunction(()=>document.querySelector("[data-bc-card]:not([hidden])"));
      if (process.env.BC_SCREENSHOT_DIR) {
        fs.mkdirSync(process.env.BC_SCREENSHOT_DIR,{recursive:true});
        const file=engine+"-"+name.replace(/[^a-z0-9]+/gi,"-")+".png";
        await page.screenshot({path:path.join(process.env.BC_SCREENSHOT_DIR,file)});
      }
      await test(page);
      console.log("PASS", name);
    } catch (e) { failures.push(name + ": " + e.message); }
    finally { await page.close(); }
  }
  try {
    await fixture("source dimensions and compact mascot",
      '<article style="height:40px;width:316px">Avengers: Doomsday</article><p id="next">Ordinary post</p>', {}, async page=>{
        const {height,width} = await page.locator("article").boundingBox();
        assert.deepEqual([width,height], [316,40], "a short real post must retain its layout");
        const a=await page.locator("[data-bc-card] .actor").boundingBox();
        assert.ok(a && a.width>=15 && a.height>=15, "compact cards keep their mascot");
      });
    await fixture("sticky menu remains above the video controls",
      '<div style="position:relative;isolation:isolate"><header id="head" style="position:sticky;top:0;z-index:4;background:#203848;height:175px">Site menu</header><article style="margin-top:-175px">Avengers: Doomsday<video style="display:block;width:400px;height:200px"></video></article></div>',{},async page=>{
        const button=await page.getByRole("button",{name:"Preview this video muted for 15 seconds"}).boundingBox();
        assert.ok(button && button.y+button.height/2<175, "fixture places the button behind the header");
        const top=await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.id,[button.x+button.width/2,button.y+button.height/2]);
        assert.equal(top,"head","site menu must win hit testing");
      });
    await fixture("native wheel scrolling over video controls and clipped placement",
      '<div id="scroll" style="height:230px;width:408px;overflow:auto;position:relative;border:6px solid black"><article>Avengers: Doomsday<video style="display:block;width:360px;height:480px" src="'+clip+'"></video></article><p style="height:700px">Ordinary</p></div>',{},async page=>{
        const go=page.getByRole("button",{name:"Preview this video muted for 15 seconds"});
        const s=await page.locator("#scroll").boundingBox(), b=await go.boundingBox();
        assert.ok(b && b.y>=s.y+6 && b.y+b.height<=s.y+s.height-6, "preview fits inside the visible slice");
        await go.hover(); await page.mouse.wheel(0,110);
        await page.waitForFunction(()=>document.querySelector("#scroll").scrollTop>40,null,{timeout:3500})
          .catch(async()=>assert.fail("wheel at preview button: scrollTop="+await page.locator("#scroll").evaluate(e=>e.scrollTop)));
        assert.equal(await page.evaluate(()=>scrollY),0,"wheel stayed inside the nested feed");
        await go.click();
        await page.waitForFunction(()=>document.querySelector("video").hasAttribute("data-bc-preview"));
        const close=page.getByRole("button",{name:"End muted preview and cover this video"});
        const before=await page.locator("#scroll").evaluate(e=>e.scrollTop);
        await close.hover(); await page.mouse.wheel(0,600);
        await page.waitForFunction(y=>document.querySelector("#scroll").scrollTop>y+20,before,{timeout:3500});
        // Firefox caps a wheel step to roughly one scrollport. Continue down the
        // actual feed until this 480px-tall player has left the 230px viewport.
        for (let i=0;i<3 && await page.locator("video[data-bc-preview]").count();i++) {
          await page.mouse.wheel(0,450); await page.waitForTimeout(100);
        }
        await page.waitForFunction(()=>!document.querySelector("video").hasAttribute("data-bc-preview"),null,{timeout:3500})
          .catch(async()=>assert.fail("wheel at close button: scrollTop="+await page.locator("#scroll").evaluate(e=>e.scrollTop)));
      });
    await fixture("blanket media mode preserves a slotted player's host, chrome and preview",
      '<style>#chrome{background:linear-gradient(red,blue)}#chrome::before{content:"Menu"}</style><button id="chrome"><svg aria-hidden="true" width="30" height="30"><circle r="10" cx="12" cy="12"/></svg></button><shreddit-post id="host"><button id="vote">Vote</button><video id="clip" style="width:360px;height:200px" src="'+clip+'"></video></shreddit-post><script>document.querySelector("#host").attachShadow({mode:"open"}).innerHTML="<slot></slot>"</script>',
      {coverAllMedia:true},async page=>{
        const attrs=await page.evaluate(()=>[
          getComputedStyle(document.querySelector("#host")).opacity,
          getComputedStyle(document.querySelector("#chrome svg")).opacity,
          getComputedStyle(document.querySelector("#chrome")).backgroundImage,
          getComputedStyle(document.querySelector("#chrome"),"::before").content,
          getComputedStyle(document.querySelector("#clip")).opacity]);
        assert.equal(attrs[0],"1","the shadow-hosted application shell stays visible");
        assert.equal(attrs[1],"1","the native control icon stays visible");
        assert.match(attrs[2],/gradient/); assert.match(attrs[3],/Menu/); assert.equal(attrs[4],"0");
        await page.getByRole("button",{name:"Preview this video muted for 15 seconds"}).click();
        await page.waitForFunction(()=>{const v=document.querySelector("#clip");return v.muted && !v.paused && getComputedStyle(v).opacity==="1";},null,{timeout:3000});
      });
    await fixture("a reused player cannot keep its preview or cancel a newer one",
      '<article aria-label="Avengers"><video style="display:block;width:320px;height:180px"></video></article>',{},async page=>{
        await page.evaluate(async ()=>{
          const film=document.querySelector("video");
          film.play=()=>new Promise((_,reject)=>{ window.failFirstPlay=reject; });
          window.first=guard.previewVideo();
          guard.stopPreview();
          film.play=()=>Promise.resolve();
          await guard.previewVideo();
          failFirstPlay(new Error("old request cancelled"));
          await window.first;
        });
        assert.ok(await page.evaluate(()=>guard.state().preview));
        await page.locator("article").evaluate(el=>el.setAttribute("aria-label","Doctor Doom"));
        assert.deepEqual(await page.evaluate(()=>[guard.state().preview,document.querySelector("video").muted]),[false,true]);
      });
    await fixture("selective caption controls its own shadow player and releases it on reuse",
      '<article><span id="caption">Avengers: Doomsday</span><post-player></post-player></article><article>Outdoors<other-player></other-player></article>' +
      '<script>for(const host of document.querySelectorAll("post-player,other-player")) host.attachShadow({mode:"open"}).innerHTML=' +
      JSON.stringify('<video style="display:block;width:320px;height:180px" src="'+clip+'"></video>')+'</script>',{},async page=>{
        const film=page.locator("post-player video");
        const ordinary=page.locator("other-player video");
        assert.deepEqual(await film.evaluate(v=>[v.muted,v.paused,getComputedStyle(v).opacity]),[true,true,"0"]);
        assert.equal(await ordinary.evaluate(v=>v.muted),false);
        assert.equal(await page.locator('[data-bc-card="post"]').count(),0);
        await page.getByRole("button",{name:"Preview this video muted for 15 seconds"}).click();
        await page.waitForFunction(()=>{
          const v=document.querySelector("post-player").shadowRoot.querySelector("video");
          return v.muted && !v.paused && getComputedStyle(v).visibility==="visible";
        });
        await page.locator("#caption").evaluate(e=>e.textContent="Avengers 5 fan art");
        await page.waitForFunction(()=>!guard.state().preview);
        await page.locator("#caption").evaluate(e=>e.textContent="A walk in the park");
        assert.deepEqual(await film.evaluate(v=>[v.muted,getComputedStyle(v).opacity]),[false,"1"]);
        assert.equal(await page.locator("[data-bc-card]").count(),0);
        await page.locator("#caption").evaluate(e=>e.textContent="Doctor Doom");
        await page.waitForFunction(()=>document.querySelector("post-player").shadowRoot.querySelector("video").muted);
        await page.evaluate(()=>guard.destroy());
        assert.deepEqual(await film.evaluate(v=>[v.muted,getComputedStyle(v).opacity]),[false,"1"]);
      });
    await fixture("nested and hydrating players inherit protection, source changes end preview",
      '<article id="outer">Avengers<article>Quoted post<inner-clip></inner-clip></article><late-clip></late-clip></article>' +
      '<script>document.querySelector("inner-clip").attachShadow({mode:"open"}).innerHTML=' +
      JSON.stringify('<video width="320" height="170"><source type="video/webm" src="'+clip+'"></video>')+
      ';const outerCard=document.querySelector("#outer");' +
      'const hydrated=new MutationObserver(()=>{hydrated.disconnect();' +
      'document.querySelector("late-clip").attachShadow({mode:"open"}).append(document.createElement("audio"));});' +
      'hydrated.observe(outerCard,{attributes:true,attributeFilter:["data-bc-block"]});</script>',{},async page=>{
        const video=page.locator("inner-clip video");
        assert.ok(await video.evaluate(v=>v.paused && v.muted && v.hasAttribute("data-bc-media")));
        await page.waitForFunction(()=>document.querySelector("late-clip").shadowRoot.querySelector("audio").muted,null,{timeout:2000});
        await page.getByRole("button",{name:"Preview this video muted for 15 seconds"}).click();
        await page.waitForFunction(()=>guard.state().preview);
        await video.evaluate(v=>{
          const source=v.querySelector("source");
          source.src+="#t=10";
          v.load();
          v.play().catch(()=>{});
        });
        await page.waitForFunction(()=>!guard.state().preview);
        assert.deepEqual(await video.evaluate(v=>[v.paused,v.muted,getComputedStyle(v).opacity]),[true,true,"0"]);
        await page.locator("#outer").evaluate(el=>el.firstChild.data="Train schedule");
        await page.waitForFunction(()=>!document.querySelector("late-clip").shadowRoot.querySelector("audio").muted);
        assert.equal(await video.evaluate(v=>v.muted),false);
      });
    await fixture("open shadow media, native controls, late media and cleanup",
      '<article style="height:32px;width:200px">Avengers: Doomsday</article><feed-shell></feed-shell><script>const tree=document.querySelector("feed-shell").attachShadow({mode:"open"});tree.innerHTML='+JSON.stringify('<button>Vote</button><img alt="frame"><video style="width:320px;height:180px" src="'+clip+'"></video>')+'</script>',
      {coverAllMedia:true},async page=>{
        const shell=page.locator("feed-shell");
        const video=shell.locator("video");
        assert.deepEqual(await video.evaluate(v=>[getComputedStyle(v).opacity,v.muted,v.paused]),["0",true,true]);
        assert.equal(await shell.locator("img").evaluate(e=>getComputedStyle(e).opacity),"0");
        assert.equal(await shell.getByRole("button",{name:"Vote"}).isVisible(),true);
        await shell.getByRole("button",{name:"Preview this video muted for 15 seconds"}).click();
        await page.waitForFunction(()=>{const v=document.querySelector("feed-shell").shadowRoot.querySelector("video");return v.muted && !v.paused && getComputedStyle(v).opacity==="1";});
        await shell.getByRole("button",{name:"End muted preview and cover this video"}).click();
        await shell.evaluate(e=>e.shadowRoot.append(document.createElement("audio")));
        await page.waitForFunction(()=>document.querySelector("feed-shell").shadowRoot.querySelector("audio").muted);
        await page.evaluate(()=>guard.setFilter({coverAllMedia:false}));
        assert.deepEqual(await video.evaluate(v=>[getComputedStyle(v).opacity,v.muted]),["1",false]);
        assert.equal(await shell.locator("img").evaluate(e=>getComputedStyle(e).opacity),"1");
        assert.equal(await shell.locator("[data-bc-card]").count(),0);
      });
    await fixture("local coordinates survive ancestor scale and nested scroll",
      '<div id="nest" style="position:relative;margin:38px;transform:scale(.75);transform-origin:top left;height:240px;width:390px;overflow:auto;border:8px solid black"><div style="height:66px"></div><article style="height:130px;width:333px">Avengers: Doomsday</article><p style="height:800px">Safe</p></div>',{},async page=>{
        async function aligned() {
          const target=await page.locator("article").boundingBox(), host=await page.locator("[data-bc-card]").boundingBox();
          for (const key of ["x","y","width","height"]) assert.ok(Math.abs(target[key]-host[key])<1,"mismatch "+key);
        }
        await aligned();
        await page.locator("#nest").evaluate(el=>el.scrollTop=43);
        await page.waitForTimeout(120);
        await aligned();
        await page.locator("article").evaluate(el=>el.style.transform="translateX(19px)");
        await page.waitForTimeout(140);
        await aligned();
      });
    await fixture("named slots keep their inner carousel scroll chain",
      '<feed-shell><video slot="movie" width="340" height="390" src="'+clip+'"></video></feed-shell><article style="height:32px;width:210px">Avengers: Doomsday</article><script>document.querySelector("feed-shell").attachShadow({mode:"open"}).innerHTML='+JSON.stringify('<div id="lane" style="height:160px;width:390px;overflow:auto;position:relative"><slot name="movie"></slot><div style="height:650px">More</div></div>')+'</script>',{coverAllMedia:true},async page=>{
        const go=page.getByRole("button",{name:"Preview this video muted for 15 seconds"});
        await go.hover(); await page.mouse.wheel(0,100);
        await page.waitForFunction(()=>document.querySelector("feed-shell").shadowRoot.querySelector("#lane").scrollTop>30,null,{timeout:3500});
        assert.equal(await page.evaluate(()=>scrollY),0);
      });
    await fixture("an absolute player escapes an intermediate static overflow box",
      '<article style="height:30px">Avengers: Doomsday</article><div style="position:relative;width:400px;height:230px"><div style="overflow:hidden;height:0"><video style="position:absolute;top:0;left:0;width:400px;height:230px" src="'+clip+'"></video></div></div>',{coverAllMedia:true},async page=>{
        const native=await page.evaluate(()=>new Promise(resolve=>{
          const io=new IntersectionObserver(([e])=>{io.disconnect();resolve(e.intersectionRect.height);});
          io.observe(document.querySelector("video"));
        }));
        assert.equal(native,230,"browser paints the video outside the static wrapper");
        assert.equal(await page.evaluate(()=>guard.hasVisibleVideo()),true,"the visible absolute player is eligible");
        await page.getByRole("button",{name:"Preview this video muted for 15 seconds"}).click();
        await page.waitForFunction(()=>{const v=document.querySelector("video");return !v.paused && v.muted;});
      });
    await fixture("watch player clipping follows its native visible area",
      '<style id="size-rule">#movie_player{height:230px}</style><section style="margin:22px;position:relative;width:400px;height:230px"><div id="movie_player" style="position:relative;overflow:hidden;width:400px"><div id="video-layer" style="position:relative;height:0;overflow:visible"><video style="position:absolute;left:0;top:0;width:400px;height:230px" src="'+clip+'" preload="auto"></video></div></div></section>',{coverAllMedia:true},async page=>{
        const card=page.locator('[data-bc-card="video"]');
        const rectangle=()=>page.evaluate(()=>new Promise(resolve=>{
          const io=new IntersectionObserver(([entry])=>{io.disconnect();resolve([entry.intersectionRect.width,entry.intersectionRect.height]);});
          io.observe(document.querySelector("video"));
        }));
        assert.deepEqual(await rectangle(),[400,230]);
        assert.equal(await page.evaluate(()=>guard.hasVisibleVideo()),true,"its zero-height relative wrapper has visible overflow");
        await page.evaluate(()=>document.querySelector("#size-rule").sheet.cssRules[0].style.height="0");
        assert.equal((await rectangle())[1],0,"native clip collapses, even though the video retains its box");
        assert.equal(await page.evaluate(()=>guard.hasVisibleVideo()),false);
        await card.waitFor({state:"hidden",timeout:2200});
        await page.evaluate(()=>document.querySelector("#size-rule").sheet.cssRules[0].style.height="230px");
        assert.deepEqual(await rectangle(),[400,230]);
        await card.waitFor({state:"visible",timeout:2200});
        await page.getByRole("button",{name:"Preview this video muted for 15 seconds"}).click();
        await page.waitForFunction(()=>{const v=document.querySelector("video");return v.muted && !v.paused && v.hasAttribute("data-bc-preview");});
      });
  } finally { await browser.close(); }
  if (failures.length) throw Error(failures.join("\n"));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
