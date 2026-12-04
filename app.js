(() => {
  const id = name => document.getElementById(name);
  const games = new Map(window.EON_GAMES.map(game => [game.id, game]));
  const cards = [...id('gameGrid').querySelectorAll('[data-game]')];
  const favoriteKey = 'eon-games-favorites-v1';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const read = key => {
    try {
      const list = JSON.parse(localStorage.getItem(key));
      return Array.isArray(list) ? list : null;
    } catch { return null; }
  };
  const existing = read(favoriteKey);
  const legacy = existing === null ? read('moip-games-favorites-v1') : null;
  const favorites = new Set(existing ?? legacy ?? []);

  function saveFavorites() {
    try { localStorage.setItem(favoriteKey, JSON.stringify([...favorites])); }
    catch { window.eonNotify('현재 화면에서만 즐겨찾기를 유지할 수 있습니다.'); }
  }

  if (legacy) saveFavorites();
  document.querySelectorAll('[data-favorite]').forEach(button => {
    const gameId = button.dataset.favorite;
    function update() {
      const selected = favorites.has(gameId);
      button.textContent = selected ? '♥' : '♡';
      button.setAttribute('aria-pressed', String(selected));
      button.setAttribute('aria-label', games.get(gameId).name + (selected ? ' 즐겨찾기 해제' : ' 즐겨찾기 추가'));
    }
    button.hidden = false;
    update();
    button.addEventListener('click', () => {
      if (!favorites.delete(gameId)) favorites.add(gameId);
      update();
      saveFavorites();
    });
  });

  const random = id('randomBtn');
  const playable = cards.filter(card => games.get(card.dataset.game).playable !== false && card.querySelector('[data-play-link]'));
  random.hidden = playable.length === 0;
  let previous;
  let spin;
  let current;
  random.addEventListener('click', () => {
    if (spin) return;
    previous?.classList.remove('picked', 'celebrate');
    const pool = playable.length > 1 ? playable.filter(card => card !== previous) : playable;
    const selected = pool[Math.floor(Math.random() * pool.length)];

    function finish() {
      if (spin) clearInterval(spin);
      spin = null;
      current?.classList.remove('candidate');
      previous = selected;
      selected.classList.add('picked', 'celebrate');
      random.removeAttribute('aria-disabled');
      selected.querySelector('[data-play-link]').focus({ preventScroll: true });
      selected.scrollIntoView({ block: 'nearest', behavior: motion.matches ? 'instant' : 'smooth' });
      window.eonNotify(games.get(selected.dataset.game).name + ' 선택됨');
    }

    if (motion.matches) return finish();
    let ticks = 0;
    random.setAttribute('aria-disabled', 'true');
    spin = setInterval(() => {
      if (motion.matches || ++ticks === 6) return finish();
      current?.classList.remove('candidate');
      current = playable[Math.floor(Math.random() * playable.length)];
      current.classList.add('candidate');
    }, 85);
  });

  if ('IntersectionObserver' in window) {
    const visibility = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('in-view', entry.isIntersecting));
    });
    document.querySelectorAll('.sprite').forEach(sprite => visibility.observe(sprite));
  }
})();
