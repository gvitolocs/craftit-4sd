/* Loaded by index.html alone, as a classic script in <head>: it runs before the body is parsed, so a page that is
   asked for with a query string (the WordPress embed, a deep link, a review run) never paints the gateway. A bare "/"
   is the gateway, whatever the visitor has saved. */
(function () {
  if (!location.search) return;
  location.replace('/self-assessment-tool' + location.search + location.hash);
})();
