/* Safety net: if the app fails to start, never leave users staring at the preloader. */
(function () {
  function hide() {
    var el = document.getElementById('ik-preloader');
    if (!el) return;
    el.classList.add('is-done');
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 500);
  }
  window.__ikHidePreloader = hide;
  setTimeout(hide, 8000);
})();
