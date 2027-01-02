(function () {
  "use strict";
  if (window.__flmAffiliateTrackingInstalled) return;
  window.__flmAffiliateTrackingInstalled = true;
  document.addEventListener("click", function (event) {
    var link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link) return;
    var url;
    try { url = new URL(link.href, window.location.href); } catch (_) { return; }
    if (url.hostname === window.location.hostname) return;
    var sponsored = (link.getAttribute("rel") || "").toLowerCase().includes("sponsored");
    var knownMerchant = /buytwowayradios\.com|radioddity\.com|seeedstudio\.com|pecron\.com/i.test(url.hostname);
    if (!sponsored && !knownMerchant) return;
    if (typeof window.gtag === "function") {
      window.gtag("event", "affiliate_click", {
        merchant: url.hostname,
        link_url: url.origin + url.pathname,
        link_text: (link.innerText || link.getAttribute("aria-label") || "").trim().slice(0, 100),
        page_path: window.location.pathname,
        transport_type: "beacon"
      });
    }
  }, true);
})();
