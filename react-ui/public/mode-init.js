// Apply the saved/OS theme before first paint (no flash of the wrong mode).
// External file (not inline) so the production CSP can require script-src 'self'.
try {
  var stored = localStorage.getItem('tgpc-theme') || localStorage.getItem('tgpc-mode');
  var dark = stored ? stored === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.classList.toggle('dark', dark);
} catch (e) {}
