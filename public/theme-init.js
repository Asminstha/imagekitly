(function () {
  try {
    var c = localStorage.getItem('ik-theme');
    var dark = c === 'dark' || ((c === 'system' || !c) && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
  } catch (e) { document.documentElement.setAttribute('data-theme', 'light'); }
})();
