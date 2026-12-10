(() => {
  "use strict";
  // Chrome selects this persistent registration against saved site rules before the page runs.
  function curtain() {
    if (globalThis.__beforeCreditsPolicyResolved || !document.documentElement) return;
    document.documentElement.setAttribute("data-bc-pending","");
  }
  if (document.documentElement) curtain();
  else {
    const observer = new MutationObserver(() => {
      if (document.documentElement) { observer.disconnect(); curtain(); }
    });
    observer.observe(document,{childList:true});
  }
})();
