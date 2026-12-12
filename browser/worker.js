"use strict";
importScripts("policy.js");
const policy = BeforeCreditsPolicy;
const queues = new Map();
function queue(key, task) {
  const next = (queues.get(key) || Promise.resolve()).catch(()=>{}).then(task);
  queues.set(key,next);
  next.finally(()=>{if (queues.get(key)===next) queues.delete(key);}).catch(()=>{});
  return next;
}
const prefs = () => chrome.storage.local.get(policy.defaults);
const registrationId = "bc-first-paint";
function registerCurtain() {
  return queue("registration", async () => {
    const saved = await prefs();
    const active = policy.scriptPolicy(saved);
    const [old] = await chrome.scripting.getRegisteredContentScripts({ids:[registrationId]});
    const spec = {id:registrationId,...active,js:["pending.js"],runAt:"document_start",persistAcrossSessions:true};
    if (!old) await chrome.scripting.registerContentScripts([spec]);
    else await chrome.scripting.updateContentScripts([spec]);
    const exemptionId="bc-social-first-paint-exempt";
    const excluded=Object.entries(saved.sites || {}).filter(([host,enabled])=>enabled===false && policy.isProtected(host))
      .map(([host])=>"*://"+policy.normalizeHost(host)+"/*");
    const [prior]=await chrome.scripting.getRegisteredContentScripts({ids:[exemptionId]});
    if (!excluded.length){
      if(prior) await chrome.scripting.unregisterContentScripts({ids:[exemptionId]});
    } else {
      const pass={id:exemptionId,matches:excluded,js:["pass.js"],runAt:"document_start",persistAcrossSessions:true};
      if(prior)await chrome.scripting.updateContentScripts([pass]);
      else await chrome.scripting.registerContentScripts([pass]);
    }
  });
}
registerCurtain().catch(()=>{});
releaseObsoleteMutes().catch(()=>{});
chrome.runtime.onInstalled.addListener(()=>registerCurtain().catch(()=>{}));
chrome.runtime.onStartup.addListener(()=>registerCurtain().catch(()=>{}));
chrome.storage.onChanged.addListener((updates,area)=>{
  if (area==="local" && (updates.sites || updates.strict)) registerCurtain().catch(()=>{});
  if (area==="local" && (updates.coverAllMedia || updates.sites || updates.strict)) releaseObsoleteMutes().catch(()=>{});
});
function hostOf(url) {
  try { const parsed = new URL(url); return /^https?:$/.test(parsed.protocol) ? parsed.hostname : ""; }
  catch { return ""; }
}
function updateSound(id, requested, sourceHost, onlyRelease=false) {
  return queue("tab:"+id, async () => {
    const saved=await prefs();
    let tab = await chrome.tabs.get(id);
    const host = hostOf(tab.pendingUrl || tab.url);
    // A replaced document must not toggle the next site's sound.
    if (sourceHost !== undefined && host !== sourceHost) return {muted:!!tab.mutedInfo?.muted};
    const change=policy.tabMuteChange(host,saved,requested!==false,tab.mutedInfo,chrome.runtime.id);
    if (change===false || (change===true && !onlyRelease)) tab=await chrome.tabs.update(id,{muted:change});
    return {muted:!!tab.mutedInfo?.muted};
  });
}
async function releaseObsoleteMutes() {
  const muted=await chrome.tabs.query({muted:true});
  await Promise.all(muted.filter(tab=>tab.mutedInfo?.extensionId===chrome.runtime.id)
    .map(tab=>updateSound(tab.id,true,undefined,true).catch(()=>{})));
}
chrome.tabs.onUpdated.addListener((id,change,tab)=>{
  if (change.mutedInfo?.muted===false) chrome.tabs.sendMessage(id,{type:"bc-keep-quiet"},{frameId:0}).catch(()=>{});
  if ((change.status==="loading" || change.url) && (tab.pendingUrl || tab.url || change.status==="loading")) updateSound(id,true).catch(()=>{});
});
function countBounces(count) {
  return queue("counter", async () => {
    if (!Number.isSafeInteger(count) || count<1) return;
    const day=policy.localDay();
    const {bounceToday:previous}=await chrome.storage.local.get("bounceToday");
    const total=(previous?.day===day && Number.isSafeInteger(previous.total) ? previous.total : 0)+count;
    await chrome.storage.local.set({bounceToday:{day,total}});
    return total;
  });
}
let lastFx = 0;
function playFx(kind) {
  return queue("effects",async () => {
    if (!(await prefs()).soundFx || Date.now()-lastFx<380) return {played:false};
    lastFx=Date.now();
    const url=chrome.runtime.getURL("offscreen.html");
    const documents=await chrome.runtime.getContexts({contextTypes:["OFFSCREEN_DOCUMENT"],documentUrls:[url]});
    if (!documents.length) await chrome.offscreen.createDocument({
      url:"offscreen.html",reasons:["AUDIO_PLAYBACK"],justification:"Play user-enabled synthesized spoiler bouncer sounds separately from muted tab media."
    });
    if (!(await prefs()).soundFx) return {played:false};
    return chrome.runtime.sendMessage({type:"bc-fx-play",kind});
  });
}
function changePref(message) {
  return queue("preferences",async () => {
    const before=await prefs(), key=message.key, value=message.value;
    let patch;
    if (key==="site") {
      const host=policy.normalizeHost(message.host);
      if (!host || (value!==null && typeof value!=="boolean")) throw new Error("Invalid site choice");
      const sites={...before.sites};
      if (value===null) delete sites[host];
      else sites[host]=value;
      patch={sites};
    } else if (["strict","coverAllMedia","soundFx"].includes(key) && typeof value==="boolean") patch={[key]:value};
    else if (key==="preset" && ["doomsday","general"].includes(message.name) && typeof value==="boolean") patch={presets:{...policy.defaults.presets,...before.presets,[message.name]:value}};
    else if (key==="terms" && Array.isArray(value)) patch={terms:[...new Set(value.filter(v=>typeof v==="string").map(v=>v.trim().slice(0,120)).filter(Boolean))].slice(0,100)};
    else if (key==="addTitle" || key==="removeTitle") {
      const title=String(value || "").trim().slice(0,120);
      if (!title || !/[\p{L}\p{N}]/u.test(title)) throw new Error("Enter a title with letters or numbers.");
      let titles=(Array.isArray(before.titles) ? before.titles : []).filter(t=>typeof t==="string");
      if (key==="addTitle" && !titles.some(t=>t.toLowerCase()===title.toLowerCase())) {
        if (titles.length>=40) throw new Error("Remove a title to add another.");
        titles=[...titles,title];
      }
      if (key==="removeTitle") titles=titles.filter(t=>t!==title);
      patch={titles};
    } else throw new Error("Unknown setting");
    await chrome.storage.local.set(patch);
    if (key==="site" || key==="strict") await registerCurtain();
    return {ok:true};
  });
}
chrome.runtime.onMessage.addListener((message,sender,respond)=>{
  if (sender.id!==chrome.runtime.id || !message) return;
  const popup=sender.url===chrome.runtime.getURL("popup.html");
  const page=sender.frameId===0 && sender.tab?.id!=null && !!hostOf(sender.url);
  let task;
  switch(message.type) {
    case "bc-pref": if (popup) task=changePref(message); break;
    case "bc-sample-fx": if (popup) task=playFx("bounce"); break;
    case "bc-sound": if (page) task=updateSound(sender.tab.id,message.guard===true,hostOf(sender.url)); break;
    case "bc-bounce":
      if (page) task=Promise.all([countBounces(message.count),playFx("bounce").catch(()=>({played:false}))]).then(([total])=>({total}));
      break;
    case "bc-slam": if (page) task=playFx("slam"); break;
  }
  if (!task) return;
  task.then(result=>respond(result || {}),error=>respond({error:error.message || "Unavailable"}));
  return true;
});
