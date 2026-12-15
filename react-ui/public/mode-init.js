// Set the mode before first paint so light-dark() tokens resolve correctly.
// External file (not inline) so the production CSP can require script-src 'self'.
try {
  var stored = localStorage.getItem('tgpc-mode');
  var mode = stored || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.dataset.mode = mode;
} catch (e) {}
