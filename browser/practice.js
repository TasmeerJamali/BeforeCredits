(() => {
  "use strict";
  const el = id => document.getElementById(id);
  const notify = text => { el("feedback").textContent = text; };
  let enabledFX = false, catches = 0, sequence = 0, pageTimer, confirming = false, previewing = false;
  const fx = kind => { if (enabledFX) BeforeCreditsFX.play(kind).catch(() => {}); };

  // The same fictional feed runs offline and in the extension. Keep its filter,
  // effects and counts local to this tab, even when the real preset is disabled.
  const guard = BeforeCreditsGuard.start({
    presets: { doomsday: true, general: false },
    onBounce(n) {
      catches += n;
      el("bounced").textContent = String(catches);
      fx("bounce");
    },
    onSlam() { fx("shutter"); },
    onUpdate({preview, revealed}) {
      const video = el("practice-video");
      if (video.controls !== revealed) video.controls = revealed;
      // Every trial starts before the clip's 17-second surprise.
      if (preview && !previewing) video.currentTime = 0;
      previewing = preview;
    }
  });
  el("sound").onclick = () => {
    enabledFX = !enabledFX;
    el("sound").setAttribute("aria-pressed", String(enabledFX));
    el("sound").textContent = enabledFX ? "Sound FX on" : "Sound FX off";
    fx("bounce");
  };

  function protectPage() {
    clearInterval(pageTimer);
    if (guard.state().revealed) guard.setRevealed(false);
    confirming = false;
    el("cancel").hidden = true;
    el("reveal").textContent = "Reveal page…";
    el("guard-status").textContent = "Guard on";
  }
  function showView(view) {
    protectPage();
    guard.stopPreview();
    const names = {all:["Social feed","For you"], reel:["Short video","Reel"], chat:["Messages","Group chat"]};
    [el("feed-label").textContent, el("feed-heading").textContent] = names[view];
    for (const section of document.querySelectorAll("[data-scene]")) {
      section.hidden = view !== "all" && section.dataset.scene !== view;
    }
    for (const button of document.querySelectorAll("[data-view]")) {
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    }
    el("replay").disabled = view === "chat" && !sequence;
    notify("");
    guard.refresh();
  }
  el("views").addEventListener("click", e => {
    const button = e.target.closest("[data-view]");
    if (button) showView(button.dataset.view);
  });
  el("replay").onclick = () => {
    protectPage();
    guard.replay();
    notify("Shutter replayed.");
  };
  el("inject").onclick = () => {
    sequence++;
    showView("chat");
    const message = document.createElement("div");
    message.className = "message-in msg caught-msg";
    message.setAttribute("data-message-id", "mock-" + sequence);
    const sender = document.createElement("b"), body = document.createElement("p"), time = document.createElement("time");
    sender.textContent = sequence % 2 ? "Jules" : "Sol";
    time.textContent = "Now";
    body.textContent = sequence % 2 ? "Doomsday trailer from the cinema club. This is a harmless demo message." : "Avengers: Doomsday discussion incoming. This example contains no plot details.";
    message.append(sender, body, time);
    el("incoming").prepend(message);
    while (el("incoming").childElementCount > 3) el("incoming").lastElementChild.remove();
    notify("New message from " + sender.textContent + ".");
    message.scrollIntoView({block:"nearest"});
  };
  el("reveal").onclick = () => {
    if (guard.state().revealed) { protectPage(); return; }
    if (!confirming) {
      confirming = true;
      el("cancel").hidden = false;
      el("reveal").textContent = "Show practice content";
      return;
    }
    confirming = false;
    el("cancel").hidden = true;
    guard.setRevealed(true);
    el("reveal").textContent = "Cover again now";
    const until = performance.now() + 15000;
    function countdown() {
      const seconds = Math.ceil((until - performance.now()) / 1000);
      if (seconds <= 0) protectPage();
      else el("guard-status").textContent = "Revealed · " + seconds + "s";
    }
    countdown();
    pageTimer = setInterval(countdown, 250);
  };
  el("cancel").onclick = protectPage;
  el("options").ontoggle = () => { if (!el("options").open) protectPage(); };
  document.addEventListener("visibilitychange", () => { if (document.hidden) protectPage(); });
})();
