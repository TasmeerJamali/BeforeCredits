// ==UserScript==
// @name         BeforeCredits
// @namespace    beforecredits.local
// @version      1.2.1
// @license      MIT
// @description  Cover posts and clips about your selected topics while ordinary media plays normally.
// @match        http://*/*
// @match        https://*/*
// @run-at       document-start
// @inject-into  content
// @grant        GM.getValue
// @grant        GM.setValue
// @noframes
// ==/UserScript==

(() => {
  "use strict";
  if (window.top !== window) return;
  const css = /* @bundle GUARD_CSS */;
  const controlCSS = /* @bundle CONTROL_CSS */;
  const modules = Object.create(null);
  ((globalThis) => {
    /* @bundle POLICY_JS */
    /* @bundle MATCHER_JS */
    /* @bundle BOUNCER_JS */
    /* @bundle GUARD_JS */
    /* @bundle FX_JS */
  })(modules);
  const policy = modules.BeforeCreditsPolicy;
  const hostname = policy.normalizeHost(location.hostname);
  const manager = typeof GM !== "undefined" ? GM : null;
  const memory = new Map();
  let savedLocally = true;
  const read = async (key,defaultValue) => {
    if (typeof manager?.getValue === "function") {
      try { return await manager.getValue(key,defaultValue); } catch { savedLocally=false; }
    }
    return memory.has(key) ? memory.get(key) : defaultValue;
  };
  const write = async (key,value) => {
    memory.set(key,value);
    if (typeof manager?.setValue === "function") {
      try { await manager.setValue(key,value); savedLocally=true; return true; } catch {}
    }
    savedLocally=false;
    return false;
  };
  function onRoot(run) {
    if(document.documentElement) {run(document.documentElement);return;}
    const observer = new MutationObserver(()=>{if(document.documentElement){observer.disconnect();run(document.documentElement);}});
    observer.observe(document,{childList:true});
  }
  function style(target,text) {
    try {
      const s=new CSSStyleSheet();s.replaceSync(text);
      target.adoptedStyleSheets=[...target.adoptedStyleSheets,s];
    } catch {
      const el=document.createElement("style");el.dataset.bcUi="";el.textContent=text;
      if(target===document) onRoot(root=>root.append(el));else target.append(el);
    }
  }
  style(document,css);
  if(policy.isProtected(hostname)) onRoot(root=>root.setAttribute("data-bc-pending",""));
  onRoot(async root=>{
    const key="site:"+hostname;
    let [site,strict,presets,titles,soundFx,coverAllMedia]=await Promise.all([
      read(key,null),read("strict",false),read("presets",policy.defaults.presets),read("titles",[]),read("soundFx",false),read("coverAllMedia",policy.defaults.coverAllMedia)
    ]);
    strict = strict===true;
    soundFx = soundFx===true;
    coverAllMedia = coverAllMedia===true;
    presets = {doomsday:presets?.doomsday!==false,general:presets?.general===true};
    const cleanTitles = input => [...new Set((Array.isArray(input)?input:[])
      .filter(x=>typeof x==="string").map(x=>x.trim().slice(0,120)).filter(Boolean))].slice(0,40);
    titles = cleanTitles(titles);
    let shield=null, pageTimer, revealedURL="", frame=0, mounting=true, saving=false;
    const make=(tag,text)=>{const x=document.createElement(tag);if(text)x.textContent=text; if(tag==="button")x.type="button";return x;};
    const host=make("div");host.setAttribute("data-bc-ui","mobile-control");
    const shadow=host.attachShadow({mode:"open"});style(shadow,controlCSS);
    const panel=make("section");panel.hidden=true;panel.id="bc-panel";panel.setAttribute("role","dialog");panel.setAttribute("aria-label","BeforeCredits controls");
    const heading=make("h2","BeforeCredits");const domain=make("small",hostname);
    const opts=make("div");opts.className="options";
    const button=(label,handler,container=opts)=>{
      const el=make("button",label);container.append(el);
      el.addEventListener("click",async e=>{
        if(!e.isTrusted || saving) return;
        saving=true;
        try { await handler(); if(!savedLocally) message.textContent="This page is using temporary settings. Your script manager could not save changes locally."; }
        catch { message.textContent="This action could not be completed. Reload the page and check the shield."; }
        finally { saving=false; }
      });
      return el;
    };
    const active=()=>policy.isProtected(hostname,{strict,sites:typeof site==="boolean"?{[hostname]:site}:{}});
    const siteButton=button("Protect this site",async()=>{site=!active();await write(key,site);apply();});
    const strictButton=button("Protect all sites",async()=>{strict=!strict;await write("strict",strict);apply();});
    const mediaButton=button("Cover all media",async()=>{coverAllMedia=!coverAllMedia;await write("coverAllMedia",coverAllMedia);apply();});
    const mediaNote=make("p");mediaNote.id="bc-media-scope";mediaButton.setAttribute("aria-describedby",mediaNote.id);
    const movieButton=button("Avengers: Doomsday",async()=>{presets={...presets,doomsday:!presets.doomsday};await write("presets",presets);apply();});
    const generalButton=button("General movie / TV spoilers",async()=>{presets={...presets,general:!presets.general};await write("presets",presets);apply();});
    const fxButton=button("Sound FX",async()=>{soundFx=!soundFx;if(soundFx)void modules.BeforeCreditsFX.play("bounce");paint();await write("soundFx",soundFx);});
    const titleBox=make("div");titleBox.className="titles";
    const titleLabel=make("label","Your titles (one per line)");titleLabel.htmlFor="bc-titles";
    const entry=make("textarea");entry.id="bc-titles";entry.rows=2;entry.maxLength=6000;entry.value=titles.join("\n");titleBox.append(titleLabel,entry);
    button("Save titles",async()=>{titles=cleanTitles(entry.value.split(/\r?\n/));entry.value=titles.join("\n");await write("titles",titles);apply();message.textContent="Titles saved on this device.";},titleBox);
    const caution=make("p","Reveal page can show spoilers and play sound for 15 seconds.");
    const message=make("p");message.setAttribute("role","status");
    const actions=make("div");actions.className="actions";
    const cancel=button("Keep shield on",()=>close(true),actions);cancel.className="safe";
    const clip=button("Preview nearest covered clip",async()=>{if(shield?.state().preview)shield.stopPreview();else await shield?.previewVideo();close(true);},actions);
    const reveal=button("Reveal page",()=>{if(!shield||shield.state().revealed)return;shield.setRevealed(true);revealedURL=location.href;pageTimer=setTimeout(rearm,15000);frame=requestAnimationFrame(checkURL);close(true);},actions);
    const bar=make("div");bar.className="bar";const toggle=make("button","BeforeCredits");toggle.className="tab";toggle.setAttribute("aria-controls",panel.id);bar.append(toggle);
    panel.append(heading,domain,opts,mediaNote,titleBox,caution,message,actions);shadow.append(panel,bar);root.append(host);
    function paint(){
      if(mounting)return;
      const isOn=active(),opened=shield?.state().revealed;
      for(const [btn,on] of [[siteButton,isOn],[strictButton,strict],[mediaButton,coverAllMedia],[movieButton,presets.doomsday],[generalButton,presets.general],[fxButton,soundFx]]){
        btn.setAttribute("aria-pressed",String(Boolean(on)));
      }
      toggle.textContent=opened?"Re-arm shield":isOn?"Shield on":"Shield off";
      toggle.setAttribute("aria-label","BeforeCredits: "+toggle.textContent.toLowerCase()+". Open controls");
      toggle.setAttribute("aria-expanded",String(!panel.hidden));toggle.classList.toggle("open",Boolean(opened));
      cancel.textContent=isOn?"Keep shield on":"Close";reveal.hidden=!isOn;
      mediaNote.textContent=coverAllMedia?"Protected sites cover all visual media and quiet HTML audio.":"Protected sites cover matching topics. Ordinary clips keep their sound.";
      caution.hidden=!isOn;
      clip.hidden=!shield || (!shield.state().preview&&!shield.hasVisibleVideo());
      clip.textContent=shield?.state().preview?"Cover clip now":"Preview nearest covered clip";
    }
    function apply(){
      if(!active()){
        if(shield){shield.destroy();shield=null;}
        clearTimeout(pageTimer);cancelAnimationFrame(frame);
        root.removeAttribute("data-bc-pending");
      }else if(shield){shield.setFilter({presets,titles,terms:[],coverAllMedia});}
      else{
        shield=modules.BeforeCreditsGuard.start({presets,titles,terms:[],coverAllMedia,
          onBounce(){if(soundFx)modules.BeforeCreditsFX.play("bounce");},
          onSlam(){if(soundFx)modules.BeforeCreditsFX.play("shutter");}});
      }
      paint();
    }
    function close(focus){panel.hidden=true;paint();if(focus)toggle.focus();}
    function rearm(){clearTimeout(pageTimer);cancelAnimationFrame(frame);if(shield?.state().revealed)shield.setRevealed(false);shield?.stopPreview();close(false);}
    function checkURL(){if(!shield?.state().revealed)return;if(location.href!==revealedURL)rearm();else frame=requestAnimationFrame(checkURL);}
    toggle.addEventListener("click",e=>{
      if(!e.isTrusted)return;
      if(shield?.state().revealed){rearm();return;}
      if(!panel.hidden){close(true);return;}
      panel.hidden=false;paint();cancel.focus();
    });
    shadow.addEventListener("keydown",e=>{if(e.key==="Escape"&&!panel.hidden)close(true);});
    for(const event of ["pagehide","hashchange","popstate"])window.addEventListener(event,rearm,true);
    window.navigation?.addEventListener("navigate",rearm);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)rearm();});
    window.addEventListener("pageshow",e=>{if(e.persisted)rearm();},true);
    new MutationObserver(()=>{if(!host.isConnected)document.documentElement?.append(host);}).observe(root,{childList:true});
    mounting=false;apply();
  });
})();
