/* Synthetic YouTube DOMs, real Chromium playback. All requests are fulfilled locally. */
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {chromium} = require(process.env.BC_PLAYWRIGHT || "playwright-core");
const dir = path.resolve(process.env.BC_EXTENSION_DIR || path.join(__dirname,"../browser"));

(async () => {
  const browser = await chromium.launch({headless:true,executablePath:process.env.BC_CHROMIUM || undefined,
    args:["--autoplay-policy=no-user-gesture-required"]});
  try {
    const page = await browser.newPage({viewport:{width:1100,height:880}});
    const errors=[]; page.on("pageerror", error=>errors.push(error.message));
    const player=id=>`<video id="${id}" width="240" height="155" loop playsinline src="/fixture.webm"></video>`;
    const shell=(body,head)=>`<!doctype html><meta charset="utf-8">${head}<style>
      body{margin:8px} ytd-video-renderer,ytd-reel-video-renderer-cow,ytd-rich-item-renderer,yt-lockup-view-model,
      ytm-shorts-lockup-view-model-v2,ytd-item-section-renderer,ytd-masthead{display:block}
      #result{box-sizing:border-box;width:794px;height:218px;overflow:hidden;padding:8px}
      #result h3{width:381px;height:52px} #result .desc{width:389px;height:36px}
      #short,#second{width:440px;min-height:210px} #short video,#second video{display:block}
      </style><body>${body}</body>`;
    const navigation='<ytd-masthead id="mast"><header><h1>Avengers search</h1><button id="search" aria-label="Search for Avengers">Search</button></header></ytd-masthead><nav aria-label="Avengers navigation"><a id="navlink" href="/results">Avengers</a></nav>';
    let fixture, metadata;
    const clip=fs.readFileSync(path.join(dir,"practice.webm"));
    await page.route("**/*",route=>route.request().resourceType()==="document"
      ? route.fulfill({contentType:"text/html",body:shell(fixture,metadata)})
      : route.request().url().endsWith("/fixture.webm") ? route.fulfill({contentType:"video/webm",body:clip}) : route.abort());
    async function load(route,html,head="") {
      fixture=html; metadata=head;
      await page.goto(route.startsWith("https://") ? route : "https://www.youtube.com/"+route);
      await page.addStyleTag({path:path.join(dir,"guard.css")});
      for (const module of ["matcher.js","bouncer.js","guard.js"]) await page.addScriptTag({path:path.join(dir,module)});
      await page.evaluate(()=>{window.guard=BeforeCreditsGuard.start();});
    }
    const marks=()=>page.evaluate(()=>[...document.querySelectorAll("[data-bc-block]")].map(e=>e.id||e.tagName).sort());
    const wait=fn=>page.waitForFunction(fn,undefined,{timeout:4500});
    await load("results?search_query=Avengers",navigation+`<main id="results" aria-label="Avengers search results"><ytd-item-section-renderer><div id="contents" aria-label="Avengers results">
      <ytd-video-renderer id="result"><img alt="Avengers trailer"><h3><a title="Avengers title">Avengers schedule</a></h3><div class="desc">Doctor Doom discussion</div></ytd-video-renderer>
      <ytd-video-renderer id="ordinary"><h3>Local tennis practice</h3><p>Weekend sports.</p></ytd-video-renderer></div></ytd-item-section-renderer></main>`);
    assert.deepEqual(await marks(),["result"],"one full result owner, no masthead, search, nav, title or description fragments");
    await wait(()=>document.querySelectorAll('[data-bc-card="post"]:not([hidden])').length===1);
    const size=await page.locator('[data-bc-card="post"]').boundingBox();
    assert.ok(Math.abs(size.width-794)<=2 && Math.abs(size.height-218)<=2,"the shutter spans the actual search result: "+JSON.stringify(size));
    assert.equal(await page.locator("#search").evaluate(e=>e.closest("[inert]")===null),true);
    assert.equal(await page.locator("#ordinary").evaluate(e=>getComputedStyle(e).visibility),"visible");
    console.log("PASS observed 794×218 YouTube result remains a single cover and leaves its neighbors and search UI usable");
    const sidebarCard=(name,title,suggestion)=>`<ytd-universal-watch-card-renderer id="${name}" style="display:block"><ytd-watch-card-rich-header-renderer><h2>${title}</h2></ytd-watch-card-rich-header-renderer>
      <ytd-watch-card-hero-video-renderer><div id="hero-image"><ytd-single-hero-image-renderer><yt-img-shadow><img alt="Movie poster"></yt-img-shadow></ytd-single-hero-image-renderer></div></ytd-watch-card-hero-video-renderer>
      <ytd-watch-card-compact-video-renderer id="${name}-suggestion" style="display:block"><h3>${suggestion}</h3></ytd-watch-card-compact-video-renderer></ytd-universal-watch-card-renderer>`;
    await load("results?search_query=Avengers",`<main><ytd-secondary-search-container-renderer id="secondary">
      ${sidebarCard("movie-info","Avengers: Doomsday","An interview")}${sidebarCard("sports-info","Tennis news","Avengers fan clip")}
      </ytd-secondary-search-container-renderer></main>`);
    assert.deepEqual(await marks(),["movie-info","sports-info-suggestion"]);
    assert.equal(await page.locator("#movie-info img").evaluate(e=>getComputedStyle(e).visibility),"hidden");
    assert.equal(await page.locator("#sports-info img").evaluate(e=>getComputedStyle(e).visibility),"visible");
    console.log("PASS topical search sidebar card covers its unlabeled hero; a neutral hero stays visible with independently matched suggested clips");

    await load("shorts/demo",navigation+`<main><ytd-reel-video-renderer-cow id="short">
      ${player("film")}<div id="meta"><h3>Avengers premiere</h3><div>Doctor Doom</div><span aria-label="Doomsday"></span><p>Avengers schedule</p></div>
      </ytd-reel-video-renderer-cow><ytd-reel-video-renderer-cow id="second">${player("sport")}<h3>Tennis practice</h3></ytd-reel-video-renderer-cow></main>`);
    assert.deepEqual(await marks(),["short"]);
    assert.deepEqual(await page.locator("#film").evaluate(v=>[v.paused,v.muted,getComputedStyle(v).opacity]),[true,true,"0"]);
    await page.locator("#film").evaluate(v=>{ v.muted=false; void v.play().catch(()=>{}); });
    await wait(()=>document.getElementById("film").muted && document.getElementById("film").paused);
    await page.locator("#sport").evaluate(v=>v.play());
    await wait(()=>document.getElementById("sport").currentTime>0.15);
    assert.deepEqual(await page.locator("#sport").evaluate(v=>[v.paused,v.muted,getComputedStyle(v).opacity]),[false,false,"1"]);
    await page.locator("#meta").evaluate(e=>e.textContent="Cooking in Karachi");
    await wait(()=>!document.getElementById("film").muted && !document.getElementById("short").inert);
    await page.locator("#second h3").evaluate(e=>e.firstChild.data="Doomsday schedule");
    await wait(()=>document.getElementById("sport").paused && document.getElementById("sport").muted && document.getElementById("second").inert);
    console.log("PASS observed Shorts renderer blocks one playing clip, keeps its neighbor audible, intercepts autoplay and reclassifies recycled captions");

    await load("feed/subscriptions",navigation+`<main><ytd-rich-item-renderer id="rich"><yt-lockup-view-model><div class="ytLockupViewModelHost"><h3>Doctor Doom premiere</h3><p>Avengers</p></div></yt-lockup-view-model></ytd-rich-item-renderer>
      <ytd-rich-item-renderer id="shelf"><div><ytm-shorts-lockup-view-model-v2 id="tile"><div class="shortsLockupViewModelHost"><h3>Avengers trailer</h3></div></ytm-shorts-lockup-view-model-v2>
      <ytm-shorts-lockup-view-model-v2 id="neighbor"><h3>Morning walk</h3></ytm-shorts-lockup-view-model-v2></div></ytd-rich-item-renderer>
      <div class="ytLockupViewModelHost" id="class-only"><h3>Doomsday</h3></div>
      <article id="parent"><div>Bus timetable</div>${player("parent-film")}<article id="nested"><header>Avengers discussion</header></article></article>
      <article id="one-item"><div role="listitem"><h3>Avengers reunion</h3></div></article>
      <form role="search"><button aria-label="Avengers search">Search</button></form></main>`);
    assert.deepEqual(await marks(),["class-only","nested","one-item","rich","tile"]);
    assert.equal(await page.locator("#parent-film").evaluate(v=>v.muted),false,"nested recommendation must not mute the neutral parent's player");
    assert.equal(await page.locator("#neighbor").evaluate(e=>getComputedStyle(e).visibility),"visible");
    await page.locator("#rich").evaluate(el=>{
      const extra=document.createElement("yt-lockup-view-model");extra.id="late-neighbor";extra.textContent="Travel";
      el.firstElementChild.id="standalone-tile";el.append(extra);
    });
    await wait(()=>!document.getElementById("rich").inert && document.getElementById("standalone-tile").inert);
    assert.equal(await page.locator("#late-neighbor").evaluate(e=>getComputedStyle(e).visibility),"visible");
    await page.locator("#late-neighbor").evaluate(e=>e.remove());
    await wait(()=>document.getElementById("rich").inert && !document.getElementById("standalone-tile").inert);
    await page.locator("#tile h3").evaluate(e=>e.textContent="Walk update");
    await wait(()=>!document.getElementById("tile").inert);
    assert.deepEqual(errors,[]);
    console.log("PASS nested presentation wrappers collapse, collections keep independent cards, nested quoted posts preserve parent media");

    const id="rB1ZZVycpec", next="aqz-KE-bpKQ";
    const url="https://www.youtube.com/watch?v="+id;
    await load("watch?v="+id,navigation+`<ytd-watch-flexy video-id="${id}">
      <main id="primary"><div id="player"><div id="movie_player">${player("main-film")}</div></div>
      <ytd-watch-metadata><div id="title"><h1>Avengers movie discussion</h1></div></ytd-watch-metadata>
      <section id="comments"><h1>Avengers comments</h1></section></main>
      <aside id="secondary"><h1>Doomsday suggestions</h1><ytd-compact-video-renderer>Cooking tips ${player("suggestion")}</ytd-compact-video-renderer></aside>
      </ytd-watch-flexy>`,`<link rel="canonical" href="${url}"><meta property="og:url" content="${url}"><meta property="og:title" content="Avengers discussion"><title>Doomsday | YouTube</title>`);
    await wait(()=>document.getElementById("main-film").muted && document.getElementById("main-film").paused);
    await page.locator("#suggestion").evaluate(v=>v.play());
    await wait(()=>!document.getElementById("suggestion").muted && document.getElementById("suggestion").currentTime>.1);
    await page.locator("#movie_player").evaluate(el=>el.classList.add("ad-showing"));
    await wait(()=>!document.getElementById("main-film").muted);
    await page.locator("#movie_player").evaluate(el=>el.classList.remove("ad-showing"));
    await wait(()=>document.getElementById("main-film").muted);
    await page.locator("ytd-watch-metadata h1").evaluate(el=>el.textContent="A walk outside");
    await wait(()=>!document.getElementById("main-film").muted);
    await page.locator("ytd-watch-metadata h1").evaluate(el=>el.remove());
    await wait(()=>document.getElementById("main-film").muted);
    await page.evaluate(id=>history.pushState({},"","/watch?v="+id),next);
    await wait(()=>!document.getElementById("main-film").muted);
    await page.locator("ytd-watch-flexy").evaluate((el,id)=>el.setAttribute("video-id",id),next);
    await page.waitForTimeout(60);
    assert.equal(await page.locator("#main-film").evaluate(v=>v.muted),false,"old global metadata cannot bind the next watch player");
    await page.evaluate(id=>{
      const url="https://www.youtube.com/watch?v="+id;
      document.querySelector("link[rel=canonical]").href=url;
      document.querySelector("meta[property='og:url']").content=url;
      document.querySelector("meta[property='og:title']").content="Outdoor cooking";
    },next);
    await page.waitForTimeout(60);
    assert.equal(await page.locator("#main-film").evaluate(v=>v.muted),false,"unrelated page heading and stale document title do not describe current player");
    await page.locator('meta[property="og:title"]').evaluate(el=>el.content="Doomsday trailer");
    await wait(()=>document.getElementById("main-film").muted && !document.getElementById("suggestion").muted);
    assert.deepEqual(errors,[]);
    console.log("PASS YouTube watch primary binding, associated title, validated OG fallback, ad transitions, neutral recommendation and stale SPA identity");

    const shortId="YJkQilctO_w", shortUrl="https://www.youtube.com/shorts/"+shortId;
    const shortPlayer=(id,name)=>`<ytd-reel-video-renderer-cow><div id="shorts-player">${player(name)}<a class="ytp-title-link" href="/watch?v=${id}">Watch video</a></div></ytd-reel-video-renderer-cow>`;
    await load("shorts/"+shortId,shortPlayer(shortId,"playing-short")+shortPlayer("XXXXXX12345","queued-short"),
      `<link rel="canonical" href="${shortUrl}"><meta property="og:url" content="${shortUrl}"><meta property="og:title" content="Avengers Doomsday"></meta>`);
    await wait(()=>document.getElementById("playing-short").muted && document.getElementById("playing-short").paused);
    assert.equal(await page.locator("#queued-short").evaluate(v=>v.muted),false);
    await page.locator("a.ytp-title-link").first().evaluate(el=>el.href="/shorts/another-one");
    await wait(()=>!document.getElementById("playing-short").muted);
    await page.locator("a.ytp-title-link").first().evaluate((el,url)=>el.href=url,shortUrl);
    await wait(()=>document.getElementById("playing-short").muted);
    await page.locator("link[rel=canonical]").evaluate(el=>el.href="/shorts/stale");
    await wait(()=>!document.getElementById("playing-short").muted);
    console.log("PASS captionless Short uses its own exact permalink and canonical/OG identity; queued and stale-route players stay untouched");

    const row=(id,title)=>`<search-telemetry-tracker data-testid="search-sdui-post" data-thingid="t3_${id}" id="${id}" style="display:block;width:732px;height:141px"><div><h3>${title}</h3><p>Discuss here</p></div></search-telemetry-tracker>`;
    await load("https://www.reddit.com/r/example/search/?q=Avengers",`<shreddit-app id="shell" role="application" aria-label="Avengers results" style="display:block"><shreddit-title title="Avengers search"></shreddit-title>
      <screen-reader-alert-outlet role="status"><faceplate-screen-reader-content>Avengers results loaded</faceplate-screen-reader-content></screen-reader-alert-outlet>
      <header><form role="search"><input id="query" aria-label="Avengers search" value="Avengers"><button>Search Avengers</button></form></header>
      <main><search-telemetry-tracker id="aggregate" aria-label="Avengers results" style="display:block"><section aria-label="Avengers collections">
      ${row("movie-row","Doomsday trailer")}${row("neutral-row","Best camera settings")}${row("train-row","Train times")}
      </section></search-telemetry-tracker></main>
      <div aria-live="polite"><div class="message-in" id="actual-chat">Avengers discussion in a real message</div></div></shreddit-app>`);
    assert.deepEqual(await marks(),["actual-chat","movie-row"]);
    await page.locator("#query").fill("camera");
    assert.equal(await page.locator("#query").inputValue(),"camera");
    assert.equal(await page.locator("#neutral-row").evaluate(el=>getComputedStyle(el).visibility),"visible");
    await page.locator("#neutral-row h3").evaluate(el=>el.textContent="Avengers results update");
    await wait(()=>document.getElementById("neutral-row").inert);
    assert.deepEqual(await marks(),["actual-chat","movie-row","neutral-row"]);
    assert.equal(await page.locator("body").evaluate(el=>el.inert || document.documentElement.inert),false);
    assert.deepEqual(errors,[]);
    console.log("PASS Reddit search result trackers are independent; document shells, search input and accessibility announcements stay usable; live chat messages still filter");
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
