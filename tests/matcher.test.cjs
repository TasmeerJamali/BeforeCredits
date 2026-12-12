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
test("title and preset hashtags accept specific endings, not arbitrary substrings",()=>{
  const movie=createMatcher();
  for (const text of ["#AvengersDoomsdaySpoilers","#DoomsdayLeak","#DrDoom","#DoctorDoomEnding"]) assert.ok(movie(text),text);
  for (const text of ["#NotAvengersDoomsdaySpoilers","#DoomsdayLeakproof","DrDoomscroll","EndingExplained"]) assert.ok(!movie(text),text);
  const general=createMatcher([],{doomsday:false,general:true});
  for (const text of ["#EndingExplained","#PostCreditsScene","#SpoilerAlert","#SpoilersAhead"]) assert.ok(general(text),text);
  for (const text of ["#SpoilerAlertness","A spoiler-free review","#AvengersDoomsdaySpoilers"]) assert.ok(!general(text),text);
  const match=createMatcher(["north road"],off,["Star Harbor"]);
  for (const tag of ["starharborspoiler","starharborleak","starharborendingexplained"]) {
    assert.ok(titlePack("Star Harbor").includes(tag),tag);
    assert.ok(match("#"+tag),tag);
    assert.ok(!match("#"+tag+"free"),tag);
  }
  assert.ok(!match("#NorthRoadSpoiler"),"extra words do not generate title packs");
});
test("emoji, stylized lettering and compact Urdu and Hindi tags respect script boundaries",()=>{
  const movie=createMatcher();
  for (const text of ["❤️Doomsday","Doomsday\ufe0f","ایـونجرز","#ڈاکٹرڈوم","#ایونجرزڈومزڈے","#डॉक्टरडूम","#एवेंजर्सडूम्सडे"]) assert.ok(movie(text),text);
  const general=createMatcher([],{doomsday:false,general:true});
  for (const text of ["#اسپائلرالرٹ","#स्पॉइलरअलर्ट"]) assert.ok(general(text),text);
  const local=createMatcher(["کل","कम"],off,["نیلا آسمان","नीला आकाश","Café Club"]);
  for (const text of ["#نیلاآسمان","#नीलाआकाश","#Cafe\u200b\u0301ClubSpoilers"]) assert.ok(local(text),text);
  for (const text of ["کلک","कमी","بنیلاآسمان","#नीलाआकाशी","#CafeClub","Doomsday"]) assert.ok(!local(text),text);
});
test("character and plot clues must describe the same sentence",()=>{
  const match=createMatcher();
  for (const text of ["Thor comic. My phone died.","A cameo? Loki cosplay.","My battery died! I draw Thor.","Loki poster۔ The phone died.","Loki poster। The phone died."]) assert.ok(!match(text),text);
  for (const text of ["News! Thor dies in a fan sketch.","The cameo goes to Loki!","A scene where Spider-Man\ndies."]) assert.ok(match(text),text);
});
