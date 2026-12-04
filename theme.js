(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const key = 'eon-games-theme';
  const modes = ['system', 'light', 'dark'];
  let mode = 'system';
  try {
    const saved = localStorage.getItem(key);
    if (modes.includes(saved)) mode = saved;
  } catch { /* The system setting is usable with storage disabled. */ }

  const apply = () => {
    const theme = mode === 'system' ? (system.matches ? 'dark' : 'light') : mode;
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]').content = theme === 'dark' ? '#151224' : '#f7f6fd';
  };
  apply();
  system.addEventListener('change', apply);
  document.addEventListener('DOMContentLoaded', () => {
    const select = document.querySelector('[data-theme-select]');
    select.parentElement.hidden = false;
    select.value = mode;
    select.addEventListener('change', () => {
      mode = select.value;
      try { localStorage.setItem(key, mode); } catch { /* Optional persistence. */ }
      apply();
    });
  });
})();
