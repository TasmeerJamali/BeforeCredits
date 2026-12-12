// ==UserScript==
// @name         BeforeCredits
// @namespace    beforecredits.local
// @version      1.3.0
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
  const unread = new Set(), unsaved = new Set(), writes = new Map();
  async function read(key, fallback) {
    if (typeof manager?.getValue === "function") {
      try { return await manager.getValue(key, fallback); } catch {}
    }
    unread.add(key);
    return fallback;
  }
  function onRoot(run) {
    if (document.documentElement) { run(document.documentElement); return; }
    const observer = new MutationObserver(() => {
      if (document.documentElement) { observer.disconnect(); run(document.documentElement); }
    });
    observer.observe(document, {childList:true});
  }
  function style(target, text) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(text);
      target.adoptedStyleSheets = [...target.adoptedStyleSheets, sheet];
    } catch {
      const element = document.createElement("style");
      element.dataset.bcUi = "";
      element.textContent = text;
      if (target === document) onRoot(root => root.append(element));
      else target.append(element);
    }
  }
  style(document, css);
  if (policy.isProtected(hostname)) onRoot(root => root.setAttribute("data-bc-pending", ""));
  onRoot(async root => {
    const key = "site:" + hostname;
    let [site, strict, presets, titles, soundFx, coverAllMedia] = await Promise.all([
      read(key, null), read("strict", false), read("presets", policy.defaults.presets),
      read("titles", []), read("soundFx", false), read("coverAllMedia", policy.defaults.coverAllMedia)
    ]);
    strict = strict === true;
    soundFx = soundFx === true;
    coverAllMedia = coverAllMedia === true;
    presets = {doomsday:presets?.doomsday !== false, general:presets?.general === true};
    const matcher = modules.BeforeCreditsMatcher;
    const uniqueTitles = lines => {
      const seen = new Set();
      return lines.map(line => line.trim()).filter(line => {
        const id = matcher.normalize(line);
        if (seen.has(id) || !line) return false;
        seen.add(id);
        return true;
      });
    };
    titles = uniqueTitles((Array.isArray(titles) ? titles : [])
      .filter(t => typeof t === "string").map(t => t.slice(0, 120))).slice(0, 40);
    let shield = null, pageTimer, deadline, revealedURL = "", frame = 0, matches;
    const active = () => policy.isProtected(hostname, {strict,sites:{[hostname]:site}});

    function make(tag, text, className) {
      const el = document.createElement(tag);
      if (text) el.textContent = text;
      if (className) el.className = className;
      return el;
    }
    function button(label, handler, className) {
      const el = make("button", label, className);
      el.type = "button";
      el.addEventListener("click", event => {
        if (!event.isTrusted) return;
        event.stopPropagation();
        handler();
      });
      return el;
    }
    const host = make("div");
    host.setAttribute("data-bc-ui", "mobile-control");
    // Settings and test text belong to the controls, not the surrounding page.
    const shadow = host.attachShadow({mode:"closed"});
    style(shadow, controlCSS);
    const panel = make("section");
    panel.hidden = true;
    panel.id = "bc-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "BeforeCredits controls");

    const ticket = make("header");
    const identity = make("div");
    const domain = make("small", hostname);
    domain.id = "bc-host";
    identity.append(make("h2", "BeforeCredits"), domain);
    ticket.append(identity, modules.BeforeCreditsBouncer.mascot(document));
    const storage = make("p", "", "warning");
    storage.setAttribute("role", "status");
    function storageStatus() {
      if (unread.size) storage.textContent = "Some settings could not load. Changes to those settings last only on this page. Check your script manager and reload.";
      else if (unsaved.size) storage.textContent = "Some changes apply only to this page. Check your script manager and try saving again.";
      else storage.textContent = writes.size ? "Saving on this device…" : "";
    }
    // Apply immediately, then serialize writes per key. A slow write must not
    // drop the next tap or allow an older choice to win after reload.
    async function write(name, value) {
      const previous = writes.get(name);
      const job = (async () => {
        if (previous) await previous;
        // Never replace a saved setting we could not read with a fallback.
        if (unread.has(name) || typeof manager?.setValue !== "function") return false;
        try { await manager.setValue(name, value); return true; } catch { return false; }
      })();
      writes.set(name, job);
      storageStatus();
      const ok = await job;
      if (writes.get(name) !== job) return;
      writes.delete(name);
      if (ok) unsaved.delete(name);
      else unsaved.add(name);
      storageStatus();
      return ok;
    }
    function change(name, value) {
      void write(name, value);
      apply();
    }
    const siteButton = button("Protect this site", () => {
      site = !active();
      change(key, site);
    }, "featured");
    siteButton.setAttribute("aria-describedby", domain.id);
    const resetSite = button("Use site default", () => {
      site = null;
      change(key, site);
      siteButton.focus();
    }, "reset");
    const siteRow = make("div", "", "site");
    siteRow.append(siteButton, resetSite);
    const mediaNote = make("p");
    mediaNote.id = "bc-media-scope";
    const options = make("div", "", "options");
    const strictButton = button("Protect all sites", () => {
      strict = !strict;
      change("strict", strict);
    });
    const mediaButton = button("Cover all media", () => {
      coverAllMedia = !coverAllMedia;
      change("coverAllMedia", coverAllMedia);
    });
    mediaButton.setAttribute("aria-describedby", mediaNote.id);
    const movieButton = button("Avengers: Doomsday", () => {
      presets = {...presets, doomsday:!presets.doomsday};
      change("presets", presets);
    });
    const generalButton = button("General movie / TV spoilers", () => {
      presets = {...presets, general:!presets.general};
      change("presets", presets);
    });
    const fxButton = button("Sound FX", () => {
      soundFx = !soundFx;
      if (soundFx) void modules.BeforeCreditsFX.play("bounce");
      paint();
      void write("soundFx", soundFx);
    });
    options.append(siteRow, mediaNote, strictButton, mediaButton, fxButton);

    const packs = make("div", "", "packs");
    const packHeading = make("h3", "Spoiler packs");
    const count = make("span");
    packHeading.append(count);
    const titleLabel = make("label", "Your titles");
    titleLabel.htmlFor = "bc-titles";
    const entry = make("textarea");
    entry.id = titleLabel.htmlFor;
    entry.rows = 2;
    entry.placeholder = "One movie, show or match per line";
    entry.value = titles.join("\n");
    const hint = make("small", "One per line • Up to 120 characters each");
    hint.id = "bc-limit";
    const feedback = make("p", "", "feedback");
    feedback.id = "bc-feedback";
    feedback.setAttribute("role", "status");
    entry.setAttribute("aria-describedby", hint.id + " " + feedback.id);
    const draft = () => uniqueTitles(entry.value.split(/\r?\n/));
    function updateCount() {
      count.textContent = draft().length + " / 40 titles" + (entry.value !== titles.join("\n") ? " · Unsaved" : "");
    }
    entry.addEventListener("input", () => {
      entry.removeAttribute("aria-invalid");
      feedback.textContent = "";
      updateCount();
    });
    async function saveTitles() {
      const next = draft();
      const invalid = next.length > 40 ? "Keep up to 40 different titles." :
        next.some(line => line.length > 120) ? "Shorten each title to 120 characters or fewer." :
        next.some(line => !matcher.normalize(line)) ? "Include a letter or number in each title." : "";
      entry.setAttribute("aria-invalid", String(Boolean(invalid)));
      if (invalid) {
        feedback.textContent = invalid;
        entry.focus();
        return;
      }
      feedback.textContent = "";
      titles = next;
      entry.value = titles.join("\n");
      updateCount();
      const pending = write("titles", next);
      apply();
      const saved = await pending;
      if (titles !== next || entry.value !== next.join("\n")) return;
      feedback.textContent = saved ? "Titles saved on this device." : "Titles apply only to this page. Try saving again.";
    }
    const save = button("Save titles", saveTitles, "save");
    const saveRow = make("div", "", "saveRow");
    saveRow.append(hint, save);
    packs.append(packHeading, movieButton, generalButton, titleLabel, entry, saveRow, feedback);
    updateCount();

    const tester = make("details");
    const caption = make("input");
    caption.id = "bc-caption";
    caption.type = "text";
    caption.maxLength = 500;
    caption.placeholder = "Try a title or hashtag";
    for (const field of [entry, caption]) {
      field.autocomplete = "off";
      field.spellcheck = false;
      field.setAttribute("autocorrect", "off");
      field.setAttribute("dir", "auto");
    }
    const prompt = make("label", "Check text against active packs and titles");
    prompt.htmlFor = caption.id;
    const result = make("p", "", "feedback");
    result.setAttribute("role", "status");
    function checkCaption() {
      result.textContent = !caption.value.trim() ? "" : matches(caption.value)
        ? "Text match. This would trigger a cover on protected sites."
        : "No text match. Other content in a post may still trigger a cover.";
    }
    caption.addEventListener("input", checkCaption);
    tester.addEventListener("toggle", () => {
      if (!tester.open) caption.value = result.textContent = "";
    });
    tester.append(make("summary", "Test a caption"), prompt, caption, result);

    const actions = make("div", "", "actions");
    const clip = button("Preview nearest covered clip", () => {
      if (shield?.state().preview) shield.stopPreview();
      else void shield?.previewVideo();
      close(true);
    }, "clip");
    const caution = make("p", "Reveal page allows spoilers and sound for 15s.");
    caution.id = "bc-caution";
    const reveal = button("Reveal page", () => {
      if (!shield || shield.state().revealed) return;
      shield.setRevealed(true);
      revealedURL = location.href;
      deadline = performance.now() + 15000;
      pageTimer = setTimeout(rearm, 15000);
      frame = requestAnimationFrame(checkURL);
      close(true);
    }, "reveal");
    reveal.setAttribute("aria-describedby", caution.id);
    const cancel = button("Keep shield on", () => close(true), "safe");
    actions.append(clip, caution, reveal, cancel);

    const bar = make("div", "", "bar");
    const toggle = button("BeforeCredits", () => {
      if (shield?.state().revealed) { rearm(); return; }
      if (!panel.hidden) { close(true); return; }
      panel.hidden = false;
      panel.scrollTop = 0;
      paint();
      siteButton.focus({preventScroll:true});
    }, "tab");
    toggle.setAttribute("aria-controls", panel.id);
    bar.append(toggle);
    panel.append(ticket, storage, options, packs, tester, actions);
    shadow.append(panel, bar);
    root.append(host);

    function countdown() {
      const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
      const label = "Re-arm shield · " + seconds + "s";
      if (toggle.textContent !== label) toggle.textContent = label;
    }
    function paint() {
      const isOn = active(), opened = Boolean(shield?.state().revealed);
      for (const [btn, on] of [[siteButton,isOn], [strictButton,strict], [mediaButton,coverAllMedia],
        [movieButton,presets.doomsday], [generalButton,presets.general], [fxButton,soundFx]]) {
        btn.setAttribute("aria-pressed", String(Boolean(on)));
      }
      resetSite.hidden = typeof site !== "boolean";
      if (opened) countdown();
      else toggle.textContent = !panel.hidden ? "Close controls" : isOn ? "Shield on" : "Shield off";
      toggle.setAttribute("aria-label", opened ? "BeforeCredits: Re-arm shield now" :
        "BeforeCredits: " + toggle.textContent + (panel.hidden ? ". Open controls" : ""));
      toggle.setAttribute("aria-expanded", String(!panel.hidden));
      toggle.classList.toggle("open", opened);
      toggle.classList.toggle("on", isOn && !opened);
      cancel.textContent = isOn ? "Keep shield on" : "Close";
      reveal.hidden = caution.hidden = !isOn;
      mediaNote.textContent = !isOn ? (site === false ? "Your site choice overrides Protect all sites." : "Turn on protection here to cover matching posts.") :
        coverAllMedia ? "All media is covered here, including ordinary clips. Page audio is muted where possible." :
        !presets.doomsday && !presets.general && !titles.length ? "No filters selected. Choose a pack or save a title to cover matches." :
        "Only matching posts are covered. Ordinary clips keep their sound.";
      clip.hidden = !shield || (!shield.state().preview && !shield.hasVisibleVideo());
      clip.textContent = shield?.state().preview ? "Cover clip now" : "Preview nearest covered clip";
    }
    function apply() {
      matches = matcher.createMatcher([], presets, titles);
      checkCaption();
      if (!active()) {
        if (shield) { shield.destroy(); shield = null; }
        clearTimeout(pageTimer);
        cancelAnimationFrame(frame);
        root.removeAttribute("data-bc-pending");
      } else if (shield) shield.setFilter({presets,titles,terms:[],coverAllMedia});
      else {
        shield = modules.BeforeCreditsGuard.start({presets,titles,terms:[],coverAllMedia,
          onBounce() { if (soundFx) modules.BeforeCreditsFX.play("bounce"); },
          onSlam() { if (soundFx) modules.BeforeCreditsFX.play("shutter"); }});
      }
      paint();
    }
    function close(focus) {
      panel.hidden = true;
      tester.open = false;
      caption.value = result.textContent = "";
      paint();
      if (focus) toggle.focus({preventScroll:true});
    }
    function rearm() {
      clearTimeout(pageTimer);
      cancelAnimationFrame(frame);
      if (shield?.state().revealed) shield.setRevealed(false);
      shield?.stopPreview();
      close(false);
    }
    function checkURL() {
      if (!shield?.state().revealed) return;
      if (location.href !== revealedURL || performance.now() >= deadline) { rearm(); return; }
      countdown();
      frame = requestAnimationFrame(checkURL);
    }
    shadow.addEventListener("keydown", event => {
      if (event.isTrusted && event.key === "Escape" && !panel.hidden) {
        event.preventDefault();
        close(true);
      }
      event.stopPropagation();
    });
    // Keep editor events out of page-level shortcuts and bubbling listeners.
    for (const type of ["beforeinput","input","change","keypress","keyup","paste","cut","copy",
      "compositionstart","compositionupdate","compositionend"]) {
      shadow.addEventListener(type, event => event.stopPropagation());
    }
    for (const event of ["pagehide", "hashchange", "popstate"]) window.addEventListener(event, rearm, true);
    window.navigation?.addEventListener("navigate", rearm);
    document.addEventListener("visibilitychange", () => { if (document.hidden) rearm(); });
    window.addEventListener("pageshow", event => { if (event.persisted) rearm(); }, true);
    new MutationObserver(() => {
      if (!host.isConnected) document.documentElement?.append(host);
    }).observe(root, {childList:true});
    storageStatus();
    apply();
  });
})();
