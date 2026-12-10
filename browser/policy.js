(() => {
  "use strict";
  const hosts = ["x.com","twitter.com","instagram.com","web.whatsapp.com","youtube.com","reddit.com","tiktok.com","facebook.com","threads.net","threads.com"];
  const defaults = {strict:false, coverAllMedia:false, sites:{}, presets:{doomsday:true,general:false}, titles:[], terms:[], soundFx:false};
  function normalizeHost(value) {
    if (typeof value !== "string") return "";
    const host = value.toLowerCase().replace(/\.$/,"");
    return /^(?:[a-z0-9-]+(?:\.[a-z0-9-]+)*|\[[a-f0-9:]+\])$/.test(host) ? host : "";
  }
  function isProtected(value, prefs = defaults) {
    const host = normalizeHost(value);
    if (!host) return false;
    if (prefs.sites && Object.hasOwn(prefs.sites, host) && typeof prefs.sites[host] === "boolean") return prefs.sites[host];
    return prefs.strict === true || hosts.some(base => base === host || host.endsWith("."+base));
  }
  function scriptPolicy(prefs) {
    const matches = new Set(prefs.strict === true ? ["http://*/*","https://*/*"] : hosts.map(host=>"*://*."+host+"/*"));
    const excludeMatches = [];
    for (const [raw, enabled] of Object.entries(prefs.sites || {})) {
      const host = normalizeHost(raw);
      if (!host) continue;
      if (enabled === true) matches.add("*://"+host+"/*");
      if (enabled === false) excludeMatches.push("*://"+host+"/*");
    }
    return {matches:[...matches], excludeMatches};
  }
  function tabMuteChange(host, prefs, guarding, mutedInfo, extensionId) {
    const tabWideMute = guarding && prefs.coverAllMedia === true && isProtected(host,prefs);
    if (tabWideMute && !mutedInfo?.muted) return true;
    if (!tabWideMute && mutedInfo?.muted && mutedInfo.extensionId === extensionId && mutedInfo.reason === "extension") return false;
    return null;
  }
  function localDay(date = new Date()) {
    return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
  }
  const api = {hosts,defaults,isProtected,normalizeHost,scriptPolicy,tabMuteChange,localDay};
  globalThis.BeforeCreditsPolicy = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
