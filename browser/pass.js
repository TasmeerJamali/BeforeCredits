/* This persistent document-start registration only matches explicitly excluded default social hosts. */
(() => {
  function apply() {
    if (!globalThis.__beforeCreditsPolicyResolved) document.documentElement?.setAttribute("data-bc-pass", "");
  }
  if (document.documentElement) apply();
  else {
    const observer = new MutationObserver(() => {
      if (document.documentElement) { observer.disconnect(); apply(); }
    });
    observer.observe(document, {childList:true});
  }
})();
