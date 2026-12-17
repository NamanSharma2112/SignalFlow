/*! SignalFlow tracker v0.1 — ~2KB, no cookies, no dependencies.
 *
 * <script src="https://YOUR-SIGNALFLOW/sf.js" data-site="my-site" defer></script>
 *
 * - Pageviews (including SPA navigations) are tracked automatically.
 * - UTM parameters and referrer are captured on the first page of a session.
 * - Custom events: signalflow.track("lead_submitted", { plan: "pro" })
 * - GA4 ecommerce: signalflow.track("purchase", {}, { currency: "INR", value: 2499, items: [...] })
 * - GTM bridge: add data-datalayer to forward every dataLayer push that has
 *   both `event` and `ecommerce` (the GA4 ecommerce format) to SignalFlow.
 * - Declarative events: <button data-sf-event="added_to_cart" data-sf-prop-sku="A12">
 * - Respects Do Not Track and `localStorage.sf_optout = "1"`.
 */
(function () {
  "use strict";
  if (window.__signalflow_loaded) return;
  window.__signalflow_loaded = true;

  var script =
    document.currentScript || document.querySelector('script[src*="sf.js"][data-site]');
  var site = (script && script.getAttribute("data-site")) || location.hostname;
  var endpoint =
    (script && script.getAttribute("data-endpoint")) ||
    (script ? new URL("/api/collect", script.src).href : "/api/collect");
  var debug = script && script.hasAttribute("data-debug");

  var optedOut =
    navigator.doNotTrack === "1" || safeGet(localStorage, "sf_optout") === "1";

  function safeGet(store, key) {
    try { return store.getItem(key); } catch (e) { return null; }
  }
  function safeSet(store, key, value) {
    try { store.setItem(key, value); } catch (e) { /* storage blocked */ }
  }
  function uid() {
    return (Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  }

  // Anonymous visitor id (persistent) and session id (30 min idle timeout).
  var visitor = safeGet(localStorage, "sf_vid");
  if (!visitor) { visitor = uid(); safeSet(localStorage, "sf_vid", visitor); }

  var SESSION_MS = 30 * 60 * 1000;
  var now = Date.now();
  var session = safeGet(sessionStorage, "sf_sid");
  var last = Number(safeGet(sessionStorage, "sf_last") || 0);
  var isNewSession = !session || now - last > SESSION_MS;
  if (isNewSession) {
    session = uid();
    safeSet(sessionStorage, "sf_sid", session);
    var params = new URLSearchParams(location.search);
    var utm = {};
    ["source", "medium", "campaign", "content", "term"].forEach(function (k) {
      var v = params.get("utm_" + k);
      if (v) utm[k] = v.slice(0, 100);
    });
    safeSet(sessionStorage, "sf_utm", JSON.stringify(utm));
    safeSet(sessionStorage, "sf_ref", document.referrer || "");
  }

  function context() {
    var utm = {};
    try { utm = JSON.parse(safeGet(sessionStorage, "sf_utm") || "{}"); } catch (e) {}
    return {
      site: site,
      visitor: visitor,
      session: session,
      path: location.pathname,
      title: document.title.slice(0, 120),
      referrer: safeGet(sessionStorage, "sf_ref") || "",
      utm: utm,
      screen: window.innerWidth < 768 ? "Mobile" : window.innerWidth < 1024 ? "Tablet" : "Desktop",
      lang: navigator.language,
    };
  }

  function send(name, props, ecommerce) {
    if (optedOut) return;
    safeSet(sessionStorage, "sf_last", String(Date.now()));
    var payload = context();
    payload.name = String(name).slice(0, 64);
    payload.props = props && typeof props === "object" ? props : {};
    if (ecommerce && typeof ecommerce === "object") payload.ecommerce = ecommerce;
    payload.ts = Date.now();
    var body = JSON.stringify(payload);
    if (debug) console.log("[signalflow]", payload);
    // text/plain avoids a CORS preflight; the collector parses JSON itself.
    var blob = new Blob([body], { type: "text/plain" });
    if (!(navigator.sendBeacon && navigator.sendBeacon(endpoint, blob))) {
      fetch(endpoint, { method: "POST", body: body, keepalive: true, headers: { "Content-Type": "text/plain" } })
        .catch(function () {});
    }
  }

  // Pageviews, including client-side navigations.
  var lastPath = null;
  function pageview() {
    if (location.pathname === lastPath) return;
    lastPath = location.pathname;
    send("pageview");
  }
  var push = history.pushState;
  history.pushState = function () {
    var r = push.apply(this, arguments);
    setTimeout(pageview, 0);
    return r;
  };
  window.addEventListener("popstate", pageview);

  // Declarative click events.
  document.addEventListener("click", function (e) {
    var el = e.target && e.target.closest && e.target.closest("[data-sf-event]");
    if (!el) return;
    var props = {};
    for (var i = 0; i < el.attributes.length; i++) {
      var a = el.attributes[i];
      if (a.name.indexOf("data-sf-prop-") === 0) props[a.name.slice(13)] = a.value;
    }
    send(el.getAttribute("data-sf-event"), props);
  }, true);

  // Public API; replays calls queued before the script loaded.
  var queued = (window.signalflow && window.signalflow.q) || [];
  window.signalflow = {
    track: send,
    optOut: function () { safeSet(localStorage, "sf_optout", "1"); optedOut = true; },
    optIn: function () { safeSet(localStorage, "sf_optout", "0"); optedOut = navigator.doNotTrack === "1"; },
  };
  queued.forEach(function (args) { send(args[0], args[1], args[2]); });

  // Optional GTM bridge: mirror GA4 ecommerce pushes without changing site code.
  if (script && script.hasAttribute("data-datalayer")) {
    var dl = (window.dataLayer = window.dataLayer || []);
    var forward = function (item) {
      if (item && typeof item === "object" && typeof item.event === "string" && item.ecommerce && typeof item.ecommerce === "object") {
        send(item.event, {}, item.ecommerce);
      }
    };
    dl.forEach(forward);
    var original = dl.push;
    dl.push = function () {
      for (var i = 0; i < arguments.length; i++) forward(arguments[i]);
      return original.apply(dl, arguments);
    };
  }

  pageview();
})();
