import * as T from '../../vendor/three.module.min.js';
import { makeFighter } from './fighter.js';

export function makeRenderer(canvas, reduced) {
  const low = navigator.hardwareConcurrency <= 4 || matchMedia('(pointer: coarse)').matches;
  const renderer = new T.WebGLRenderer({ canvas, antialias: !low, alpha: true, powerPreference: 'low-power' });
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera();
  let ratio = 1;
  let lastWidth = 0;
  function frameCamera(halfWidth) {
    if (halfWidth === lastWidth) return;
    lastWidth = halfWidth;
    const halfHeight = halfWidth / ratio;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.near = .1;
    camera.far = 80;
    camera.updateProjectionMatrix();
  }
  const adapt = () => {
    ratio = canvas.clientWidth / Math.max(1,canvas.clientHeight);
    lastWidth = 0;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.15 : 1.65));
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  };

  const sky = new T.HemisphereLight(0xfff6df,0x57554c,2.0);
  scene.add(sky);
  const sun = new T.DirectionalLight(0xfff5dd,2.5);
  sun.position.set(-3,8,7);
  scene.add(sun);

  const wood = new T.MeshStandardMaterial({ color: 0x534b41, roughness: 1 });
  const edge = new T.MeshStandardMaterial({ color: 0x8b7c65, roughness: 1 });
  const plankMaterial = [0xaca18c,0xb5a892,0xa39782,0xb9ad98].map(color =>
    new T.MeshStandardMaterial({ color, roughness: 1 }));
  const box = new T.BoxGeometry(1,1,1);
  function block(x,y,z,sx,sy,sz,material) {
    const m = new T.Mesh(box,material);
    m.position.set(x,y,z);
    m.scale.set(sx,sy,sz);
    scene.add(m);
    return m;
  }
  block(0,-.15,0,15.65,.24,4.6,wood);
  for (let i=0;i<12;i++) block(0,-.033,-2.08+i*.38,15.6,.07,.367,plankMaterial[i%4]);
  block(0,-.10,2.2,15.9,.19,.17,edge);
  for (const side of [-1,1]) {
    block(7.4*side,1.17,-1.85,.26,2.7,.43,wood);
    block(7.4*side,2.63,-1.85,.47,.22,.67,edge);
    block(6.71*side,.5,-1.98,1.5,.13,.16,wood);
  }
  const player = makeFighter(scene,false);
  const enemy = makeFighter(scene,true);

  const texture = new T.TextureLoader().load(new URL('../../assets/ink-dojo/brush.webp',import.meta.url).href);
  texture.colorSpace = T.SRGBColorSpace;
  const brush = new T.Sprite(new T.SpriteMaterial({ map:texture, transparent:true, depthWrite:false }));
  brush.visible = false;
  scene.add(brush);
  const count = low ? 24 : 54;
  const coords = new Float32Array(count*3).fill(100);
  const particleGeometry = new T.BufferGeometry();
  particleGeometry.setAttribute('position',new T.BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage));
  const ink = new T.Points(particleGeometry,new T.PointsMaterial({ color:0x26201a,size: .073 }));
  ink.frustumCulled = false;
  scene.add(ink);
  const drops = Array.from({length:count},()=>({x:0,y:0,z:0,vx:0,vy:0,life:0}));
  let slot = 0;
  let flash = 0;
  let shake = 0;
  let frameCount = 0;
  let delayed = 0;
  let lowered = low;

  function burst(hit) {
    flash = .23;
    shake = reduced.matches ? 0 : .12;
    brush.position.set(hit.x,hit.y,.65);
    brush.material.rotation = hit.direction * .37;
    for (let i=0;i<(hit.guard ? 5 : 12);i++) {
      const p = drops[slot++ % count];
      Object.assign(p,{x:hit.x,y:hit.y,z:.5+Math.random()*.9,
        vx:hit.direction*(.6+Math.random()*2.6),vy:Math.random()*3.1,life:.21+Math.random()*.39});
    }
  }

  function clear() {
    drops.forEach(p => {p.life=0;});
    brush.visible = false;
    flash = shake = 0;
  }

  function draw(round,dt) {
    if (!lowered && dt > .03) delayed++;
    if (!lowered && ++frameCount % 90 === 0) {
      if (delayed > 35) {
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1,1));
        lowered = true;
      }
      delayed = 0;
    }
    flash = Math.max(0,flash-dt);
    shake = Math.max(0,shake-dt);
    player(round.player);
    enemy(round.enemy);
    brush.visible = flash > 0;
    brush.scale.setScalar(2.55 + (.23-flash)*2.1);
    brush.material.opacity = Math.min(1,flash*6);
    drops.forEach((p,i)=>{
      p.life -= dt;
      p.x += p.vx*dt;
      p.y += p.vy*dt;
      p.vy -= 7*dt;
      coords[i*3] = p.life > 0 ? p.x : 100;
      coords[i*3+1] = p.y;
      coords[i*3+2] = p.z;
    });
    particleGeometry.attributes.position.needsUpdate = true;
    const sway = shake ? Math.sin(shake*460)*shake*.6 : 0;
    const compact = ratio < 1.8;
    const midpoint = compact ? (round.player.x + round.enemy.x)*.5 : 0;
    const span = compact ? Math.abs(round.player.x - round.enemy.x)*.5 + 1.4 : 8;
    frameCamera(Math.max(compact ? 4.15 : 8,span,ratio*2.8));
    camera.position.set(midpoint + sway,4.2,13);
    camera.lookAt(midpoint,1,0);
    renderer.render(scene,camera);
  }

  return { adapt, draw, burst, clear };
}
