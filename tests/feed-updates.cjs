// Measure real mutation delivery, including matching and media state changes.
// No wall-clock gate: an unrelated card write is a deterministic regression.
const assert = require("node:assert/strict");
const path = require("node:path");
const { chromium } = require(process.env.BC_PLAYWRIGHT || "playwright-core");
const extension = path.resolve(process.env.BC_EXTENSION_DIR || path.join(__dirname, "../browser"));

async function measure(page, folder) {
    await page.goto("about:blank");
    await page.setContent("<main><section role='feed'></section></main>");
    for (const file of ["matcher.js", "guard.js"]) await page.addScriptTag({path:path.join(folder,file)});
    return page.evaluate(async () => {
      const feed = document.querySelector("section");
      for (let i = 0; i < 500; i++) {
        const card = document.createElement("article");
        card.innerHTML = "<span>" + (i%2 ? "Botanical garden" : "Avengers Doomsday") + "</span>";
        if (i%10 === 0) card.append(document.createElement("video"));
        feed.append(card);
      }
      const active = feed.firstElementChild;
      const clip = active.querySelector("video");
      const caption = active.querySelector("span");
      const guard = BeforeCreditsGuard.start();
      let writes = 0;
      function recordWrites(records) {
        writes += records.filter(record => !active.contains(record.target)).length;
      }
      const changes = new MutationObserver(recordWrites);
      changes.observe(feed, {subtree:true, attributes:true, attributeFilter:["data-bc-media","data-bc-block","inert"]});
      const samples = [];
      for (let i = 0; i < 120; i++) {
        const hide = i%2 === 1;
        const start = performance.now();
        caption.textContent = hide ? "Doctor Doom" : "Garden walk";
        await Promise.resolve();
        if (i >= 20) samples.push(performance.now()-start);
        if (active.inert !== hide || clip.muted !== hide || guard.state().covered !== (hide ? 250 : 249)) {
          throw Error("Caption change did not update its card and player before paint");
        }
        recordWrites(changes.takeRecords());
      }
      changes.disconnect();
      samples.sort((a,b) => a-b);
      clip.remove();
      await Promise.resolve();
      if (clip.muted || guard.state().covered !== 250) throw Error("Detached clip or text fallback leaked state");
      feed.children[1].append(clip);
      await Promise.resolve();
      if (clip.muted || clip.hasAttribute("data-bc-media")) throw Error("Recycled player remained locked");
      guard.destroy();
      return {elapsedMs:samples.reduce((sum,n)=>sum+n,0), medianMs:samples[49], p95Ms:samples[94], writes};
    });
}

async function main() {
  const browser = await chromium.launch({headless:true, executablePath:process.env.BC_CHROMIUM || undefined});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    if (process.env.BC_BASELINE_DIR) {
      const baseline = path.resolve(process.env.BC_BASELINE_DIR);
      const timings = {baseline:[],candidate:[]};
      for (let run=0;run<5;run++) {
        for (const folder of run%2 ? [extension,baseline] : [baseline,extension]) {
          const sample=await measure(page,folder);
          const group=folder===extension ? "candidate" : "baseline";
          timings[group].push(sample.elapsedMs);
        }
      }
      const median = values => [...values].sort((a,b)=>a-b)[2];
      console.log("Alternating runs (ms)",timings);
      console.log("Median speedup",median(timings.baseline)/median(timings.candidate));
    }
    const result = await measure(page,extension);
    console.log("100 caption changes across 500 cards with 50 players", result);
    assert.equal(result.writes,0,"Caption changes must leave unrelated media attributes alone");
    await page.addScriptTag({path:path.join(extension,"bouncer.js")});
    await page.evaluate(()=>{
      document.body.innerHTML = "<main>" + '<article style="height:90px">Avengers</article>'.repeat(100) + "</main>";
      window.testGuard = BeforeCreditsGuard.start();
    });
    for (const y of [0,950,1850,2850,3750,4850,6600,7900,0]) {
      await page.evaluate(top=>window.scrollTo(0,top),y);
      await page.waitForFunction(()=>{
        const cards=document.querySelectorAll("[data-bc-card]:not([hidden])");
        return [...cards].some(el=>{
          const box=el.getBoundingClientRect();
          return box.top>=0 && box.bottom<=innerHeight;
        });
      });
    }
    const counts=await page.evaluate(()=>({
      marked:document.querySelectorAll("[data-bc-block]").length,
      hidden:document.querySelectorAll("[data-bc-card][hidden]").length,
      attached:document.querySelectorAll("[data-bc-card]").length
    }));
    assert.equal(counts.marked,100);
    assert.ok(counts.attached < 30 && counts.hidden <= 12,"offscreen artwork should stay bounded");
    console.log("PASS long scroll and return",counts);
    assert.deepEqual(errors,[]);
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
