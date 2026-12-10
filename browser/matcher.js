(() => {
  "use strict";
  const doomsday = ["avengers","avengersdoomsday","avengers 5","avengers5","doomsday","doctor doom","dr doom","doctordoom","victor von doom",
    "ایونجرز","ایوینجرز","ایونجرز ڈومز ڈے","ڈومز ڈے","ڈومزڈے","ڈاکٹر ڈوم","एवेंजर्स","अवेंजर्स","डूम्सडे","डॉक्टर डूम"];
  const general = ["spoiler alert","spoiler warning","major spoilers","movie spoiler","movie spoilers","ending explained","post credits scene",
    "post credit scene","mid credits scene","end credits scene","leaked ending","leaked footage","dies at the end","the cameo is","in the final scene",
    "the twist ending","ending mein","post credit mein","spoiler ahead","spoilers ahead","season finale spoilers","credits scene","plot leak",
    "اسپائلر الرٹ","اختتام کی وضاحت","स्पॉइलर अलर्ट","अंत में खुलासा"];
  const character = /(?:^| )(?:doom|thor|loki|iron man|spider man|spiderman|captain america|magneto|cyclops|wolverine)(?= |$)/u;
  const plot = /(?:^| )(?:dies|died|kills|killed|betrays|betrayed|cameo|sacrifices|resurrected|unmasked)(?= |$)/u;
  function normalize(value) {
    return String(value ?? "").normalize("NFKC").toLowerCase().replace(/\p{Cf}/gu,"")
      .replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();
  }
  function words(value, limit) {
    return (Array.isArray(value) ? value : []).slice(0,limit).filter(s=>typeof s==="string").map(s=>normalize(s.slice(0,120))).filter(Boolean);
  }
  function titlePack(title) {
    const plain = normalize(title), joined = plain.replace(/ /g,"");
    if (!plain) return [];
    return [...new Set([plain,joined,joined+"spoilers",joined+"ending",joined+"finale",joined+"leaks"])];
  }
  function createMatcher(terms = [], presets = {}, titles = []) {
    const avengers = presets?.doomsday !== false, movies = presets?.general === true;
    const phrases = new Set([...(avengers ? doomsday : []), ...(movies ? general : []), ...words(terms,100), ...words(titles,40).flatMap(titlePack)]);
    // All alternatives are Unicode letters, marks, numbers and spaces after normalization.
    const pattern = phrases.size ? new RegExp("(?:^| )(?:"+[...phrases].join("|")+")(?= |$)","u") : null;
    return value => {
      const text = normalize(value);
      return Boolean(pattern?.test(text) || (avengers && character.test(text) && plot.test(text)));
    };
  }
  const api = {createMatcher,titlePack,normalize};
  globalThis.BeforeCreditsMatcher = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
