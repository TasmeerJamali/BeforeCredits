(() => {
  "use strict";
  const policy=BeforeCreditsPolicy, host=location.hostname;
  let shield, deadline=0, timer, muted=false, generation=0, coverAllMedia=false;
  let audio=Promise.resolve();
  const send=message=>chrome.runtime.sendMessage(message).catch(()=>null);
  function setSound(value) {
    const turn=++generation;
    audio=send({type:"bc-sound",guard:value}).then(result=>{if (turn===generation) muted=Boolean(result?.muted);});
    return audio;
  }
  function rearm() {
    if (!shield) return;
    clearTimeout(timer); deadline=0;
    shield.setRevealed(false);
    return setSound(coverAllMedia);
  }
  function reveal() {
    if (!shield) return;
    clearTimeout(timer); deadline=Date.now()+15000;
    shield.setRevealed(true);
    timer=setTimeout(rearm,15000);
    return setSound(false);
  }
  function apply(next) {
    const allowed=policy.isProtected(host,next);
    globalThis.__beforeCreditsPolicyResolved=true;
    if (policy.isProtected(host)) {
      const pass = () => document.documentElement.toggleAttribute("data-bc-pass", !allowed);
      if (document.documentElement) pass();
      else {
        const observer = new MutationObserver(() => {
          if (document.documentElement) { observer.disconnect(); pass(); }
        });
        observer.observe(document,{childList:true});
      }
    }
    if (!allowed) {
      clearTimeout(timer); deadline=0;
      if (shield) { shield.destroy(); shield=null; setSound(false); }
      document.documentElement?.removeAttribute("data-bc-pending");
      return;
    }
    const changed=coverAllMedia !== (next.coverAllMedia===true);
    coverAllMedia=next.coverAllMedia===true;
    const filter={terms:next.terms,presets:next.presets,titles:next.titles,coverAllMedia};
    if (shield) {
      shield.setFilter(filter);
      if (changed) setSound(coverAllMedia && !shield.state().revealed);
      return;
    }
    setSound(coverAllMedia);
    shield=BeforeCreditsGuard.start({...filter,
      onBounce:count=>{if (count>0) send({type:"bc-bounce",count});},
      onSlam:()=>{send({type:"bc-slam"});}
    });
  }
  let refreshQueue=Promise.resolve();
  function refresh() {
    refreshQueue=refreshQueue.catch(()=>{}).then(async()=>{
      const prefs=await chrome.storage.local.get(policy.defaults);
      apply(prefs);
    });
    return refreshQueue;
  }
  refresh().catch(()=>{});
  chrome.storage.onChanged.addListener((changes,area)=>{
    if (area==="local" && ["terms","titles","presets","sites","strict","coverAllMedia"].some(k=>k in changes)) refresh().catch(()=>{});
  });
  function ended() { if (deadline) rearm(); }
  addEventListener("pagehide",ended);
  addEventListener("pageshow",event=>{if (event.persisted) { ended(); refresh().catch(()=>{}); }});
  addEventListener("hashchange",ended); addEventListener("popstate",ended);
  window.navigation?.addEventListener("navigate",ended);
  document.addEventListener("visibilitychange",()=>{if(document.hidden) ended();});
  chrome.runtime.onMessage.addListener((message,sender,respond)=>{
    if (sender.id!==chrome.runtime.id || !["bc-keep-quiet","bc-status","bc-preview","bc-reveal","bc-protect"].includes(message?.type)) return;
    (async()=>{
      await refreshQueue;
      if (!shield) return {active:false,host};
      if (message.type==="bc-keep-quiet" && coverAllMedia && !shield.state().revealed) await setSound(true);
      if (message.type==="bc-reveal") await reveal();
      if (message.type==="bc-protect") await rearm();
      if (message.type==="bc-preview") {
        if (shield.state().preview) shield.stopPreview();
        else if (!shield.state().revealed) await shield.previewVideo();
      }
      if (deadline && deadline<=Date.now()) await rearm();
      await audio;
      return {active:true,host,...shield.state(),muted,coverAllMedia,deadline,hasVideo:shield.hasVisibleVideo()};
    })().then(respond,()=>respond({error:true}));
    return true;
  });
})();
