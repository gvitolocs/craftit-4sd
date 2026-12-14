/* Runs in <head> before the first paint, so the glass never animates a frame before it is told not to. The stored
   choice decides; with no choice (or no readable storage, which may be blocked) the device asks. A page without this
   script carries no attribute, and there the media queries alone decide. */
(function () {
  var stored = null;
  try {
    stored = window.localStorage.getItem('craftit.motion.v1');
  } catch (e) {
    stored = null;
  }
  var deviceReduce = false;
  try {
    deviceReduce = !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch (e) {
    deviceReduce = false;
  }
  var mode = stored === 'reduce' || stored === 'full' ? stored : deviceReduce ? 'reduce' : 'full';
  document.documentElement.setAttribute('data-motion', mode);
})();
