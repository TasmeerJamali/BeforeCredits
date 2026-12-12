(() => {
  "use strict";
  const doomsday = ["avengers","avengers doomsday","avengers 5","doomsday","doctor doom","dr doom","victor von doom",
    "ایونجرز","ایوینجرز","ایونجرز ڈومز ڈے","ایوینجرز ڈومز ڈے","ڈومز ڈے","ڈاکٹر ڈوم",
    "एवेंजर्स","अवेंजर्स","एवेंजर्स डूम्सडे","अवेंजर्स डूम्सडे","डूम्सडे","डॉक्टर डूम"];
  const general = ["spoiler alert","spoiler warning","major spoilers","movie spoiler","movie spoilers","ending explained","post credits scene",
    "post credit scene","mid credits scene","end credits scene","leaked ending","leaked footage","dies at the end","the cameo is","in the final scene",
    "the twist ending","ending mein","post credit mein","spoiler ahead","spoilers ahead","season finale spoilers","credits scene","plot leak",
    "اسپائلر الرٹ","اختتام کی وضاحت","स्पॉइलर अलर्ट","अंत में खुलासा"];
  const characters = ["doom","thor","loki","iron man","spider man","spiderman","captain america","magneto","cyclops","wolverine"];
  const character = compile(characters);
  const plot = compile(["dies","died","kills","killed","betrays","betrayed","cameo","sacrifices","resurrected","unmasked"]);
  const sentenceEnd = /[.!?。؟۔।]\s+/u;
  const nonAscii = /[^\x00-\x7f]/;
  const tagEndings = ["spoilers","ending","finale","leaks","spoiler","leak","endingexplained"];
  function fold(value) {
    const raw = String(value ?? "");
    if (!nonAscii.test(raw)) return raw.toLowerCase();
    // Ignore formatting, Arabic elongation and emoji presentation selectors before
    // composing letters. Keep vowel signs and other meaningful combining marks.
    return raw.replace(/[\p{Cf}\u0640\ufe0e\ufe0f]/gu,"").normalize("NFKC").toLowerCase();
  }
  function separateWords(folded) {
    return folded.replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();
  }
  function normalize(value) {
    return separateWords(fold(value));
  }
  function compile(phrases) {
    return new RegExp("(?:^| )(?:"+phrases.join("|")+")(?= |$)","u");
  }
  function words(value, limit) {
    return (Array.isArray(value) ? value : []).slice(0,limit).filter(s=>typeof s==="string").map(s=>normalize(s.slice(0,120))).filter(Boolean);
  }
  function titlePack(title) {
    const plain = normalize(title), joined = plain.replace(/ /g,"");
    if (!plain) return [];
    return [...new Set([plain,joined,...tagEndings.map(suffix=>joined+suffix)])];
  }
  function plotMatch(text,folded) {
    if (!character.test(text) || !plot.test(text)) return false;
    if (!sentenceEnd.test(folded)) return true;
    return folded.split(sentenceEnd).some(part=>{
      const sentence = separateWords(part);
      return character.test(sentence) && plot.test(sentence);
    });
  }
  function createMatcher(terms = [], presets = {}, titles = []) {
    const avengers = presets?.doomsday !== false, movies = presets?.general === true;
    const phrases = new Set(words(terms,100));
    const packs = [...(avengers ? doomsday : []),...words(titles,40)];
    // Every compact variant still contains its title's first word. Use that
    // cheap substring check to skip punctuation cleanup on unrelated captions.
    const sources = [...phrases,...packs,...(avengers ? characters : []),...(movies ? general : [])];
    if (!sources.length) return () => false;
    const first = new Set(sources.map(phrase=>phrase.split(" ",1)[0]));
    const candidate = new RegExp([...first].join("|"),"u");
    if (movies) for (const phrase of general) {
      phrases.add(phrase);
      phrases.add(phrase.replace(/ /g,""));
    }
    for (const title of packs) for (const phrase of titlePack(title)) phrases.add(phrase);
    // All alternatives are Unicode letters, marks, numbers and spaces after normalization.
    const pattern = compile([...phrases]);
    return value => {
      const folded = fold(value);
      if (!candidate.test(folded)) return false;
      const text = separateWords(folded);
      return pattern.test(text) || (avengers && plotMatch(text,folded));
    };
  }
  const api = {createMatcher,titlePack,normalize};
  globalThis.BeforeCreditsMatcher = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
