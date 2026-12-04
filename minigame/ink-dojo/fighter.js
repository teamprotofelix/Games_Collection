import * as T from '../../vendor/three.module.min.js';
import { duration } from './world.js';

const segment = new T.CapsuleGeometry(1, 1, 3, 7);
const sphere = new T.SphereGeometry(1, 13, 9);
const cloth = new T.CylinderGeometry(.69, 1, 1, 14);
const pi = Math.PI;

export function makeFighter(scene, rival) {
  const root = new T.Group();
  const body = new T.Group();
  root.add(body);
  scene.add(root);
  const fabric = new T.MeshStandardMaterial({ color: rival ? 0x666359 : 0x2a2927, roughness: .93 });
  const edge = new T.MeshStandardMaterial({ color: rival ? 0xd4cfbd : 0x5b554a, roughness: .9 });
  const skin = new T.MeshStandardMaterial({ color: rival ? 0xdad0b8 : 0xe2d7bc, roughness: 1 });
  const ink = new T.MeshStandardMaterial({ color: 0x1c1a17, roughness: .87 });

  function mesh(geometry, material, parent, x, y, z, sx, sy, sz) {
    const object = new T.Mesh(geometry, material);
    object.position.set(x,y,z);
    object.scale.set(sx,sy,sz);
    parent.add(object);
    return object;
  }

  const torso = mesh(cloth, fabric, body, 0,1.40,0, .40,.72,.28);
  mesh(cloth, edge, body, 0,1.10,0, .43,.09,.31);
  const head = new T.Group();
  head.position.set(0,1.92,0);
  body.add(head);
  mesh(sphere, skin, head, 0,0,0, .21,.24,.20);
  mesh(sphere, ink, head, -.018,.105,-.035, .226,.16,.198);
  mesh(sphere, ink, head, -.07,.25,-.075, .103,.101,.097);
  mesh(sphere, edge, head, .012,.042,0, .22,.058,.204);
  mesh(sphere, ink, head, .112,.018,.157, .071,.019,.029);
  mesh(sphere, ink, head, .112,.018,-.157, .071,.019,.029);
  mesh(sphere, skin, head, .192,-.022,0, .064,.071,.061);

  function limb(z, isArm) {
    const upper = new T.Group();
    const lower = new T.Group();
    const length = isArm ? .38 : .50;
    upper.position.set(isArm ? .022 : -.04, isArm ? 1.63 : 1.08,z);
    lower.position.y = -length;
    body.add(upper);
    upper.add(lower);
    mesh(segment, fabric, upper,0,-length*.46,0,isArm?.129:.157,length*.34,isArm?.12:.147);
    mesh(segment, isArm ? edge : fabric, lower,0,-length*.46,0,isArm?.103:.127,length*.34,isArm?.10:.118);
    mesh(sphere, isArm ? skin : ink, lower, isArm ? .025 : .073, -length,0,
         isArm ? .12 : .19,.105,.105);
    return [upper,lower];
  }
  const arms = [limb(.245,true),limb(-.245,true)];
  const legs = [limb(.155,false),limb(-.155,false)];
  const shadow = mesh(new T.CircleGeometry(1,28),new T.MeshBasicMaterial({
    color: 0x29241e, transparent:true, opacity:.19, depthWrite:false,
  }),scene,0,.017,0,.59,.27,1);
  shadow.rotation.x = -pi/2;

  return f => {
    const t = f.time;
    const progress = t / duration(f.state);
    const strides = f.state === 'run' ? .95 : .53;
    const walk = f.state === 'walk' || f.state === 'run';
    const pulse = Math.sin(f.pace)*strides;
    const hit = f.state === 'hit';
    const heavy = f.state === 'heavy';
    const evade = f.state === 'evade';
    const down = f.state === 'down';
    const hurt = f.state === 'hurt';
    const jump = f.state === 'jump';
    const guard = f.guard;
    const reach = hit || heavy ? Math.max(0,Math.sin(pi * Math.min(1,progress))) : 0;
    root.position.set(f.x, f.y, f.rival ? -.10 : .10);
    root.rotation.y = f.direction === 1 ? -.08 : pi+.08;
    body.position.y = down ? Math.max(.06,1.13-Math.min(1,t*4)*1.06) :
      evade ? -.64*Math.sin(progress*pi) : .026*Math.sin(t*4) + (walk ? Math.abs(pulse)*.055 : 0);
    body.rotation.z = down ? Math.min(1,t*4)*1.50 : evade ? -.65*Math.sin(progress*pi) :
      hurt ? .23*Math.sin(progress*pi) : (reach ? -.25*reach : walk ? -.08 : 0);
    torso.rotation.y = reach*.27;
    head.rotation.z = hurt ? .18 : Math.sin(t*2)*.025;
    arms.forEach(([upper,lower], index) => {
      const lead = index === (f.direction === 1 ? 0 : 1);
      upper.rotation.z = hit && lead ? .5 + reach*1.02 :
        heavy ? .86 + reach*.43 : guard ? 1.18 : evade ? 1.07 :
        .36 + (walk ? pulse*(index ? 1 : -1)*.44 : .08*Math.sin(t*3));
      upper.rotation.x = index ? -.16 : .16;
      lower.rotation.z = hit && lead ? .92*(1-reach) : guard ? 1.19 : .85;
    });
    legs.forEach(([upper,lower], index) => {
      const lead = index === (f.direction === 1 ? 0 : 1);
      upper.rotation.z = heavy && lead ? -.1 + reach*1.75 : evade ? (lead ? .91 : -.57) :
        jump ? (lead ? .57 : -.34) : walk ? (index ? -pulse : pulse) : (lead ? .19 : -.22);
      lower.rotation.z = heavy && lead ? -.54*(1-reach) : evade ? -.76 : jump ? -.81 :
        walk ? -Math.max(0,index ? pulse : -pulse)*.69 : -.18;
    });
    shadow.position.x = f.x;
    shadow.position.z = root.position.z;
    shadow.material.opacity = .19 / (1+f.y);
  };
}
