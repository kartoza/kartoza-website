// Matomo is off unless matomoURL is configured (config.toml), and only starts once the
// visitor accepts cookies, via window.kartozaLoadMatomo (see assets/js/cookie.js).
window.kartozaLoadMatomo = function () {
  if (window.kartozaMatomoLoaded) return;
  if (typeof matomoURL === 'undefined' || !matomoURL) return;
  window.kartozaMatomoLoaded = true;
  var _paq = window._paq = window._paq || [];
  /* tracker methods like "setCustomDimension" should be called before "trackPageView" */
  _paq.push(["disableCookies"]);
  _paq.push(['trackPageView']);
  _paq.push(['enableLinkTracking']);
  (function() {
    var u = matomoURL;
    _paq.push(['setTrackerUrl', u + 'matomo.php']);
    _paq.push(['setSiteId', matomoSiteId]);
    var d = document, g = d.createElement('script'), s = d.getElementsByTagName('script')[0];
    g.async = true; g.src = u + 'matomo.js'; s.parentNode.insertBefore(g, s);
  })();
};
