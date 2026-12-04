const KEYS = {
  a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right',
  j: 'hit', u: 'heavy', k: 'jump', l: 'evade', shift: 'run',
};

export function installInput(root, canvas, togglePause, isPlaying) {
  const held = new Map();
  const pressed = new Set();
  const inputButtons = [...root.querySelectorAll('[data-input]')];

  function release() {
    held.clear();
    pressed.clear();
    inputButtons.forEach(button => button.removeAttribute('data-held'));
  }

  canvas.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (key === 'p' || key === 'escape') {
      if (!event.repeat && togglePause()) event.preventDefault();
      return;
    }
    const action = KEYS[key];
    if (!action || !isPlaying()) return;
    event.preventDefault();
    held.set(key, action);
    if (!event.repeat) pressed.add(action);
  });
  window.addEventListener('keyup', event => held.delete(event.key.toLowerCase()));
  root.addEventListener('focusout', event => {
    if (!root.contains(event.relatedTarget)) release();
  });
  canvas.addEventListener('blur', () => {
    for (const key of held.keys()) if (typeof key === 'string') held.delete(key);
    pressed.clear();
  });
  window.addEventListener('blur', release);

  inputButtons.forEach(button => {
    const action = button.dataset.input;
    button.addEventListener('pointerdown', event => {
      if (!isPlaying() || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      held.set(event.pointerId, action);
      pressed.add(action);
      button.setAttribute('data-held', '');
    });
    function end(event) {
      held.delete(event.pointerId);
      if (![...held.values()].includes(action)) button.removeAttribute('data-held');
    }
    ['pointerup','pointercancel','lostpointercapture'].forEach(event => button.addEventListener(event, end));
    button.addEventListener('click', event => {
      if (event.detail === 0 && isPlaying()) pressed.add(action);
    });
  });

  return {
    release,
    read() {
      const active = new Set(held.values());
      const move = action => active.has(action) || pressed.has(action);
      const result = {
        move: Number(move('right')) - Number(move('left')),
        hit: move('hit'), heavy: move('heavy'), jump: pressed.has('jump'),
        evade: pressed.has('evade'), run: active.has('run'),
      };
      pressed.clear();
      return result;
    },
  };
}
