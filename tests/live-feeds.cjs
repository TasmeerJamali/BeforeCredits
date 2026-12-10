/* Opt-in live smoke test. Uses real public sites and an unpacked extension in a disposable profile.
   Set BC_PLAYWRIGHT, BC_CHROMIUM and optionally BC_EXTENSION_DIR, BC_LIVE_DIR, BC_LIVE_SITES.
   Run with node tests/live-feeds.cjs. Outputs contain metrics only, never page text, media URLs or login material. */
const {chromium}=require(process.env.BC_PLAYWRIGHT || "playwright-core");
const fs=require("node:fs"), os=require("node:os"), path=require("node:path");
const {performance}=require("node:perf_hooks");
const previewOnly=process.env.BC_LIVE_PREVIEW_ONLY==="1";
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const targets={
  youtube:"https://www.youtube.com/watch?v=aqz-KE-bpKQ",
  youtubeSearch:"https://www.youtube.com/results?search_query=Avengers%3A+Doomsday",
  shorts:"https://www.youtube.com/shorts/",
  matchShort:"https://www.youtube.com/shorts/YJkQilctO_w",
  instagram:"https://www.instagram.com/reels/",
  reddit:"https://www.reddit.com/r/oddlysatisfying/",
  redditSearch:"https://www.reddit.com/r/marvelstudios/search/?q=Avengers%20Doomsday",
  x:"https://x.com/NASA",
  whatsapp:"https://web.whatsapp.com/",
  nonSocial:"https://www.w3schools.com/html/html5_video.asp"
};
async function waitFor(fn,ms=4500) {
  const until=Date.now()+ms; let value;
  do {try {value=await fn();}catch{} if(value) return value;await delay(90);}while(Date.now()<until);
  return false;
}
function errorType(e){
  const msg=String(e?.message || e);
  const network=msg.match(/net::[A-Z_]+/);if(network)return network[0];
  if(/timeout|timed out/i.test(msg))return "timeout";
  if(/closed|detached|destroyed/i.test(msg))return "target-closed";
  return msg.replace(/https?:\/\/\S+/gi,"[url]").split("\n")[0].slice(0,110);
}
function digestPrefs(value) {
  return {strict:value.strict===true,soundFx:value.soundFx===true,all:value.coverAllMedia===true,
    doomsday:value.presets?.doomsday!==false,general:value.presets?.general===true,
    sites:value.sites || {},titles:(value.titles || []).length,terms:(value.terms || []).length,dayCount:value.bounceToday?.total || 0};
}
function assessSite(s) {
  const checks=[];
  function result(check,outcome,detail){checks.push({check,outcome,detail});}
  const pass=(check,detail)=>result(check,"passed",detail);
  const fail=(check,detail)=>result(check,"failed",detail);
  const limited=(check,detail)=>result(check,"limited",detail);
  let surfaceGate=false;
  if(s.error){limited("access",s.error);surfaceGate=true;}
  if(s.initial?.access.challenge){limited("feed","Public site presented a human-verification challenge.");surfaceGate=true;}
  if(s.initial?.access.unsupported){limited("feed","The site displayed its unsupported-browser screen.");surfaceGate=true;}
  if(s.initial?.access.qr && !s.initial.posts && !s.initial.videoElements){limited("feed","Only a pairing or login screen was available.");surfaceGate=true;}
  if(s.initialPopup){
    if(s.initialPopup.host===s.initial.host)pass("toolbar popup","Chrome action opened against the requested host.");
    else fail("toolbar popup","The popup targeted another host.");
    if(s.settingsRestored && s.tabMuteRestored)pass("restore","Preference values, exact site overrides and tab mute were restored.");
    else fail("restore",s.restoreError||"Settings or initial tab mute differed after cleanup.");
  }
  if(s.popupErrors || s.consoleErrors.extension || s.pageErrors.extension)fail("extension errors","An extension-origin console error or exception was observed.");
  if(s.watchTitleConfirmed){
    if(s.titleMatched)pass("watch custom title","The verified current watch title caused its player to lock.");
    else fail("watch custom title","The current heading and watch ID matched but the player remained unlocked.");
    if(s.counterAfter>s.counterBefore && s.popupCounter===s.counterAfter)pass("daily counter","Stored and visible counts agreed after the actual interception.");
    else fail("daily counter","A confirmed title interception did not produce a matching counter update.");
  }
  if(s.shortDetails?.titleMatches && s.shortDetails.ogMatches && s.initialPopup?.doomsday && s.shortDetails.activeVideos.some(v=>v.ready>=2)){
    if(s.shortDetails.activeVideos.some(v=>v.ready>=2 && v.locked && v.muted && v.paused))pass("matching Short","Loaded topic-matching player was covered, paused and muted.");
    else fail("matching Short","A loaded topic-matching Short played or remained uncovered.");
  }
  if(s.rows?.total){
    if(s.rows.covered>0 && s.rows.first.some(r=>r.matched && r.inert && r.thumbnailHidden && r.linkHidden))pass("search results","The matching result row, thumbnail and link were covered.");
    else fail("search results","No complete matching search row was covered.");
  }
  const timer=s.timer,candidates=s.candidates||[],ready=s.protected?.players?.some(p=>p.ready>=2 && p.source && !p.error);
  const eligible=ready && candidates.some(c=>c.intersection?.intersects && c.intersection.rect[2]>=24 && c.intersection.rect[3]>=24 &&
    c.visibleWidth>=24 && c.visibleHeight>=24 && !c.hidden.length && !c.foreignInert.some(([,owned])=>!owned));
  if(!timer)limited("muted preview","No preview was attempted.");
  else if(timer.availability){
    if(!surfaceGate && eligible && /No eligible video/.test(timer.availability))fail("muted preview","A ready, intersecting, covered video had no popup preview control.");
    else limited("muted preview",timer.availability);
  }else if(timer.start?.muted===false || timer.after?.muted===false){fail("muted preview","The preview exposed an unmuted player.");}
  else if(!timer.advanced)limited("muted preview","The page did not provide advancing playback during the sample.");
  else{
    pass("muted preview","The selected real video advanced while muted.");
    if(!timer.closed || timer.elapsedMs>17500)fail("time limit","A preview remained open beyond the allowed observation window.");
    else if(timer.elapsedMs<14400)limited("time limit","The page re-covered before the 15-second deadline; timeout expiry was not observed.");
    else pass("time limit","Re-covered at "+timer.elapsedMs+" ms from the UI action.");
    if(s.scroll?.advanced && s.scroll.closed)pass("scroll re-cover","A second advancing preview closed after the real wheel action.");
    else if(s.scroll && !s.scroll.closed && s.scroll.end?.inView===0)fail("scroll re-cover","The preview remained active after the player left the viewport.");
    else limited("scroll re-cover","A separate off-screen playback closure was not demonstrated.");
  }
  if(s.allMuted===false && !surfaceGate)fail("all-media audio","All-media was enabled but the protected tab was not muted.");
  const onlySearch=s.name==="youtubeSearch" && s.rows?.covered>0 && !s.initial?.videoElements;
  s.checks=checks;
  s.status=checks.some(c=>c.outcome==="failed")?"failed":checks.some(c=>c.outcome==="limited" && !(onlySearch && c.check==="muted preview"))?"limited":"verified";
}
class TargetSession {
  constructor(cdp,id){this.cdp=cdp;this.id=id;this.serial=0;this.pending=new Map();this.events=()=>{};
    this.onMessage=packet=>{if(packet.sessionId!==id)return;const msg=JSON.parse(packet.message);const pending=this.pending.get(msg.id);
      if(!pending){if(msg.method)this.events(msg.method,msg.params);return;}this.pending.delete(msg.id);clearTimeout(pending.timer);
      if(msg.error)pending.reject(Error(msg.error.message));else pending.resolve(msg.result);};
    cdp.on("Target.receivedMessageFromTarget",this.onMessage);}
  static async attach(cdp,id){const r=await cdp.send("Target.attachToTarget",{targetId:id,flatten:false});return new TargetSession(cdp,r.sessionId);}
  async send(method,params={}){
    const id=++this.serial;
    const reply=new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.pending.delete(id);reject(Error("CDP operation timeout"));},4500);this.pending.set(id,{resolve,reject,timer});});
    const sent=this.cdp.send("Target.sendMessageToTarget",{sessionId:this.id,message:JSON.stringify({id,method,params})});
    const [,result]=await Promise.all([sent,reply]);return result;
  }
  async eval(expression){
    const {result,exceptionDetails}=await this.send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});
    if(exceptionDetails)throw Error("Extension page evaluation failed");return result.value;
  }
  async close(){this.cdp.off("Target.receivedMessageFromTarget",this.onMessage);await this.cdp.send("Target.detachFromTarget",{sessionId:this.id}).catch(()=>{});}
}
class Popup {
  constructor(cdp,worker,onError){this.cdp=cdp;this.worker=worker;this.onError=onError;this.url=worker.url().replace(/worker\.js$/,"popup.html");}
  async open(){
    const get=async()=>(await this.cdp.send("Target.getTargets")).targetInfos.find(t=>t.url===this.url);
    let target=await get();
    if(!target){await this.worker.evaluate(()=>chrome.action.openPopup());target=await waitFor(get,4000);}
    if(!target)throw Error("Toolbar popup target unavailable");
    if(target.targetId!==this.target || !this.session){if(this.session)await this.session.close();this.target=target.targetId;this.session=await TargetSession.attach(this.cdp,this.target);
      this.session.events=(m,p)=>{if(m==="Runtime.exceptionThrown" || (m==="Runtime.consoleAPICalled" && p.type==="error"))this.onError();};
      await this.session.send("Runtime.enable");}
    if(!await waitFor(()=>this.session.eval("!!document.getElementById('site') && document.getElementById('status').textContent!=='Checking'")))throw Error("Toolbar popup not ready");
    return this.session;
  }
  async info(){const s=await this.open();return s.eval("({host:document.querySelector('#hostname').textContent,active:document.querySelector('#status').textContent,site:document.querySelector('#site').checked,all:document.querySelector('#coverAllMedia').checked,sound:document.querySelector('#soundFx').checked,general:document.querySelector('#general').checked,doomsday:document.querySelector('#doomsday').checked,strict:document.querySelector('#strict').checked,total:document.querySelector('#total').textContent,preview:!document.querySelector('#single').hidden})");}
  async click(sel){
    const s=await this.open();
    const xy=await s.eval("(()=>{const e=document.querySelector("+JSON.stringify(sel)+");if(!e || e.disabled || e.hidden)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return r.width && r.height ? {x:r.x+r.width/2,y:r.y+r.height/2} : null;})()");
    if(!xy)return false;
    await s.send("Input.dispatchMouseEvent",{type:"mousePressed",button:"left",clickCount:1,...xy});await s.send("Input.dispatchMouseEvent",{type:"mouseReleased",button:"left",clickCount:1,...xy});return true;
  }
  async set(id,on){const s=await this.open();if((await s.eval("document.getElementById("+JSON.stringify(id)+").checked"))===on)return;
    if(!await this.click("#"+id))throw Error("Setting unavailable: "+id);
    if(!await waitFor(async()=>await (await this.open()).eval("document.getElementById("+JSON.stringify(id)+").checked")===on))throw Error("Setting did not update: "+id);
  }
  async addTitle(value){if(!await this.click("#title"))throw Error("Custom title input unavailable");await this.session.send("Input.insertText",{text:value});await this.click("#add");}
  async close(){if(this.session)await this.session.close();this.session=null;if(this.target)await this.cdp.send("Target.closeTarget",{targetId:this.target}).catch(()=>{});this.target=null;}
}
async function surface(page) {
  return page.evaluate(()=>{
    const body=(document.body?.innerText || "").slice(0,50000).toLowerCase();
    const view=el=>{const b=el.getBoundingClientRect();return Math.min(b.right,innerWidth)-Math.max(b.left,0)>42 && Math.min(b.bottom,innerHeight)-Math.max(b.top,0)>32;};
    const vs=[...document.querySelectorAll("video")];
    return {host:location.hostname,mode:document.documentElement.dataset.bcMode || "off",bodyChars:body.length,
      posts:document.querySelectorAll("shreddit-post,article,[data-testid=tweet],ytd-rich-item-renderer,ytd-reel-video-renderer").length,
      videoElements:vs.length,inView:vs.filter(view).length,mediaCovered:vs.filter(v=>v.hasAttribute("data-bc-media")).length,
      previews:document.querySelectorAll("[data-bc-preview]").length,iframes:document.querySelectorAll("iframe").length,
      access:{signInMention:/sign in|log in|log into|login/.test(body),qr:/qr code|scan.{0,80}qr/.test(body)||!!document.querySelector("canvas[aria-label*='QR' i],[aria-label*='Scan this QR' i]"),
        challenge:/not a bot|blocked by network security|verify you are human|automated queries|confirm you.re not a bot|prove your humanity|complete the challenge below/.test(body),
        unsupported:/unsupported browser|browser is not supported|works with google chrome|update your browser/.test(body),
        unavailable:/video unavailable|couldn.t load|page is not available|something went wrong|isn.t available/.test(body)},
      players:vs.filter(view).slice(0,2).map(v=>({ready:v.readyState,paused:v.paused,muted:v.muted,source:!!(v.currentSrc||v.srcObject),error:v.error?.code||null,time:+v.currentTime.toFixed(2)}))};
  });
}
async function preview(page,popup,rec,method) {
  const out={method};
  if(!await waitFor(async()=>(await popup.info()).preview,rec.protected?.inView?6000:700)){out.availability="No eligible video exposed by this popup";return out;}
  const started=performance.now();
  if(!await popup.click("#single")){out.availability="Popup preview control unavailable";return out;}
  const tracking=await waitFor(()=>page.evaluate(()=>{
    const v=document.querySelector("video[data-bc-preview]");if(!v)return null;return {time:v.currentTime,muted:v.muted,paused:v.paused,ready:v.readyState};
  }),3500);
  if(!tracking){out.availability="Preview never exposed a marked player";return out;}
  out.openMs=Math.round(performance.now()-started);out.start=tracking;
  await delay(800);
  out.after=await page.evaluate(()=>{const v=document.querySelector("video[data-bc-preview]");return v?{time:+v.currentTime.toFixed(3),paused:v.paused,muted:v.muted,ready:v.readyState,error:v.error?.code||null}:null;});
  out.advanced=!!out.after && out.after.time>tracking.time+.05 && !out.after.paused && out.after.muted;
  if(method==="scroll"){
    await popup.close(); const size=page.viewportSize();
    await page.mouse.move((size?.width || 900)/2,(size?.height || 700)/2);await page.mouse.wheel(0,(size?.height || 700)*2.2);
    await delay(360);
  }
  const shut=await waitFor(()=>page.evaluate(()=>!document.querySelector("video[data-bc-preview]")),method==="timer"?16500:2300);
  out.closed=!!shut;out.elapsedMs=Math.round(performance.now()-started);
  out.end=await surface(page);
  if(!shut){const ui=await popup.info();if(ui.preview) await popup.click("#single");}
  return out;
}
async function runLive(){
  const dir=path.resolve(process.env.BC_EXTENSION_DIR||path.join(__dirname,"../browser")), destination=path.resolve(process.env.BC_LIVE_DIR || "work/live-qa");
  const names=(process.env.BC_LIVE_SITES || Object.keys(targets).join(",")).split(",");
  const profile=fs.mkdtempSync(path.join(os.tmpdir(),"beforecredits-live-"));fs.mkdirSync(destination,{recursive:true});
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,"manifest.json")));
  const report={extension:manifest.version,mode:previewOnly?"direct media control":"full site flow",started:new Date().toISOString(),sites:[],errors:{extension:0,site:0,unattributed:0},source:path.basename(dir)};
  const snapshot=()=>fs.writeFileSync(path.join(destination,"live-feeds-"+names.join("-")+".json"),JSON.stringify(report,null,2));
  let ctx;
  try{
    ctx=await chromium.launchPersistentContext(profile,{headless:true,channel:process.env.BC_CHROMIUM?undefined:"chromium",executablePath:process.env.BC_CHROMIUM||undefined,
      viewport:{width:1280,height:820},args:["--mute-audio","--disable-extensions-except="+dir,"--load-extension="+dir]});
    const worker=ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker");
    const extOrigin="chrome-extension://"+new URL(worker.url()).hostname, prefs=async()=>digestPrefs(await worker.evaluate(()=>chrome.storage.local.get(null)));
    report.chromium=ctx.browser()?.version() || await (await ctx.newCDPSession(ctx.pages()[0])).send("Browser.getVersion").then(r=>r.product);
    for(const name of names){
      if(!targets[name])throw Error("Unknown live test target");
      const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);page.setDefaultTimeout(5000);
      const rec={name,url:targets[name],started:new Date().toISOString(),popupErrors:0,pageErrors:{extension:0,site:0,unattributed:0},consoleErrors:{extension:0,site:0,unattributed:0}};
      const popup=new Popup(cdp,worker,()=>{rec.popupErrors++;report.errors.extension++;});
      report.sites.push(rec);snapshot();
      const classify=source=>source?.includes(extOrigin)?"extension":/https?:\/\//.test(source||"")?"site":"unattributed";
      page.on("pageerror",e=>{const group=classify(e.stack);rec.pageErrors[group]++;report.errors[group]++;});
      page.on("console",m=>{if(m.type()==="error"){const group=classify(m.location().url);rec.consoleErrors[group]++;report.errors[group]++;}});
      let original,tabId,networkStatus;
      page.on("response",response=>{if(response.request().isNavigationRequest() && response.request().frame()===page.mainFrame())networkStatus=response.status();});
      try{
        const resp=await page.goto(targets[name],{waitUntil:"commit",timeout:25000});rec.http=resp?.status()||networkStatus;
        await page.waitForLoadState("domcontentloaded",{timeout:7000}).catch(()=>{});
        await waitFor(async()=>{const s=await surface(page);return s.players.some(v=>v.source && v.ready>=2) || (s.posts>1 && !s.videoElements) || s.access.qr || s.access.challenge || s.access.unsupported;},
          ["youtube","shorts","matchShort","instagram"].includes(name)?16000:9000);
        rec.initial=await surface(page);
        if(name==="redditSearch"){
          rec.searchRows=await page.evaluate(()=>({
            bodyInert:document.body.inert,availableRows:document.querySelectorAll('[data-testid="search-sdui-post"]').length,
            coveredRows:document.querySelectorAll('[data-testid="search-sdui-post"][data-bc-block]').length,
            accessibleSearch:[...document.querySelectorAll('input[type=search],input[name=q],input[placeholder*=Search]')].some(e=>!e.closest("[inert]")&&!e.disabled&&!e.readOnly)
          }));
        }
        tabId=await worker.evaluate(async host=>(await chrome.tabs.query({active:true,currentWindow:true})).find(t=>t.url && new URL(t.url).hostname===host)?.id,rec.initial.host);
        if(!tabId)throw Error("Wrong active browser tab");
        const muted=()=>worker.evaluate(async id=>(await chrome.tabs.get(id)).mutedInfo.muted,tabId);
        rec.originalTabMute=await muted();original=await popup.info();rec.initialPopup=original;rec.preferencesBefore=await prefs();
        if(original.host!==rec.initial.host)throw Error("Toolbar popup bound to a different host");
        if(name==="youtubeSearch"){
          await waitFor(()=>page.evaluate(()=>document.querySelectorAll("ytd-video-renderer,yt-lockup-view-model").length>=2),12000);
          rec.rows=await page.evaluate(()=>{
            const nodes=[...document.querySelectorAll("ytd-video-renderer,yt-lockup-view-model")];
            const summarize=el=>{
              const img=el.querySelector("img"),link=el.querySelector("a[href*='/watch']");
              const r=el.getBoundingClientRect();
              return {kind:el.localName,width:Math.round(r.width),height:Math.round(r.height),matched:el.hasAttribute("data-bc-block"),
                inert:el.inert,thumbnailHidden:img ? getComputedStyle(img).visibility==="hidden" || getComputedStyle(img).opacity==="0" : null,
                linkHidden:link?getComputedStyle(link).visibility==="hidden":null};
            };
            const secondary=document.querySelector("#secondary");
            const enclosing=[...(secondary?.querySelectorAll("img")||[])].filter(img=>img.getBoundingClientRect().width>45 && getComputedStyle(img).visibility!=="hidden").slice(0,3).map(img=>{
              let n=img;const chain=[];for(let i=0;n&&i<14;i++,n=n.parentElement)chain.push(n.localName+(n.id ? "#"+n.id : ""));
              return chain;
            });
            return {total:nodes.length,covered:nodes.filter(n=>n.hasAttribute("data-bc-block")).length,first:nodes.slice(0,3).map(summarize),visibleSidebarImageOwners:enclosing};
          });
          if(process.env.BC_LIVE_SCREENSHOTS && rec.rows.covered){
            const shots=path.resolve(process.env.BC_LIVE_SCREENSHOTS);fs.mkdirSync(shots,{recursive:true});
            await popup.close();
            const row=page.locator("ytd-video-renderer[data-bc-block],yt-lockup-view-model[data-bc-block]").first();
            await row.scrollIntoViewIfNeeded().catch(()=>{});await delay(500);
            await page.screenshot({path:path.join(shots,"public-youtube-search-context.jpg"),type:"jpeg",quality:87});
            const box=await row.boundingBox();
            if(box && box.y>=0 && box.y<700)await page.screenshot({path:path.join(shots,"public-youtube-search-row.jpg"),type:"jpeg",quality:91,
              clip:{x:0,y:0,width:Math.ceil(Math.min(page.viewportSize().width,box.x+box.width+3)),height:Math.ceil(Math.min(page.viewportSize().height,box.y+box.height+3))}});
          }
        }
        if(name==="matchShort" || name==="shorts"){
          rec.shortDetails=await page.evaluate(()=>{
            const topic=/avengers|doomsday|doctor doom/i;
            return {publicPath:location.pathname,titleMatches:topic.test(document.title),ogMatches:topic.test(document.querySelector('meta[property="og:title"]')?.content||""),
              activeRenderers:document.querySelectorAll('ytd-reel-video-renderer[is-active],ytd-reel-video-renderer[active],ytd-reel-video-renderer[visibility="visible"]').length,
              activeVideos:[...document.querySelectorAll("video")].filter(v=>{const r=v.getBoundingClientRect();return r.height>100 && r.top<innerHeight && r.bottom>0 && r.right>0 && r.left<innerWidth;}).map(v=>({ready:v.readyState,locked:v.hasAttribute("data-bc-media"),paused:v.paused,muted:v.muted})).slice(0,2)};
          });
        }
        if(name==="matchShort" && rec.shortDetails.titleMatches){
          await popup.set("doomsday",false);
          rec.presetOffUnlocked=!!await waitFor(()=>page.evaluate(()=>[...document.querySelectorAll("video")].some(v=>v.getBoundingClientRect().height>100 && !v.hasAttribute("data-bc-media"))));
          const start=performance.now();await popup.set("doomsday",true);
          const caught=await waitFor(()=>page.evaluate(()=>[...document.querySelectorAll("video")].some(v=>v.getBoundingClientRect().height>100 && v.hasAttribute("data-bc-media"))));
          rec.presetOnCoveredMs=caught?Math.round(performance.now()-start):null;
        }
        if(name==="nonSocial" && !original.site){
          await popup.set("strict",true);
          rec.strictSiteEnabled=!!await waitFor(async()=>(await surface(page)).mode==="guard");
          rec.strictSiteKeptTabSound=!await muted();
          await popup.set("strict",original.strict);
          rec.strictSiteRestored=!!await waitFor(async()=>(await surface(page)).mode==="off");
        }
        if(name==="youtube" && !previewOnly){
          rec.watchTitleConfirmed=!!await waitFor(()=>page.evaluate(()=>/big buck bunny/i.test(document.querySelector("ytd-watch-metadata h1")?.textContent||"") &&
            [...document.querySelectorAll("ytd-watch-flexy")].some(el=>el.getAttribute("video-id")===new URL(location.href).searchParams.get("v"))),12000);
          await popup.set("soundFx",true);
          const offscreen=await waitFor(async()=>(await cdp.send("Target.getTargets")).targetInfos.find(t=>t.url===worker.url().replace(/worker\.js$/,"offscreen.html")),4000);
          let fx,oscillators=0,running=false;
          if(offscreen){fx=await TargetSession.attach(cdp,offscreen.targetId);fx.events=(m,p)=>{
            if(m==="WebAudio.contextCreated" || m==="WebAudio.contextChanged")running ||= p.context?.contextState==="running";
            if(m==="WebAudio.audioNodeCreated" && p.node?.nodeType==="Oscillator")oscillators++;
          };await fx.send("WebAudio.enable").catch(()=>{});}
          await delay(650);
          const before=await prefs(),t=performance.now();await popup.addTitle("Big Buck Bunny");
          await waitFor(async()=>(await prefs()).titles===before.titles+1);
          rec.titleCommitMs=Math.round(performance.now()-t);
          rec.titleMatched=!!await waitFor(()=>page.evaluate(()=>!!document.querySelector("video[data-bc-media]")),4500);
          rec.titleToCoverMs=rec.titleMatched?Math.round(performance.now()-t):null;
          rec.counterBefore=before.dayCount;rec.counterAfter=(await prefs()).dayCount;
          rec.popupCounter=Number((await popup.info()).total.replace(/,/g,""));
          await delay(280);rec.soundFx={offscreen:!!offscreen,running,oscillators};
          if(fx)await fx.close();
          if((await prefs()).titles>before.titles)await popup.click("#titles .chip");
          rec.titleRemoved=!!await waitFor(async()=>(await prefs()).titles===before.titles);
          await popup.set("soundFx",original.sound);
        }
        if(!previewOnly){await popup.set("site",!original.site);await waitFor(async()=>(await surface(page)).mode===(original.site?"off":"guard"));}
        await popup.set("site",true);await waitFor(async()=>(await surface(page)).mode==="guard");
        if(!previewOnly){
          await popup.set("general",!original.general);await waitFor(async()=>(await prefs()).general!==original.general);
          await popup.set("general",original.general);
        }
        await popup.set("coverAllMedia",true);await waitFor(async()=>await muted() && (await page.evaluate(()=>document.documentElement.hasAttribute("data-bc-all-media"))));
        if(rec.initial.videoElements && !(await surface(page)).inView)await page.locator("video").first().scrollIntoViewIfNeeded().catch(()=>{});
        await delay(450);rec.protected=await surface(page);rec.allMuted=await muted();
        if(rec.protected.inView) rec.candidates=await page.evaluate(()=>Promise.all([...document.querySelectorAll("video")].filter(v=>v.getBoundingClientRect().height>60).slice(0,3).map(async v=>{
          let node=v,box=v.getBoundingClientRect(),left=Math.max(box.left,0),top=Math.max(box.top,0),right=Math.min(box.right,innerWidth),bottom=Math.min(box.bottom,innerHeight);
          const clipping=[],inert=[],hidden=[],ancestors=[];
          while(node && node!==document.body){const cls=node.localName+(node.id?"#"+node.id:"");if(node.inert)inert.push([cls,node.hasAttribute("data-bc-block")]);if(node.hidden)hidden.push(cls);
            const rect=node.getBoundingClientRect(),st=getComputedStyle(node);ancestors.push({tag:cls,class:node.className?.toString().slice(0,140),client:[node.clientLeft,node.clientTop,node.clientWidth,node.clientHeight],offset:[node.offsetLeft,node.offsetTop,node.offsetWidth,node.offsetHeight],rect:[rect.x,rect.y,rect.width,rect.height],
              position:st.position,offsetParent:node.offsetParent?.localName+"#"+node.offsetParent?.id,overflow:[st.overflowX,st.overflowY],contain:st.contain,contentVisibility:st.contentVisibility,clipPath:st.clipPath,display:st.display,transform:st.transform,hidden:node.hidden});
            if(node!==v){const style=getComputedStyle(node),b=node.getBoundingClientRect(),sx=node.offsetWidth?b.width/node.offsetWidth:1,sy=node.offsetHeight?b.height/node.offsetHeight:1,x=b.left+node.clientLeft*sx,y=b.top+node.clientTop*sy;
              if(style.overflowX!=="visible"){left=Math.max(left,x);right=Math.min(right,x+node.clientWidth*sx);}
              if(style.overflowY!=="visible"){top=Math.max(top,y);bottom=Math.min(bottom,y+node.clientHeight*sy);}
              if(right<=left||bottom<=top){clipping.push(cls);break;}}
            node=node.assignedSlot||node.parentElement||node.getRootNode().host;
          }
          const intersection=await new Promise(resolve=>{let timer;const io=new IntersectionObserver(([e])=>{io.disconnect();clearTimeout(timer);resolve({intersects:e.isIntersecting,rect:[e.intersectionRect.x,e.intersectionRect.y,e.intersectionRect.width,e.intersectionRect.height],bounds:[e.boundingClientRect.x,e.boundingClientRect.y,e.boundingClientRect.width,e.boundingClientRect.height]});},{threshold:0});io.observe(v);timer=setTimeout(()=>{io.disconnect();resolve(null);},800);});
          return {visibility:getComputedStyle(v).visibility,foreignInert:inert,hidden,clipping,visibleWidth:right-left,visibleHeight:bottom-top,
            viewport:[innerWidth,innerHeight],intersection,ancestors,bouncers:document.querySelectorAll('[data-bc-card="video"]:not([hidden])').length};
        })));
        snapshot();
        if(process.env.BC_LIVE_SCREENSHOTS && rec.protected.inView) {
          const shots=path.resolve(process.env.BC_LIVE_SCREENSHOTS);fs.mkdirSync(shots,{recursive:true});
          const session=await popup.open();
          const clip=await session.eval("({x:0,y:0,width:document.body.scrollWidth,height:document.body.scrollHeight,scale:1})");
          const {data}=await session.send("Page.captureScreenshot",{format:"jpeg",quality:86,clip,captureBeyondViewport:true});
          fs.writeFileSync(path.join(shots,"public-"+name+"-toolbar.jpg"),Buffer.from(data,"base64"));
          const card=page.locator('[data-bc-card="video"]:visible').first();
          if(await card.count())await card.screenshot({path:path.join(shots,"public-"+name+"-shutter.jpg"),type:"jpeg",quality:87,timeout:2500}).catch(()=>{});
        }
        rec.timer=await preview(page,popup,rec,"timer");
        if (rec.timer.advanced) rec.scroll=await preview(page,popup,rec,"scroll");
        if(name==="matchShort"){
          await popup.set("coverAllMedia",false);await popup.close();
          await waitFor(()=>page.evaluate(()=>!document.documentElement.hasAttribute("data-bc-all-media")));
          const beforePath=await page.evaluate(()=>location.pathname);
          await page.keyboard.press("ArrowDown");
          const changed=await waitFor(()=>page.evaluate(prev=>location.pathname!==prev,beforePath),7000);
          rec.shortNavigation={changed:!!changed};
          if(changed){
            await waitFor(async()=>(await surface(page)).players.some(v=>v.ready>=2),7000);
            rec.shortNavigation.now=await page.evaluate(()=>({titleMatches:/avengers|doomsday|doctor doom/i.test(document.title),
              activeVideos:[...document.querySelectorAll("video")].filter(v=>{const r=v.getBoundingClientRect();return r.height>120 && r.top<innerHeight && r.bottom>0;}).map(v=>({ready:v.readyState,locked:v.hasAttribute("data-bc-media"),muted:v.muted,paused:v.paused})).slice(0,2)}));
          }
        }
        rec.status="completed";
      }catch(e){rec.status="limited";rec.error=errorType(e);rec.http??=networkStatus; if(!rec.initial)rec.initial=await surface(page).catch(()=>null);}
      finally{
        if(original)try{
          await popup.set("coverAllMedia",original.all);await popup.set("soundFx",original.sound);await popup.set("general",original.general);await popup.set("doomsday",original.doomsday);await popup.set("strict",original.strict);await popup.set("site",original.site);
          if(name==="youtube" && (await prefs()).titles>rec.preferencesBefore.titles)await popup.click("#titles .chip");
          // Restore existence of site exceptions, not only the effective boolean. The popup sets explicit host choices.
          const current=await prefs(),prior=rec.preferencesBefore;
          if(prior && JSON.stringify(current.sites)!==JSON.stringify(prior.sites))await worker.evaluate(sites=>chrome.storage.local.set({sites}),prior.sites);
          await delay(250);rec.finalPopup=await popup.info();rec.preferencesAfter=await prefs();
          let desired={...prior},actual={...rec.preferencesAfter};delete desired.dayCount;delete actual.dayCount;
          rec.settingsRestored=JSON.stringify(desired)===JSON.stringify(actual);
          rec.tabMuteRestored=await worker.evaluate(async id=>(await chrome.tabs.get(id)).mutedInfo.muted,tabId)===rec.originalTabMute;
        }catch(e){rec.restoreError=errorType(e);}
        await popup.close().catch(()=>{});await page.close().catch(()=>{});rec.finished=new Date().toISOString();assessSite(rec);snapshot();
        console.log(name,JSON.stringify({http:rec.http,status:rec.status,error:rec.error,video:rec.initial?.videoElements,covered:rec.protected?.mediaCovered,
          timer:rec.timer?.advanced?rec.timer.elapsedMs:rec.timer?.availability,scroll:rec.scroll?.closed,restored:rec.settingsRestored,extErrors:rec.pageErrors.extension+rec.consoleErrors.extension}));
      }
    }
  }finally{if(ctx)await ctx.close();fs.rmSync(profile,{recursive:true,force:true,maxRetries:5,retryDelay:100});report.finished=new Date().toISOString();snapshot();}
  if(report.sites.some(s=>s.status==="failed"))process.exitCode=1;
}
if(require.main===module)runLive().catch(e=>{console.error(errorType(e));process.exitCode=1;});
module.exports={Popup,TargetSession,assessSite};
