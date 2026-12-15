// Initializes the Plausible queue with automatic pageview capture disabled so
// StudyTree sends sanitized query-free SPA pageviews only on permitted routes.
window.plausible =
  window.plausible ||
  function (...args) {
    (window.plausible.q = window.plausible.q || []).push(args);
  };

window.plausible.init =
  window.plausible.init ||
  function (options) {
    window.plausible.o = options || {};
  };

if (!window.plausible.o || window.plausible.o.autoCapturePageviews !== false) {
  window.plausible.init({ autoCapturePageviews: false });
}
