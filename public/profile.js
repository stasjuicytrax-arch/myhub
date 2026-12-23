// Paint the last choice before the stylesheet and IndexedDB finish loading.
try {
  if (localStorage.getItem('my-hub-theme') === 'light') {
    document.documentElement.dataset.theme = 'light';
    document.querySelector('meta[name=theme-color]').content = '#F6F7F4';
  }
} catch {
  // The main module reads the authoritative choice from the saved profile.
}
