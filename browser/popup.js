"use strict";
const el = id => document.getElementById(id);
const policy = BeforeCreditsPolicy;
let tabId, host = "", practice = false, current = null, confirming = false, sequence = 0;
let preferences = {...policy.defaults}, counter = null, wordsDirty = false, busy = false;
let matches = BeforeCreditsMatcher.createMatcher();

function text(id, value) {
  if (el(id).textContent !== value) el(id).textContent = value;
}

function feedback(id, value = "", error = false) {
  el(id).classList.toggle("error", error);
  text(id, value);
}

function total() {
  const count = counter?.day === policy.localDay() && Number.isSafeInteger(counter.total) ? counter.total : 0;
  text("total", count.toLocaleString());
  el("total").classList.toggle("long", count >= 100000);
  text("daily", count === 1 ? "Spoiler bounced today" : "Spoilers bounced today");
}

function checkCaption() {
  const caption = el("caption").value.trim();
  text("match", !caption ? "" : matches(caption)
    ? "Text match. This caption would trigger a cover on a protected site."
    : "No text match. Media and other text on a post may still trigger a cover.");
}

function extraWords() {
  return [...new Set(el("terms").value.split(/\r?\n/).map(line => line.trim()).filter(Boolean))];
}

function wordCount() {
  text("wordCount", extraWords().length + " / 100" + (wordsDirty ? " · Unsaved" : ""));
}

function renderTitles() {
  const list = el("titles");
  const titles = preferences.titles;
  if (list.childElementCount === titles.length && titles.every((name, i) => list.children[i].title === name)) return;
  const focused = Array.from(list.children).indexOf(document.activeElement);
  list.replaceChildren();
  for (const title of titles) {
    const button = document.createElement("button");
    const name = document.createElement("bdi");
    name.textContent = title;
    button.append(name);
    button.type = "button";
    button.className = "chip";
    button.title = title;
    button.setAttribute("aria-label", "Remove " + title);
    button.onclick = () => save({key: "removeTitle", value: title}, "Title pack removed.");
    list.append(button);
  }
  if (focused >= 0) (list.children[focused] || list.lastElementChild || el("title")).focus();
}

function siteControls() {
  el("site").checked = practice || (!!host && policy.isProtected(host, preferences));
  el("site").disabled = !host || practice;
  el("resetSite").hidden = !host || practice || typeof preferences.sites?.[policy.normalizeHost(host)] !== "boolean";
  text("hostname", practice ? "Local practice feed" : host || "No regular website selected");
  el("hostname").title = host;
}

function controls() {
  siteControls();
  for (const name of ["strict", "soundFx", "coverAllMedia"]) el(name).checked = preferences[name] === true;
  el("doomsday").checked = preferences.presets?.doomsday !== false;
  el("general").checked = preferences.presets?.general === true;
  const count = preferences.titles.length + Number(el("doomsday").checked) + Number(el("general").checked);
  text("packCount", count + " active");
  if (!wordsDirty) el("terms").value = preferences.terms.join("\n");
  wordCount();
  renderTitles();
  matches = BeforeCreditsMatcher.createMatcher(preferences.terms, preferences.presets, preferences.titles);
  checkCaption();
}

async function read() {
  const values = await chrome.storage.local.get({...policy.defaults, bounceToday: null});
  counter = values.bounceToday;
  preferences = values;
  controls();
  total();
}

function status(label, state, details) {
  document.body.dataset.state = state;
  text("status", label);
  text("details", details);
}

function draw(data) {
  current = host && data?.host === host && data.active ? data : null;
  if (!current || current.revealed) confirming = false;
  el("cancel").hidden = !confirming;
  el("single").hidden = !current || current.revealed || confirming || (!current.hasVideo && !current.preview);
  text("single", current?.preview ? "Cover clip again" : "Preview clip silently · 15s");
  el("toggle").hidden = !current;
  el("toggle").classList.toggle("confirm", confirming);
  el("toggle").classList.toggle("recover", !!current?.revealed);
  if (!current) {
    if (practice) return status("Practice", "off", "Use the practice feed’s own controls to try a reveal.");
    if (!host) return status("Unavailable", "off", "Open a website to manage protection for that site.");
    if (!el("site").checked) return status("Site off", "off", "Turn on protection to cover matching posts here.");
    return status("Unavailable", "warning", "Reload this tab to connect the shield.");
  }
  text("toggle", current.revealed ? "Cover again now" : confirming ? "Yes, reveal for 15 seconds" : "Reveal this page…");
  if (current.revealed) {
    const seconds = Math.max(0, Math.ceil((current.deadline - Date.now()) / 1000));
    return status("Revealed", "warning", "Page visible for " + seconds + "s. Switching tabs covers it again.");
  }
  if (confirming) return status("Reveal page?", "warning", "All posts and media will be visible. Sound may play.");
  if (current.preview) return status("Preview", "warning", "One clip is visible and muted for up to 15 seconds.");
  const count = current.covered + (current.covered === 1 ? " item covered. " : " items covered. ");
  if (current.coverAllMedia) {
    return current.muted
      ? status("Guard on", "on", count + "All media covered. Tab muted.")
      : status("Guard on", "warning", count + "Tab mute unconfirmed.");
  }
  if (!el("doomsday").checked && !el("general").checked && !preferences.titles.length && !preferences.terms.length) {
    return status("No filters", "warning", "Choose a pack or add a title or phrase to cover matches.");
  }
  status("Guard on", "on", count + "Other media keeps its usual sound.");
}

// An older poll must never replace a command result or arm a reveal on the next page.
async function request(type = "bc-status") {
  const command = type !== "bc-status";
  if (busy || (command && !current)) return;
  const turn = ++sequence;
  if (command) {
    busy = true;
    el("toggle").disabled = el("single").disabled = true;
  }
  const reply = host ? await chrome.tabs.sendMessage(tabId, {type}, {frameId: 0}).catch(() => null) : null;
  if (turn !== sequence) return;
  busy = false;
  el("toggle").disabled = el("single").disabled = false;
  draw(reply);
}

function selectPage(tab) {
  sequence++;
  host = "";
  practice = false;
  confirming = busy = false;
  if (tab?.url) {
    const url = new URL(tab.url);
    if (/^https?:$/.test(url.protocol)) host = url.hostname;
    practice = tab.url === chrome.runtime.getURL("practice.html");
  }
  siteControls();
  current = null;
  el("single").hidden = el("toggle").hidden = el("cancel").hidden = true;
  status("Checking", "off", "Checking this tab…");
  return request();
}

async function save(patch, notice = "", target = "saved") {
  feedback(target);
  try {
    const reply = await chrome.runtime.sendMessage({type: "bc-pref", ...patch});
    if (!reply?.ok) throw Error(reply?.error || "Could not save this setting.");
    feedback(target, notice);
    return true;
  } catch (error) {
    await read().catch(controls);
    feedback(target, error.message, true);
    return false;
  }
}

el("site").onchange = () => {
  confirming = false;
  save({key: "site", host, value: el("site").checked});
};
el("resetSite").onclick = () => {
  confirming = false;
  el("site").focus();
  save({key: "site", host, value: null});
};
for (const key of ["strict", "coverAllMedia", "soundFx"]) el(key).onchange = async () => {
  const value = el(key).checked;
  if (await save({key, value}) && key === "soundFx" && value) {
    chrome.runtime.sendMessage({type: "bc-sample-fx"}).catch(() => {});
  }
};
for (const name of ["doomsday", "general"]) el(name).onchange = () => save({key: "preset", name, value: el(name).checked});

el("title").oninput = () => feedback("saved");
el("builder").onsubmit = async event => {
  event.preventDefault();
  const field = el("title");
  const title = field.value.trim();
  if (preferences.titles.some(item => item.toLowerCase() === title.toLowerCase())) {
    feedback("saved", "That title is already active.");
    field.select();
    return;
  }
  el("add").disabled = true;
  if (await save({key: "addTitle", value: title}, "Title pack added.") && field.value.trim() === title) field.value = "";
  el("add").disabled = false;
  field.focus();
};
el("terms").oninput = () => {
  wordsDirty = true;
  wordCount();
  feedback("wordFeedback");
};
el("save").onclick = async () => {
  const value = extraWords();
  if (value.length > 100 || value.some(word => word.length > 120)) {
    feedback("wordFeedback", "Use up to 100 phrases of 120 characters each.", true);
    return;
  }
  if (value.some(word => !/[\p{L}\p{N}]/u.test(word))) {
    feedback("wordFeedback", "Each phrase needs a letter or number.", true);
    return;
  }
  const submitted = el("terms").value;
  if (await save({key: "terms", value}, "", "wordFeedback") && submitted === el("terms").value) {
    el("terms").value = value.join("\n");
    wordsDirty = false;
    wordCount();
    feedback("wordFeedback", "Saved on this device.");
  }
};
el("caption").oninput = checkCaption;
el("single").onclick = async () => {
  const opening = !current?.preview;
  await request("bc-preview");
  if (opening && current && !current.preview) text("details", "This clip could not play safely. It stays covered.");
};
el("toggle").onclick = () => {
  if (!current || busy) return;
  if (!current.revealed && !confirming) {
    confirming = true;
    draw(current);
    el("cancel").focus();
    return;
  }
  confirming = false;
  request(current.revealed ? "bc-protect" : "bc-reveal");
};
el("cancel").onclick = () => {
  confirming = false;
  draw(current);
  el("toggle").focus();
};
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && confirming) {
    event.preventDefault();
    el("cancel").click();
  }
});
el("practice").onclick = () => chrome.tabs.create({url: chrome.runtime.getURL("practice.html")});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.bounceToday) {
    counter = changes.bounceToday.newValue;
    total();
  }
  const keys = Object.keys(changes).filter(key => Object.hasOwn(policy.defaults, key));
  if (keys.length) {
    for (const key of keys) preferences[key] = changes[key].newValue ?? policy.defaults[key];
    controls();
    request();
  }
});
(async () => {
  if (globalThis.BeforeCreditsBouncer) el("mascot").append(BeforeCreditsBouncer.mascot(document, {pose: "wag"}));
  const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
  tabId = tab?.id;
  await read();
  await selectPage(tab);
  chrome.tabs.onUpdated.addListener((id, change, next) => {
    if (id === tabId && (change.url || change.status === "loading")) selectPage(next);
    else if (id === tabId && change.status === "complete") request();
  });
  setInterval(() => {
    total();
    if (!confirming && host) request();
  }, 850);
})().catch(() => status("Unavailable", "warning", "Reopen the popup to load your settings."));
