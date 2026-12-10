(async () => {
  "use strict";
  const el = id => document.getElementById(id);
  const packaged = location.protocol === "chrome-extension:" && typeof chrome?.runtime?.sendMessage === "function";
  let enabledFX = false, catches = 0, sequence = 0, pageTimer, confirming = false;
  const notify = text => { el("feedback").textContent = text; };
  const fx = kind => { if (enabledFX) BeforeCreditsFX.play(kind).catch(() => {}); };
  const preferences = packaged ? await chrome.storage.local.get({presets:{doomsday:true,general:false},titles:[],terms:[],soundFx:false,coverAllMedia:false}) : {};
  const guard = BeforeCreditsGuard.start({
    ...preferences,
    onBounce(n) {
      catches += n; el("bounced").textContent = String(catches);
      if (packaged) chrome.runtime.sendMessage({type:"bc-bounce", count:n}).catch(()=>{});
      else fx("bounce");
    },
    onSlam() {
      if (packaged) chrome.runtime.sendMessage({type:"bc-slam"}).catch(()=>{});
      else fx("shutter");
    }
  });
  function setSound(value) {
    enabledFX = Boolean(value); el("sound").setAttribute("aria-pressed",String(enabledFX));
    el("sound").textContent = enabledFX ? "Sound FX on" : "Sound FX off";
  }
  if (packaged) {
    setSound(preferences.soundFx);
    chrome.storage.onChanged.addListener((change,area)=>{
      if(area!=="local")return;
      if(change.soundFx)setSound(change.soundFx.newValue);
      for(const key of ["terms","presets","titles","coverAllMedia"])if(change[key])preferences[key]=change[key].newValue;
      if(change.terms||change.presets||change.titles||change.coverAllMedia)guard.setFilter(preferences);
    });
  }
  el("sound").onclick = async () => {
    setSound(!enabledFX);
    if (packaged) await chrome.storage.local.set({soundFx:enabledFX});
    if (enabledFX) {
      if (packaged) chrome.runtime.sendMessage({type:"bc-slam"}).catch(()=>{});
      else fx("bounce");
    }
  };
  function protectPage() {
    clearTimeout(pageTimer);
    if (guard.state().revealed) guard.setRevealed(false);
    confirming=false; el("cancel").hidden=true;
    el("reveal").textContent="Reveal page…"; el("guard-status").lastChild.textContent=" Guard on";
  }
  function showView(view) {
    protectPage(); guard.stopPreview();
    const names = {all:["Social feed","For you"],reel:["Short video","Reel"],chat:["Messages","Group chat"]};
    [el("feed-label").textContent,el("feed-heading").textContent]=names[view];
    for (const section of document.querySelectorAll("[data-scene]")) section.hidden = view!=="all" && section.dataset.scene!==view;
    for (const button of document.querySelectorAll("[data-view]")) {
      const selected=button.dataset.view===view;
      button.setAttribute("aria-pressed",String(selected)); button.classList.toggle("selected",selected);
    }
    notify(""); guard.refresh();
  }
  el("views").addEventListener("click", e => { const button=e.target.closest("[data-view]"); if(button) showView(button.dataset.view); });
  el("replay").onclick = () => {
    protectPage(); guard.stopPreview(); guard.replay();
    notify("Shutter replayed.");
  };
  el("inject").onclick = () => {
    showView("chat"); sequence++;
    const message=document.createElement("div");
    message.className="message-in msg caught-msg"; message.setAttribute("data-message-id","mock-"+sequence);
    const sender=document.createElement("b"), body=document.createElement("p"), time=document.createElement("time");
    sender.textContent=sequence%2 ? "Jules" : "Sol"; time.textContent="Now";
    body.textContent=sequence%2 ? "Doomsday trailer from the cinema club. This is a harmless demo message." : "Avengers: Doomsday discussion incoming. This example contains no plot details.";
    message.append(sender,body,time); el("incoming").prepend(message);
    while(el("incoming").childElementCount>3) el("incoming").lastElementChild.remove();
    notify("Incoming message delivered.");
  };
  el("reveal").onclick=()=>{
    if (guard.state().revealed) {protectPage(); return;}
    if (!confirming) {confirming=true; el("cancel").hidden=false; el("reveal").textContent="Show practice content";return;}
    confirming=false;el("cancel").hidden=true;guard.setRevealed(true);
    el("reveal").textContent="Cover again now";el("guard-status").lastChild.textContent=" Page revealed";
    pageTimer=setTimeout(protectPage,15000);
  };
  el("cancel").onclick=protectPage;
  document.addEventListener("visibilitychange",()=>{if(document.hidden)protectPage();});
})();
