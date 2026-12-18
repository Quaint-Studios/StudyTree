// Initializes the Plausible queue with an explicit StudyTree endpoint,
// automatic trackers disabled, and a fail-closed request transformer gate.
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

function transformStudyTreePlausibleRequest(payload) {
  if (typeof window.__stPlausibleTransformRequest === 'function') {
    return window.__stPlausibleTransformRequest(payload);
  }
  return null;
}

if (
  !window.plausible.o ||
  window.plausible.o.autoCapturePageviews !== false ||
  window.plausible.o.endpoint !== 'https://plausible.quaintstudios.com/api/event'
) {
  window.plausible.init({
    endpoint: 'https://plausible.quaintstudios.com/api/event',
    autoCapturePageviews: false,
    outboundLinks: false,
    fileDownloads: false,
    formSubmissions: false,
    transformRequest: transformStudyTreePlausibleRequest,
  });
}
