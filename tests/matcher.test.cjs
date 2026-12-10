const test=require("node:test"), assert=require("node:assert/strict");
const {createMatcher,titlePack}=require("../browser/matcher");
const off={doomsday:false,general:false};
test("default Doomsday spellings, scripts, normalization and obfuscation",()=>{
  const match=createMatcher();
  for (const text of ["#AvengersDoomsday","DＯＯＭＳＤＡＹ","Doctor-Doom","Doom\u200bsday","ایونجرز","ڈومز ڈے","एवेंजर्स","डॉक्टर डूम"]) assert.equal(match(text),true,text);
  assert.equal(match("Fictional example: Thor betrays the cardboard mascot"),true);
  assert.equal(match("Thor comic on the shelf"),false);
  assert.equal(match("Ending explained"),false,"a generic spoiler cue requires the general preset");
  assert.equal(createMatcher([],{doomsday:true,general:true})("Ending explained"),true,"an existing enabled general pack is respected");
});
test("each preset can be toggled without suppressing custom filters",()=>{
  const onlyGeneral=createMatcher(["violet bicycle"],{doomsday:false,general:true});
  assert.ok(onlyGeneral("Ending explained")); assert.ok(!onlyGeneral("Avengers")); assert.ok(onlyGeneral("violet bicycle"));
  const onlyAvengers=createMatcher([],{doomsday:true,general:false});
  assert.ok(onlyAvengers("Doctor Doom"));assert.ok(!onlyAvengers("the cameo is a duck"));
  const none=createMatcher([],off); assert.ok(!none("Doctor Doom: ending explained")); assert.ok(!none(null));
});
test("custom titles generate a literal title, compact hashtag and ending, leak and spoiler tags",()=>{
  const match=createMatcher([],off,["Star Harbor","Cup Final"]);
  for(const text of ["Star Harbor","STAR-HARBOR","#StarHarbor","#StarHarborSpoilers","#CupFinalEnding","#CupFinalLeaks"]) assert.ok(match(text),text);
  assert.ok(!match("Starlight Harbor")); assert.ok(!match("superstarharbor"));
  assert.ok(!match("spoilers have arrived")); assert.ok(titlePack("Star Harbor").includes("starharborfinale"));
});
test("extra words keep Unicode word boundaries and input is treated literally",()=>{
  const match=createMatcher(["cap",".*","blue (moon)","secret   tag",null],off);
  for(const text of ["Bring popcorn","capacity","escape","a doctor's appointment","ordinary afternoon"]) assert.ok(!match(text),text);
  for(const text of ["Secret-tag","blue moon","CAP!"]) assert.ok(match(text),text);
});
