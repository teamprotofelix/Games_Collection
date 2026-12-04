import { createRound, step } from './world.js';
import { installInput } from './input.js';

const root = document.querySelector('#inkDojo');
const get = selector => root.querySelector(selector);
const canvas = get('canvas');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const stage = get('.dojo-stage');
const touch = get('.dojo-touch');
const controls = {
  start:get('[data-start]'), pause:get('[data-pause]'), demo:get('[data-demo]'),
  retry:get('[data-retry]'), sound:get('[data-sound]'),
};
const labels = {
  mode:get('[data-mode-label]'), player:get('[data-health="player"]'), enemy:get('[data-health="enemy"]'),
  score:get('[data-score]'), combo:get('[data-combo]'), best:get('[data-best]'),
  message:get('[data-message]'), result:get('[data-message-text]'),
};
const BEST_KEY = 'eon-ink-dojo-best-v1';
let best = 0;
try { best = Math.max(0,Number(localStorage.getItem(BEST_KEY)) || 0); } catch { /* Optional. */ }
let round = createRound();
let mode = 'ready';
let shown = false;
let lost = false;
let failed = false;
let load;
let view;
let animation = 0;
let lastFrame = 0;
let carry = 0;
let pending = {};
let audio;

const input = installInput(root,canvas,togglePause,()=>mode === 'play' && shown && !document.hidden && !failed && !lost);
const titles = { ready:'대련 준비', demo:'자동 대련', play:'직접 플레이', paused:'일시정지', end:'대련 종료' };

function setMode(next) {
  input.release();
  pending = {};
  mode = next;
  root.dataset.mode = next;
  renderUI();
  schedule();
}

function renderUI() {
  const ui = (node,value) => {
    if (node.textContent !== String(value)) node.textContent = value;
  };
  ui(labels.mode,titles[mode]);
  ui(labels.score,round.score);
  ui(labels.combo,round.combo);
  ui(labels.best,best);
  labels.player.value = round.player.hp;
  labels.enemy.value = round.enemy.hp;
  labels.message.hidden = mode !== 'end' && !(lost && mode !== 'ready');
  if (mode === 'end') ui(labels.result, round.player.hp ? '대련 승리' : '수련 종료');
  if (lost) ui(labels.result,'3D 화면 복구 중');
  controls.retry.hidden = lost;
  touch.hidden = mode !== 'play' || lost;
  controls.start.hidden = mode === 'play' || mode === 'paused' || mode === 'end';
  controls.pause.disabled = !['play','paused','demo'].includes(mode) || lost;
  controls.demo.disabled = !['play','paused','end'].includes(mode) || lost;
  ui(controls.pause, mode === 'paused' ? '계속하기' : '일시정지');
  ui(controls.retry, round.player.hp ? '다음 대련' : '재도전');
}

function active() {
  return Boolean(view && shown && !document.hidden && !lost && ['demo','play'].includes(mode));
}

function schedule() {
  if (!active()) {
    if (animation) cancelAnimationFrame(animation);
    animation = lastFrame = carry = 0;
    return;
  }
  if (!animation) animation = requestAnimationFrame(frame);
}

function playSound(guard) {
  if (audio?.state !== 'running') return;
  const oscillator = audio.createOscillator();
  const volume = audio.createGain();
  const time = audio.currentTime;
  oscillator.type = guard ? 'triangle' : 'sine';
  oscillator.frequency.setValueAtTime(guard ? 170 : 112,time);
  oscillator.frequency.exponentialRampToValueAtTime(39,time+.12);
  volume.gain.setValueAtTime(.19,time);
  volume.gain.exponentialRampToValueAtTime(.001,time+.15);
  oscillator.connect(volume).connect(audio.destination);
  oscillator.start();
  oscillator.stop(time+.16);
}

function frame(now) {
  animation = 0;
  if (!active()) return;
  const elapsed = Math.min(.05,(now - (lastFrame || now))/1000);
  lastFrame = now;
  carry += elapsed;
  const actions = input.read();
  pending.jump ||= actions.jump;
  pending.evade ||= actions.evade;
  pending.hit ||= actions.hit;
  pending.heavy ||= actions.heavy;
  const tick = 1/60;
  while (carry >= tick) {
    step(round,tick,{...actions,...pending},mode === 'demo',hit => {
      view.burst(hit);
      if (mode === 'play' && controls.sound.getAttribute('aria-pressed') === 'true') playSound(hit.guard);
    });
    pending = {};
    carry -= tick;
  }
  view.draw(round,elapsed);
  if (round.over > (mode === 'demo' ? 1.65 : .86)) {
    if (mode === 'demo') restart();
    else {
      setMode('end');
      if (root.contains(document.activeElement)) controls.retry.focus({preventScroll:true});
    }
  }
  if (mode === 'play' && round.score > best) {
    best = round.score;
    try { localStorage.setItem(BEST_KEY,String(best)); } catch { /* Optional. */ }
  }
  renderUI();
  schedule();
}

function restart(score = 0,wins = 0) {
  round = createRound(score,wins);
  view?.clear();
  input.release();
  pending = {};
  renderUI();
}

async function prepare() {
  if (view) return true;
  if (failed) return false;
  load ??= import('./renderer.js').then(({ makeRenderer }) => {
    view = makeRenderer(canvas,reduced);
    view.adapt();
    view.draw(round,0);
    schedule();
    return true;
  }).catch(() => {
    failed = true;
    get('[data-fallback]').hidden = false;
    stage.hidden = true;
    Object.values(controls).forEach(button => { button.disabled = true; });
    return false;
  });
  return load;
}

let pausedFrom = 'play';
function togglePause() {
  if (mode === 'paused') {
    setMode(pausedFrom);
    canvas.focus({preventScroll:true});
    return true;
  }
  if (mode === 'demo' || mode === 'play') {
    pausedFrom = mode;
    setMode('paused');
    return true;
  }
  return false;
}

async function start() {
  if (['play','paused','end'].includes(mode) || !await prepare()) return;
  if (['play','paused','end'].includes(mode)) return;
  restart();
  setMode('play');
  if (!shown) stage.scrollIntoView({block:'nearest'});
  canvas.focus({preventScroll:true});
}

controls.start.addEventListener('click',start);
canvas.addEventListener('click',start);
canvas.addEventListener('keydown', event => {
  if ((event.key === 'Enter' || event.key === ' ') && ['ready','demo'].includes(mode)) {
    event.preventDefault();
    start();
  }
});
controls.pause.addEventListener('click',togglePause);
controls.retry.addEventListener('click',()=>{
  if (mode !== 'end' || lost) return;
  const victory = round.player.hp > 0;
  restart(victory ? round.score : 0,victory ? round.wins : 0);
  setMode('play');
  if (!shown) stage.scrollIntoView({block:'nearest'});
  canvas.focus({preventScroll:true});
});
controls.demo.addEventListener('click',()=>{
  if ((mode === 'play' || (mode === 'paused' && pausedFrom === 'play')) &&
      !confirm('현재 직접 대련을 종료하고 자동 시연으로 돌아갈까요?')) return;
  restart();
  setMode(reduced.matches ? 'ready' : 'demo');
  controls.start.focus({preventScroll:true});
});
controls.sound.addEventListener('click',async ()=>{
  const enabled = controls.sound.getAttribute('aria-pressed') === 'true';
  if (!enabled) {
    try {
      audio ??= new AudioContext();
      await audio.resume();
    } catch { return; }
  }
  controls.sound.setAttribute('aria-pressed',String(!enabled));
  controls.sound.textContent = enabled ? '소리 켜기' : '소리 끄기';
});

const observer = new IntersectionObserver(async ([entry]) => {
  shown = entry.isIntersecting && entry.intersectionRatio > .12;
  if (!shown) input.release();
  if (shown && await prepare()) {
    if (mode === 'ready' && !reduced.matches) setMode('demo');
    else view.draw(round,0);
  }
  schedule();
},{threshold:[0,.12,.3]});
observer.observe(stage);
document.addEventListener('visibilitychange',()=>{
  if (document.hidden) input.release();
  schedule();
});
reduced.addEventListener('change', () => {
  if (reduced.matches && mode === 'demo') setMode('ready');
  else if (!reduced.matches && shown && view && mode === 'ready') setMode('demo');
});
new ResizeObserver(()=>{
  if (!view || lost) return;
  view.adapt();
  if (shown) view.draw(round,0);
}).observe(canvas);
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  lost = true;
  input.release();
  renderUI();
  schedule();
});
canvas.addEventListener('webglcontextrestored', () => {
  lost = false;
  view?.adapt();
  if (shown) view?.draw(round,0);
  renderUI();
  schedule();
});
renderUI();
