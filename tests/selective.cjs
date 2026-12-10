/* Real browser regression for selective playback on Reels-style cards and standalone posts. */
const assert = require("node:assert/strict");
const {chromium} = require(process.env.BC_PLAYWRIGHT || "playwright-core");
const fs = require("node:fs"), path = require("node:path");
const dir = path.resolve(process.env.BC_EXTENSION_DIR || path.join(__dirname,"../browser"));
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.BC_CHROMIUM||undefined,args:["--autoplay-policy=no-user-gesture-required"]});
  try{
    const page=await browser.newPage();
    const player=id=>'<div><div><video id="'+id+'" width="200" height="105" loop playsinline src="/test.webm"></video></div></div>';
    const card=(id,caption)=>'<div data-virtualized><div>'+player(id)+'</div><div><span>'+caption+'</span></div></div>';
    let standalone=false;
    await page.route("https://www.instagram.com/**",route=>{
      if(route.request().url().endsWith("/test.webm"))return route.fulfill({contentType:"video/webm",body:fs.readFileSync(path.join(dir,"practice.webm"))});
      const html=standalone
        ? '<html><head><meta property="og:url" content="https://www.instagram.com/p/movie-test/"><meta property="og:description" content="A Doomsday trailer edit"></head><body><main><div>'+player("primary")+'</div><aside><article>'+player("suggestion")+'Sports</article></aside></main></body></html>'
        : '<html><body><header>Doomsday search</header><main>'+card("safe","A football highlight")+card("match","My Avengers: Doomsday edit")+card("unknown","Camera roll")+'</main><img id="photo" alt="stadium"><audio id="audio"></audio></body></html>';
      return route.fulfill({contentType:"text/html",body:html});
    });
    async function start(url){
      await page.goto(url);
      await page.addStyleTag({path:path.join(dir,"guard.css")});
      for(const js of ["matcher.js","bouncer.js","guard.js"])await page.addScriptTag({path:path.join(dir,js)});
      await page.evaluate(()=>{window.guard=BeforeCreditsGuard.start();});
    }
    const media=async id=>page.locator("#"+id).evaluate(v=>({muted:v.muted,paused:v.paused,opacity:getComputedStyle(v).opacity}));
    const wait=async fn=>page.waitForFunction(fn,undefined,{timeout:3500});
    await start("https://www.instagram.com/reels/");
    assert.deepEqual(await media("safe"),{muted:false,paused:true,opacity:"1"});
    await page.locator("#safe").evaluate(v=>v.play());
    await wait(()=>document.querySelector("#safe").currentTime>.15);
    assert.deepEqual(await media("safe"),{muted:false,paused:false,opacity:"1"});
    assert.deepEqual(await media("match"),{muted:true,paused:true,opacity:"0"});
    assert.equal((await media("unknown")).muted,false);
    assert.equal((await media("audio")).muted,false);
    assert.equal(await page.locator("#photo").evaluate(v=>getComputedStyle(v).opacity),"1");
    await page.evaluate(()=>{document.querySelector("#safe").closest("[data-virtualized]").querySelector("span").textContent="A Doctor Doom fan edit";});
    await wait(()=>document.querySelector("#safe").muted&&document.querySelector("#safe").paused);
    await page.evaluate(()=>{document.querySelector("#safe").closest("[data-virtualized]").querySelector("span").textContent="Another football highlight";});
    await wait(()=>!document.querySelector("#safe").muted && !document.querySelector("#safe").paused);
    await page.evaluate(()=>guard.setFilter({coverAllMedia:true}));
    assert.equal((await media("unknown")).opacity,"0");
    await page.evaluate(()=>guard.setFilter({coverAllMedia:false}));
    assert.equal((await media("unknown")).opacity,"1");
    assert.equal((await media("unknown")).muted,false);
    assert.deepEqual(await media("match"),{muted:true,paused:true,opacity:"0"});
    standalone=true;await start("https://www.instagram.com/p/movie-test/");
    assert.deepEqual(await media("primary"),{muted:true,paused:true,opacity:"0"});
    assert.equal((await media("suggestion")).muted,false);
    await page.evaluate(()=>history.pushState({},"","/p/another-post/"));
    await wait(()=>!document.querySelector("#primary").muted);
    console.log("PASS neutral playback and sound, matched adjacent video, late caption and reused node, unrelated image and audio, independent cover-all switch, permalink evidence, neutral suggestion, stale route metadata");
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
