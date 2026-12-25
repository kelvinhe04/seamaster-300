import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { wet } from './water.js';

const { degToRad: rad } = THREE.MathUtils;
const PITCH = 8.6;
const ROWS = 6;

// Grupos que se mueven juntos y su sitio (mm, eje del cristal) en el despiece.
export const PARTS = {
  crystal: { nodes: ['crystal', 'rehaut'], full: 100 },
  insert: { nodes: ['bezel_insert', 'bezel_pip'], full: 85 },
  ring: { nodes: ['bezel_ring'], full: 75 },
  second: { nodes: ['hand_second'], full: 64 },
  minute: { nodes: ['hand_minute'], full: 57 },
  hour: { nodes: ['hand_hour'], full: 50 },
  marks: { nodes: ['dial_metal', 'dial_lume'], full: 40 },
  dial: { nodes: ['dial'], full: 30 },
  date: { nodes: ['date_disc'], full: 22 },
  body: { nodes: ['case', 'crown', 'valve', 'mv_stem'], full: 0 },
  strap: { nodes: ['endlink_top', 'endlink_bottom', 'clasp', 'clasp_fork', 'clasp_blade'], full: 0 },
  holder: { nodes: ['mv_ring'], full: -15 },
  plate: { nodes: ['mv_plate'], full: -24 },
  train: { nodes: ['mv_barrel', 'mv_center_wheel', 'mv_third_wheel', 'mv_fourth_wheel', 'mv_escape_wheel'], full: -34 },
  bridge: { nodes: ['mv_bridge'], full: -43 },
  hair: { nodes: ['mv_hairspring'], full: -50 },
  balance: { nodes: ['mv_balance'], full: -55 },
  cock: { nodes: ['mv_cock'], full: -64 },
  winding: { nodes: ['mv_wind_pinion', 'mv_reverser_a', 'mv_reverser_b'], full: -71 },
  rotor: { nodes: ['mv_rotor'], full: -81 },
  back: { nodes: ['caseback', 'gasket'], full: -95 },
  window: { nodes: ['glass_back'], full: -107 },
};
const MOVEMENT = ['holder', 'plate', 'train', 'bridge', 'hair', 'balance', 'cock', 'winding', 'rotor'];
export const ZERO = Object.fromEntries([...Object.keys(PARTS).map((k) => [`z_${k}`, 0]), ...['full', 'crown', 'valve', 'lug', 'open', 'links', 'bezel', 'spin'].map((k) => [k, 0])]);

// Zafiro con antirreflejos: reflejos tenues y un canto azulado. La refraccion
// real de three.js emborrona la esfera, que es justo lo que hay que ver nitido.
function sapphire() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.02, ior: 1.77, transparent: true, depthWrite: false, envMapIntensity: 0.55 });
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.OneFactor;
  m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  wet(m);
  const wash = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    wash.call(m, sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float rimF = pow(1. - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 3.);
      vec3 gl = min(outgoingLight * vec3(.50, .56, .74), vec3(.42));
      gl_FragColor = vec4(gl + uWater * vec3(.50, .62, .72) * rimF * .22, rimF * .28 + dot(gl, vec3(.25)) + .008);`)
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  return m;
}

function materials(tex, hq) {
  const N = (t, s) => ({ normalMap: t, normalScale: new THREE.Vector2(s, -s) });
  const ao = { aoMap: tex.ao, aoMapIntensity: 1 };
  const metal = (o) => new THREE.MeshPhysicalMaterial({ metalness: 1, ...ao, ...o });
  const plain = (o) => new THREE.MeshPhysicalMaterial(o);
  const m = {
    steel_brushed: metal({ map: tex.tone, roughnessMap: tex.tone, color: 0xeeeef1, roughness: 0.4, anisotropy: hq ? 0.55 : 0, ...N(tex.brush, 0.7) }),
    steel_polished: metal({ color: 0xdedfe2, roughness: 0.07 }),
    steel_etched: metal({ map: tex.tone, color: 0xb6babf, roughness: 0.42, ...N(tex.brush, 0.3) }),
    steel_dark: metal({ map: tex.tone, color: 0xa4a6ab, roughness: 0.32, ...N(tex.brush, 0.5) }),
    rhodium: metal({ color: 0xe8e9ec, roughness: 0.13 }),
    bridge: metal({ map: tex.bridge, color: 0xe4e5e8, roughness: 0.25, ...N(tex.bridge_n, 0.9) }),
    rotor: metal({ map: tex.rotor, color: 0xe4e5e8, roughness: 0.25, ...N(tex.rotor_n, 0.9) }),
    perlage: metal({ color: 0xc4c5c9, roughness: 0.27, ...N(tex.perlage, 0.7) }),
    gold: metal({ color: 0xe2ad5c, roughness: 0.23 }),
    caseback: metal({ map: tex.caseback, color: 0xdadbde, roughness: 0.3, ...N(tex.caseback_n, 1.0) }),
    black: metal({ color: 0x3a3b40, roughness: 0.3 }),
    silicon: metal({ color: 0x46568c, roughness: 0.2 }),
    ruby: plain({ color: 0xa80f38, roughness: 0.06, clearcoat: 1, emissive: 0x3a0010, emissiveIntensity: 0.35 }),
    // Ceramica: negro profundo con brillo de espejo
    bezel: plain({ map: tex.bezel, roughness: 0.32, clearcoat: 0.55, clearcoatRoughness: 0.06, specularIntensity: 0.7 }),
    dial: plain({ map: tex.dial, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.08, specularIntensity: 0.8, ...ao }),
    groove: plain({ color: 0x626569, roughness: 0.85, specularIntensity: 0.4, ...ao }),
    date: plain({ map: tex.date, roughness: 0.6 }),
    red: plain({ color: 0xc4141b, roughness: 0.35, clearcoat: 0.4 }),
    rubber: plain({ color: 0x101112, roughness: 0.75 }),
    lume: plain({ color: 0xe6eee9, roughness: 0.75, emissive: 0x3fb4ff, emissiveIntensity: 0 }),
    lume_green: plain({ color: 0xe6eee6, roughness: 0.75, emissive: 0x4dff9a, emissiveIntensity: 0 }),
  };
  for (const k in m) wet(m[k]);
  m.sapphire = sapphire();
  for (const k in m) m[k].name = k;
  return m;
}

export async function loadWatch({ load, hq, onProgress }) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const jobs = {
    gltf: loader.loadAsync('watch.glb'),
    ...Object.fromEntries(['dial', 'bezel', 'date', 'caseback', 'bridge', 'rotor'].map((n) => [n, load(n, { srgb: true })])),
    ...Object.fromEntries(['caseback_n', 'bridge_n', 'rotor_n'].map((n) => [n, load(n)])),
    perlage: load('perlage_n', { nosm: true }),
    brush: load('brush_n', { repeat: 2.6, nosm: true }), tone: load('brush', { repeat: 2.6, nosm: true }), ao: load('ao', { channel: 1 }),
  };
  const keys = Object.keys(jobs);
  let done = 0;
  keys.forEach((k) => jobs[k].then(() => onProgress(++done / keys.length)));
  const tex = Object.fromEntries(await Promise.all(keys.map(async (k) => [k, await jobs[k]])));
  const { gltf } = tex;
  const mats = materials(tex, hq);

  const root = new THREE.Group();
  root.scale.setScalar(0.1);
  const node = {};
  // Piezas que no entraron en el atlas de oclusion: mismo metal, sin aoMap
  const bare = {};
  const NO_AO = /^(hand_|gasket|crown|valve|bezel_pip|date_disc|mv_(hairspring|barrel|stem|balance|wind_pinion|reverser_\w|\w+_wheel))/;
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    let m = mats[o.material.name] ?? mats.steel_polished;
    let top = o;
    while (top.parent !== gltf.scene) top = top.parent;
    if (top.name === 'clasp' && m === mats.steel_dark) m = mats.steel_etched; // fondo del grabado: apenas se distingue del cepillado
    if (m.aoMap && NO_AO.test(top.name)) {
      if (!bare[m.name]) { const c = m.clone(); c.aoMap = null; c.onBeforeCompile = m.onBeforeCompile; bare[m.name] = c; }
      m = bare[m.name];
    }
    o.material = m;
    o.castShadow = o.receiveShadow = m !== mats.sapphire;
  });
  for (const o of [...gltf.scene.children]) node[o.name] = o;

  const group = {};
  for (const [k, p] of Object.entries(PARTS)) {
    const g = new THREE.Group();
    g.name = k;
    for (const n of p.nodes) g.add(node[n]);
    root.add(g);
    group[k] = g;
  }

  // ---- Brazalete: eslabones y bandas articulados medio paso uno del otro -----------
  const rows = ['link_row', 'link_band'].map((name) => {
    const list = [];
    node[name].updateMatrixWorld(true);
    node[name].traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, ROWS * 2);
      im.userData.local = o.matrixWorld.clone();
      im.castShadow = im.receiveShadow = true;
      im.frustumCulled = false;
      list.push(im);
      group.strap.add(im);
    });
    return list;
  });
  // Todo ocurre en el plano (y, z). Cada mitad es una cadena que sale del asa y se curva;
  // la de las 12 lleva la tapa del cierre y la de las 6 acaba en la hoja central. Entre
  // las dos, la horquilla: los tres ejes nunca se separan mientras el cierre se abre.
  const N0 = { y: 25.95, z: -1.8 };
  const L = ROWS * PITCH, A0 = rad(20), STEPS = 48;
  const CLASP = 13.4, RISE = 2.2; // centro de la tapa desde el ultimo eslabon, y cuanto lo monta
  const axis = (y) => ({ y, z: -0.85 - 2 * (y / 15) ** 2 }); // ejes en coordenadas de la tapa: blender/watch.py
  const H1 = axis(12.6), H2 = axis(-12.2), H3 = axis(14);
  const dist = (a, b) => Math.hypot(b.y - a.y, b.z - a.z);
  const dir = (a, b) => Math.atan2(b.z - a.z, b.y - a.y);
  const FORK = dist(H1, H2), BLADE = dist(H2, H3);
  const SHUT = Math.acos((FORK ** 2 + dist(H1, H3) ** 2 - BLADE ** 2) / (2 * FORK * dist(H1, H3))), WIDE = rad(52);
  const heading = (s, p) => A0 + (Math.PI - A0) * Math.min(1, s / L) ** p;
  /** Punto (u a lo largo, n hacia fuera) visto desde un marco {y, z, a} */
  const local = (f, u, n) => ({ y: f.y + Math.cos(f.a) * u + Math.sin(f.a) * n, z: f.z - Math.sin(f.a) * u + Math.cos(f.a) * n });
  function chain(p, loose, k, visit) {
    const ds = L / STEPS;
    let { y, z } = N0;
    for (let i = 0; i <= STEPS; i++) {
      visit?.(i, y, z, heading(i * ds, p) * loose);
      if (i === STEPS) break;
      const a = heading((i + 0.5) * ds, p) * loose;
      y += Math.cos(a) * ds * k; z -= Math.sin(a) * ds * k;
    }
    return { y, z, a: heading(L, p) * loose };
  }
  const solve = (f, lo, hi) => { for (let i = 0; i < 32; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
  const power = solve((p) => chain(p, 1, 1).y - CLASP, 0.3, 2.6); // forma del lazo que cierra justo en la tapa
  // Extremo de cada mitad: eje de la horquilla en la tapa y eje de la hoja en las 6
  const ends = (e) => {
    const six = local(e, CLASP - H3.y, H3.z + RISE);
    return [local(e, CLASP + H1.y, RISE + H1.z), { y: -six.y, z: six.z }];
  };
  const LOOSE = solve((w) => dist(...ends(chain(power, 1 - w, 1))) - gapFor(WIDE), 0, 0.6);
  /** Separacion entre los dos extremos cuando la horquilla forma un angulo q con ella */
  function gapFor(q) { return FORK * Math.cos(q) + Math.sqrt((FORK * Math.cos(q)) ** 2 + BLADE ** 2 - FORK ** 2); }

  const M = new THREE.Matrix4(), Mr = new THREE.Matrix4(), Ms = new THREE.Matrix4(), flip = new THREE.Matrix4().makeRotationZ(Math.PI);
  /** Coloca una pieza del cierre girada a, con su punto (u, n) en el sitio dado */
  const pin = (name, at, a, u, n) => {
    M.makeTranslation(0, at.y, at.z).multiply(Mr.makeRotationX(-a)).multiply(Ms.makeTranslation(0, -u, -n));
    M.decompose(node[name].position, node[name].quaternion, node[name].scale);
  };
  const wrap = (a, from) => from + ((((a - from) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
  let lastPose = '';
  /** open: 0 cerrado, 1 cierre desplegado con el lazo entero, 2 brazalete estirado para el despiece */
  function bracelet(open, spread) {
    const key = `${open.toFixed(4)}|${spread.toFixed(3)}`;
    if (key === lastPose) return;
    lastPose = key;
    const latch = Math.min(1, open), flat = Math.max(0, open - 1), gap = spread * flat;
    const k = (PITCH + gap) / PITCH;
    // El angulo de la horquilla manda; el lazo se afloja lo justo para que todo siga unido
    const q = SHUT + (WIDE - SHUT) * latch;
    const loose = latch === 0 ? 0 : latch === 1 ? LOOSE : solve((w) => dist(...ends(chain(power, 1 - w, 1))) - gapFor(q), 0, LOOSE);
    const keep = (1 - loose) * (1 - flat);
    let end;
    for (const side of [1, -1]) {
      const first = side > 0 ? 0 : ROWS;
      end = chain(power, keep, k, (i, y, z, a) => {
        const half = (i * ROWS * 2) / STEPS; // en medios eslabones
        if (!i || !Number.isInteger(half)) return;
        const odd = half % 2, n = odd ? (half - 1) / 2 : half / 2 - 1;
        M.makeTranslation(0, y, z).multiply(Mr.makeRotationX(-a)).multiply(Ms.makeScale(1 - (0.12 * i) / STEPS, 1, 1));
        if (half === ROWS * 2) M.multiply(Ms.makeTranslation(0, -PITCH / 4, 0)).multiply(Ms.makeScale(1, 0.5, 1)); // la ultima banda acaba en la tapa
        if (side < 0) M.premultiply(flip);
        for (const im of rows[odd ? 0 : 1]) im.setMatrixAt(first + n, Mr.multiplyMatrices(M, im.userData.local));
      });
    }
    for (const list of rows) for (const im of list) im.instanceMatrix.needsUpdate = true;

    // Con el lazo entero, dos barras y dos extremos: el codo cae hacia dentro
    const whole = chain(power, 1 - loose, 1);
    const [h1, h3] = ends(whole);
    const base = dir(h1, h3), elbow = { y: h1.y + Math.cos(base - q) * FORK, z: h1.z + Math.sin(base - q) * FORK };
    let af = wrap(dir(H1, H2) - dir(h1, elbow) - whole.a, -2 * Math.PI + 0.4); // giro respecto a la tapa: de 0 a -180
    let ab = wrap(dir(H2, H3) - dir(elbow, h3) - whole.a - af, -0.4); // y respecto a la horquilla: de 0 a 180
    af += (-Math.PI - af) * flat;
    ab += (Math.PI - ab) * flat;
    const lid = local(end, CLASP + gap * 2.6, RISE);
    pin('clasp', lid, end.a, 0, 0);
    const f1 = local({ ...lid, a: end.a }, H1.y + gap * 1.5, H1.z);
    pin('clasp_fork', f1, end.a + af, H1.y, H1.z);
    const f2 = local({ ...f1, a: end.a + af }, H2.y - H1.y - gap * 1.5, H2.z - H1.z);
    pin('clasp_blade', f2, end.a + af + ab, H2.y, H2.z);
  }

  // ---- Halo del lumen: planos aditivos sobre indices y agujas ----------------------
  const glow = [];
  const gmap = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,.5)');
    r.addColorStop(0.35, 'rgba(255,255,255,.14)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const halos = [0x2f9dff, 0x3df58c].map((color) => new THREE.MeshBasicMaterial({ map: gmap, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, toneMapped: false }));
  const halo = (parent, m, x, y, w, h, z) => {
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), halos[m]);
    q.position.set(x, y, z);
    parent.add(q);
    glow.push(q);
  };
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6, big = i % 3 === 0;
    const r = i === 6 ? 12.8 : big ? 11.2 : 11.67;
    halo(node.dial_metal, 0, Math.sin(a) * r, Math.cos(a) * r, i % 6 === 3 ? 10 : 6.6, i === 0 ? 10 : 6.6, 2.5);
  }
  halo(node.hand_hour, 0, 0, 5.2, 5.4, 11, 2.9);
  halo(node.hand_minute, 1, 0, 7.4, 5.4, 16, 3.35);
  halo(node.hand_second, 0, 0, 9, 4, 4, 3.75);
  halo(node.bezel_pip, 1, 0, 18.2, 4.6, 4.6, 5.0);

  const turn = (n, deg) => { node[n].rotation.z = -rad(deg); };

  return {
    root, node, group, mats, bracelet,
    /** S: estado de la historia. user: 0..1 del control manual. behind: la camara esta detras */
    pose(S, user, behind) {
      // A mano, el brazalete se abre primero: si no, el fondo saldria a traves del cierre
      const late = Math.max(0, (user - 0.3) / 0.7);
      for (const k in PARTS) {
        const z = S[`z_${k}`] + (PARTS[k].full - S[`z_${k}`]) * Math.max(S.full, PARTS[k].full < 0 ? late : user);
        group[k].position.z = z;
        group[k].visible = Math.abs(z) < 330; // fuera de escena
      }
      const inside = behind || Math.abs(group.back.position.z) > 0.4 || Math.abs(group.dial.position.z) > 0.6 || Math.abs(group.body.position.z) > 1;
      for (const k of MOVEMENT) group[k].visible &&= inside;
      const e = Math.max(S.full * 0.8, user * 0.8);
      const cr = Math.max(S.crown, e) * 13;
      node.crown.position.x = cr;
      node.crown.rotation.x = cr * 0.5;
      node.mv_stem.position.x = cr;
      // La valvula sale por su propio eje, a las 10, desenroscandose
      const vo = Math.max(S.valve * 0.32, e) * 13;
      node.valve.position.set(Math.cos(rad(150)) * vo, Math.sin(rad(150)) * vo, -1.25);
      node.valve.rotation.set(vo * 1.51, 0, rad(150), 'ZYX');
      node.caseback.rotation.z = -Math.max(-60, group.back.position.z) * 0.035;
      node.gasket.position.z = Math.min(12, -group.back.position.z * 0.1);
      const el = Math.max(S.lug, e * 0.35);
      node.endlink_top.position.y = el * 6;
      node.endlink_bottom.position.y = -el * 6;
      for (const n of ['bezel_ring', 'bezel_insert', 'bezel_pip']) turn(n, S.bezel * 6);
      bracelet(Math.max(S.open, Math.min(2, user * 4)), Math.max(S.links, user * 0.25) * 4);
      root.rotation.z = rad(S.spin);
    },
    hands(date, S) {
      const beat = 7; // siete saltos por segundo
      const sec = date.getSeconds() + Math.floor((date.getMilliseconds() / 1000) * beat) / beat;
      const min = date.getMinutes() + sec / 60;
      const hr = (date.getHours() % 12) + min / 60;
      const k = S.diveOn, dive = 45 + S.dive;
      const near = (a, b, m) => a + (((b - a) % m) + m * 1.5) % m - m / 2; // por el camino corto
      const m0 = min * 6, h0 = hr * 30;
      turn('hand_minute', m0 + (near(m0, dive * 6, 360) - m0) * k);
      turn('hand_hour', h0 + (near(h0, (10 + dive / 60) * 30, 360) - h0) * k);
      turn('hand_second', sec * 6);
      // El dia 1 esta dibujado abajo y los demas hacia la izquierda
      turn('date_disc', ((date.getDate() - 1) * 360) / 31);
      return m0 + (near(m0, dive * 6, 360) - m0) * k;
    },
    gears(t, swing) {
      if (!group.train.visible) return;
      const beat = Math.floor(t * 7) + Math.min(1, ((t * 7) % 1) * 4);
      const s = beat / 7;
      node.mv_balance.rotation.z = Math.sin(t * Math.PI * 7) * 2.4;
      const breathe = 1 + Math.sin(t * Math.PI * 7) * 0.055;
      node.mv_hairspring.scale.set(breathe, breathe, 1);
      node.mv_hairspring.rotation.z = node.mv_balance.rotation.z * 0.22;
      node.mv_escape_wheel.rotation.z = -s * 0.785;
      node.mv_fourth_wheel.rotation.z = s * (Math.PI / 30);
      node.mv_third_wheel.rotation.z = -s * 0.014;
      node.mv_center_wheel.rotation.z = s * (Math.PI / 1800);
      node.mv_rotor.rotation.z = swing;
      node.mv_wind_pinion.rotation.z = swing;
      node.mv_reverser_a.rotation.z = (-swing * 30) / 48;
      node.mv_reverser_b.rotation.z = (swing * 30) / 36;
      node.mv_barrel.rotation.z = Math.abs(swing) * 0.01;
    },
    lume(v) {
      mats.lume.emissiveIntensity = v * 1.25;
      mats.lume_green.emissiveIntensity = v * 1.1;
      for (const m of halos) m.opacity = v * 0.9;
      for (const q of glow) q.visible = v > 0.01;
    },
  };
}
