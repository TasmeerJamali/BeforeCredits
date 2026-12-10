"use strict";
const el=id=>document.getElementById(id);
const policy=BeforeCreditsPolicy;
let tabId, host="", practice=false, current=null, confirming=false, sequence=0, wordsDirty=false;
let preferences=policy.defaults, counter=null;
function total() {
  el("total").textContent=(counter?.day===policy.localDay() ? counter.total : 0).toLocaleString();
}
function controls() {
  el("site").checked=practice || (!!host && policy.isProtected(host,preferences));
  el("site").disabled=!host || practice;
  el("hostname").textContent=practice ? "Local practice feed" : host || "No regular website selected";
  el("strict").checked=preferences.strict===true; el("soundFx").checked=preferences.soundFx===true;
  el("coverAllMedia").checked=preferences.coverAllMedia===true;
  el("doomsday").checked=preferences.presets?.doomsday!==false;
  el("general").checked=preferences.presets?.general===true;
  if (!wordsDirty) el("terms").value=(preferences.terms || []).join("\n");
  el("titles").replaceChildren();
  for (const title of preferences.titles || []) {
    const button=document.createElement("button");
    button.type="button"; button.className="chip"; button.textContent=title+" ×"; button.setAttribute("aria-label","Remove "+title);
    button.onclick=()=>save({key:"removeTitle",value:title},"Title pack removed.");
    el("titles").append(button);
  }
  total();
}
async function read() {
  const values=await chrome.storage.local.get({...policy.defaults,bounceToday:null});
  counter=values.bounceToday; preferences=values; controls();
}
async function message(type) {
  try { return await chrome.tabs.sendMessage(tabId,{type},{frameId:0}); } catch { return null; }
}
function draw(data) {
  current=data && !data.error ? data : null;
  const active=!!current?.active;
  el("cancel").hidden=!confirming || !active;
  el("single").hidden=!active || current.revealed || confirming || (!current.hasVideo && !current.preview);
  el("single").textContent=current?.preview ? "Cover clip again" : "Preview clip silently · 15s";
  el("toggle").hidden=!active;
  if (!active) {
    el("status").textContent=practice ? "Practice" : host && !el("site").checked ? "Site off" : "Unavailable";
    el("details").textContent=practice ? "Use the controls in the practice feed to try a reveal." :
      !host ? "Choose a regular website to manage its protection." :
      el("site").checked ? "Reload this tab to connect the shield." : "This site opens normally. Enable protection to cover spoilers here.";
    return;
  }
  el("status").textContent=current.revealed ? "Revealed" : "Guard on";
  if (current.revealed) {
    el("details").textContent="Page revealed for "+Math.max(0,Math.ceil((current.deadline-Date.now())/1000))+"s. Switching tabs re-covers it.";
    el("toggle").textContent="Cover again now";
  } else if (confirming) {
    el("details").textContent="All posts and media on this page will be visible. Sound may play.";
    el("toggle").textContent="Yes, reveal for 15 seconds";
  } else {
    const sound=current.coverAllMedia ? (current.muted?"All-media mode. Tab muted.":"All-media mode. Tab mute unconfirmed.") : "Unmatched reels keep their normal playback and sound.";
    el("details").textContent=current.covered+" "+(current.covered===1?"item":"items")+" covered. "+sound;
    el("toggle").textContent="Reveal this page…";
  }
}
async function refresh() {
  const turn=++sequence, reply=host ? await message("bc-status") : null;
  if (turn===sequence) draw(reply);
}
async function save(patch,notice="") {
  el("saved").textContent="";
  try {
    const reply=await chrome.runtime.sendMessage({type:"bc-pref",...patch});
    if (!reply?.ok) throw Error(reply?.error || "Could not save this setting.");
    await read(); await refresh(); el("saved").textContent=notice;
    return true;
  } catch (error) {
    await read(); el("saved").textContent=error.message; return false;
  }
}
el("site").onchange=()=>{confirming=false;save({key:"site",host,value:el("site").checked});};
el("strict").onchange=()=>save({key:"strict",value:el("strict").checked});
el("coverAllMedia").onchange=()=>save({key:"coverAllMedia",value:el("coverAllMedia").checked});
el("soundFx").onchange=async()=>{
  const value=el("soundFx").checked;
  if (await save({key:"soundFx",value}) && value) chrome.runtime.sendMessage({type:"bc-sample-fx"}).catch(()=>{});
};
for (const name of ["doomsday","general"]) el(name).onchange=()=>save({key:"preset",name,value:el(name).checked});
el("builder").onsubmit=async event=>{
  event.preventDefault();
  if (await save({key:"addTitle",value:el("title").value},"Title pack added.")) el("title").value="";
};
el("terms").oninput=()=>{wordsDirty=true;el("saved").textContent="";};
el("save").onclick=async()=>{
  const value=el("terms").value.split(/\r?\n/);
  if (await save({key:"terms",value},"Saved on this device.")) {wordsDirty=false;controls();}
};
el("single").onclick=async()=>{
  const before=current?.preview;
  draw(await message("bc-preview"));
  if (!before && current && !current.preview) el("details").textContent="This clip could not play safely. It stays covered.";
};
el("toggle").onclick=async()=>{
  if (!current?.active) return;
  if (!current.revealed && !confirming) {confirming=true;draw(current);return;}
  const type=current.revealed ? "bc-protect" : "bc-reveal";
  confirming=false; draw(await message(type));
};
el("cancel").onclick=()=>{confirming=false;draw(current);};
el("practice").onclick=()=>chrome.tabs.create({url:chrome.runtime.getURL("practice.html")});
chrome.storage.onChanged.addListener((changes,area)=>{
  if (area!=="local") return;
  if (changes.bounceToday) {counter=changes.bounceToday.newValue;total();}
  if (Object.keys(changes).some(key=>key in policy.defaults)) read().then(refresh).catch(()=>{});
});
(async()=>{
  if (globalThis.BeforeCreditsBouncer) el("mascot").append(BeforeCreditsBouncer.mascot(document,{pose:"wag"}));
  const [tab]=await chrome.tabs.query({active:true,currentWindow:true}); tabId=tab?.id;
  if (tab?.url) {
    const url=new URL(tab.url);
    if (/^https?:$/.test(url.protocol)) host=url.hostname;
    practice=tab.url===chrome.runtime.getURL("practice.html");
  }
  await read(); await refresh();
  setInterval(()=>{total();if (!confirming) refresh();},850);
})();
