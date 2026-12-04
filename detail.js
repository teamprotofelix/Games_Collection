/* Shared by the catalog and guides. */
(() => {
  const RECENT = 'eon-games-recent-v1';
  let timer;
  function notify(message) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(timer);
    timer = setTimeout(() => toast.classList.remove('show'), 2800);
  }

  document.querySelectorAll('[data-play-link]').forEach(link => {
    link.addEventListener('click', event => {
      if (!navigator.onLine) {
        event.preventDefault();
        notify('외부 게임을 열려면 인터넷에 연결하세요. 먹선 수련장은 캐시가 준비되면 오프라인에서 실행됩니다.');
        return;
      }
      const id = link.dataset.playLink;
      try {
        const stored = JSON.parse(localStorage.getItem(RECENT) || '[]');
        const recent = Array.isArray(stored) ? stored : [];
        const items = recent.filter(item => item && item.id !== id && Number.isFinite(item.time));
        localStorage.setItem(RECENT, JSON.stringify([{ id, time: Date.now() }, ...items].slice(0, 20)));
      } catch { /* A storage failure must never stop a game link. */ }
    });
  });

  if ('serviceWorker' in navigator && window.isSecureContext) {
    const worker = new URL('sw.js', document.currentScript.src);
    navigator.serviceWorker.register(worker).catch(() => {
      // Online navigation and games continue to work if offline installation fails.
    });
  }
  window.eonNotify = notify;
})();
