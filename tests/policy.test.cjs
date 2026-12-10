const {test}=require("node:test");
const assert=require("node:assert/strict");
const {defaults,hosts,isProtected,scriptPolicy,tabMuteChange,localDay,normalizeHost}=require("../browser/policy");
test("topic-only starts with Doomsday and leaves normal playback alone",()=>{
  assert.deepEqual(defaults.presets,{doomsday:true,general:false});
  assert.equal(defaults.coverAllMedia,false);
  const silent={muted:false};
  assert.equal(tabMuteChange("instagram.com",defaults,true,silent,"ours"),null);
  assert.equal(tabMuteChange("work.test",{...defaults,strict:true},true,silent,"ours"),null);
});
test("only all-media on a protected site acquires a tab mute; release preserves other owners",()=>{
  const prefs={...defaults,coverAllMedia:true};
  const ours={muted:true,reason:"extension",extensionId:"ours"};
  for(const [host,expected] of [["instagram.com",true],["work.test",null]]) {
    assert.equal(tabMuteChange(host,prefs,true,{muted:false},"ours"),expected);
  }
  for(const other of [{muted:true,reason:"user"},{muted:true,reason:"extension",extensionId:"another"}]) {
    assert.equal(tabMuteChange("instagram.com",prefs,true,other,"ours"),null);
    assert.equal(tabMuteChange("instagram.com",defaults,false,other,"ours"),null);
  }
  assert.equal(tabMuteChange("instagram.com",defaults,true,ours,"ours"),false);
  assert.equal(tabMuteChange("instagram.com",prefs,false,ours,"ours"),false);
  assert.equal(tabMuteChange("work.test",prefs,true,ours,"ours"),false);
});
test("social sites and their subdomains only",()=>{
  for(const host of hosts) for(const value of [host,"deep.m."+host]) assert.ok(isProtected(value),value);
  for(const host of ["netflix.com","zoom.us","example.com","twitter.com.evil.test","notyoutube.com","whatsapp.com",""]) assert.equal(isProtected(host),false,host);
  assert.ok(isProtected("M.X.COM.")); assert.equal(normalizeHost("x.com/path"),"");
});
test("one-click overrides are exact host choices that take precedence over strict",()=>{
  const p={...defaults,strict:true,sites:{"x.com":false,"other.test":true,"mail.work.test":false}};
  assert.equal(isProtected("x.com",p),false); assert.equal(isProtected("m.x.com",p),true);
  assert.equal(isProtected("work.test",p),true); assert.equal(isProtected("mail.work.test",p),false);
  p.strict=false; assert.equal(isProtected("other.test",p),true); assert.equal(isProtected("sub.other.test",p),false);
});
test("document-start injection patterns track per-site and strict decisions",()=>{
  const custom=scriptPolicy({...defaults,sites:{"localhost":true,"x.com":false}});
  assert.ok(custom.matches.includes("*://localhost/*")); assert.ok(custom.matches.includes("*://*.x.com/*"));
  assert.deepEqual(custom.excludeMatches,["*://x.com/*"]);
  const strict=scriptPolicy({...defaults,strict:true,sites:{"work.test":false}});
  assert.ok(strict.matches.includes("https://*/*")); assert.deepEqual(strict.excludeMatches,["*://work.test/*"]);
});
test("counter uses local calendar dates",()=>assert.equal(localDay(new Date(2027,0,2,0,1)),"2027-01-02"));
test("first-install CSS covers precisely the default allowlist while saved registrations initialize",()=>{
  const manifest=require("../browser/manifest.json");
  const bootstrap=manifest.content_scripts.find(rule=>rule.css?.includes("social-first.css"));
  assert.deepEqual([...bootstrap.matches].sort(),scriptPolicy(defaults).matches.sort());
});
