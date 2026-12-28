/**
 * Reloads a page whose script or style files are missing (ADR-0050). While a
 * deploy spreads, one location can answer with the new HTML and another, still
 * on the old version, with 404 for its files.
 *
 * Plain text for an inline script: it must run before the files it watches,
 * and must not depend on one of them.
 */

/**
 * One reload each, 77 seconds in all. Production mixed two versions for more
 * than 30 seconds, and one Worker Preview for 50 (#195, ADR-0051).
 */
export const RELOAD_DELAYS_MS = [
  500, 2_000, 4_000, 6_000, 8_000, 10_000, 12_000, 15_000, 20_000,
];
/** This long after the last reload, a missing file belongs to another deploy. */
export const RELOAD_WINDOW_MS = 120_000;
export const RELOAD_KEY = "missing-file-reloads";

export const missingFilesScript = `(function () {
  var delays = ${JSON.stringify(RELOAD_DELAYS_MS)};
  var files = location.origin + "/_next/static/";
  var typed = false;
  var busy = false;

  // A reload would lose what was typed, so the page then stays as it is.
  addEventListener("input", function () { typed = true; }, true);

  function check(url) {
    if (busy || typed || !url || url.indexOf(files) !== 0) return;
    var now = Date.now();
    var past = null;
    try { past = JSON.parse(sessionStorage.getItem("${RELOAD_KEY}")); } catch (e) {}
    if (!past || !(now - past.at < ${RELOAD_WINDOW_MS})) past = { at: now, count: 0 };
    if (past.count >= delays.length) return;
    busy = true;
    setTimeout(function () {
      // Asked last, because the connection can go during the pause. An answer
      // of any kind means there is one. Offline, a reload would swap a readable
      // page for the browser's own error page.
      fetch(url, { cache: "no-store" }).then(function () {
        if (typed) return;
        past.count += 1;
        past.at = Date.now();
        // Without a stored count the reloads could go on for ever.
        try { sessionStorage.setItem("${RELOAD_KEY}", JSON.stringify(past)); } catch (e) { return; }
        location.reload();
      }, function () { busy = false; });
    }, delays[past.count]);
  }

  addEventListener("error", function (event) {
    var element = event.target;
    if (element && (element.tagName === "SCRIPT" || element.tagName === "LINK")) {
      check(element.src || element.href);
    }
  }, true);

  // A file can fail before this script runs.
  performance.getEntriesByType("resource").forEach(function (entry) {
    if (entry.responseStatus >= 400) check(entry.name);
  });
})();`;
