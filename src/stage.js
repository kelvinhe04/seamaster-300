import { fitFor } from './story.js';
import * as THREE from 'three';
import { buildStudio } from './studio.js';
import { loadWatch, ZERO } from './watch.js';
import { U, buildWater, buildBubbles } from './water.js';

const { degToRad: rad, clamp, lerp } = THREE.MathUtils;

/** Escena, camara, luz, agua y texturas. No sabe nada del scroll: recibe un estado. */
export async function createStage(canvas, { onProgress, calm }) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(innerWidth, innerHeight) < 620;
  const hq = !(coarse || small);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0xe9f3f0, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.environment = buildStudio(renderer, hq ? 512 : 256);
  const camera = new THREE.PerspectiveCamera(26, 1, 0.12, 160);
  scene.add(camera);

  // ---- Texturas -------------------------------------------------------------
  // createImageBitmap descodifica fuera del hilo principal: sin tirones al bajar
  const bitmaps = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), hq ? 12 : 4);
  const load = async (name, { srgb = false, repeat = 0, channel = 0, nosm = false } = {}) => {
    const t = new THREE.Texture(await bitmaps.loadAsync(`tex/${name}${hq || nosm ? '' : '.sm'}.webp`));
    t.flipY = false;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = aniso;
    t.channel = channel;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
    t.needsUpdate = true;
    renderer.initTexture(t);
    return t;
  };
  const [watch, caustics] = await Promise.all([loadWatch({ load, hq, onProgress }), load('caustics', { repeat: 1, nosm: true })]);
  U.tCaus.value = caustics;
  scene.add(watch.root);

  const water = buildWater();
  scene.add(water.back, water.front);
  const bubbles = buildBubbles(calm ? 1 : hq ? 240 : 110);
  scene.add(bubbles.free, bubbles.jet);

  // ---- Luz principal, solidaria con la camara ---------------------------------
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(hq ? 2048 : 1024);
  key.shadow.radius = 5;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.012;
  const sc = key.shadow.camera;
  scene.add(key, key.target);

  // ---- Tamano y calidad adaptable ---------------------------------------------------
  let W = 1, H = 1, ratio = 1;
  const maxRatio = Math.min(devicePixelRatio || 1, hq ? 2 : 1.75);
  ratio = maxRatio;
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (w !== W || h !== H) water.resize(w, h);
    W = w; H = h;
    renderer.setPixelRatio(ratio);
    renderer.setSize(W, H, false);
    renderer.getDrawingBufferSize(U.uRes.value);
    bubbles.uniforms.px.value = ratio * (H / 800);
    camera.aspect = W / H;
  }
  resize();
  let slow = 0, fast = 0, avg = 16;
  function adapt(dt) {
    if (dt > 0.2) return; // pestana recien recuperada
    avg = lerp(avg, dt * 1000, 0.06);
    if (avg > 24) { slow++; fast = 0; } else if (avg < 13) { fast++; slow = 0; } else { slow = fast = 0; }
    if (slow > 40) {
      slow = 0;
      if (ratio > 0.85) { ratio = Math.max(0.85, ratio * 0.8); resize(); }
      avg = 16;
    }
    if (fast > 400 && ratio < maxRatio * 0.99) { fast = 0; ratio = Math.min(maxRatio, ratio * 1.12); resize(); }
  }

  const q = new THREE.Quaternion(), v = new THREE.Vector3(), T = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
  const torch = { x: 0.5, y: 0.5 };

  function place(S, dt) {
    const k = 1 - Math.exp(-dt * 3.2);
    pointer.sx += (pointer.x - pointer.sx) * k;
    pointer.sy += (pointer.y - pointer.sy) * k;
    const aspect = W / H;
    const fit = fitFor(aspect);
    const d = S.dist * fit;
    const az = rad(S.az + S.uaz + pointer.sx * S.par), el = rad(clamp(S.el + S.uel - pointer.sy * S.par * 0.7, -84, 84));
    T.set(S.tx, S.ty, S.tz);
    camera.position.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d).add(T);
    camera.up.set(0, 1, 0);
    camera.lookAt(T);
    camera.quaternion.multiply(q.setFromAxisAngle(Z, rad(S.roll)));
    camera.setViewOffset(W, H, -S.ox * W, S.oy * H, W, H);
    camera.updateMatrixWorld();
    scene.environmentRotation.setFromQuaternion(camera.quaternion);
    // Luz: arriba a la izquierda del espectador, por donde entra el sol
    v.set(-5.5, 8.5, 9).applyQuaternion(camera.quaternion);
    key.target.position.set(0, 0, S.full * -0.2);
    key.position.copy(v).multiplyScalar(1.6).add(key.target.position);
    const r = lerp(4.4 + Math.min(1, S.open) * 1.6 + Math.max(0, S.open - 1) * 2.4, 13, Math.max(S.full, S.user));
    if (sc.right !== r) {
      sc.left = sc.bottom = -r; sc.right = sc.top = r;
      sc.near = 1; sc.far = 46;
      sc.updateProjectionMatrix();
    }
  }

  const ndc = new THREE.Vector3();
  return {
    renderer, scene, camera, watch, water, pointer, torch, resize,
    get size() { return [W, H]; },
    get info() { return { ratio: +ratio.toFixed(2), avg: +avg.toFixed(1), hq, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }; },
    async compile() {
      watch.pose({ ...ZERO, z_back: -20, z_dial: 20 }, 0, true);
      await renderer.compileAsync(scene, camera);
    },
    /** Posicion en pantalla de un punto en mm dentro de un grupo */
    project(obj, x, y, z, out) {
      ndc.set(x, y, z);
      obj.localToWorld(ndc);
      ndc.project(camera);
      out.x = (ndc.x * 0.5 + 0.5) * W;
      out.y = (-ndc.y * 0.5 + 0.5) * H;
      out.z = ndc.z;
      return out;
    },
    frame(S, { time, dt, date, scroll, sea, swing, warp }) {
      place(S, dt);
      watch.pose(S, S.user, camera.position.z < 0.4);
      watch.hands(date, S);
      watch.gears(calm ? 0 : time, swing);
      watch.lume(S.lume);
      scene.environmentIntensity = S.env;
      key.intensity = S.key;

      // ---- Agua ------------------------------------------------------------------
      const w = water.W, tk = 1 - Math.exp(-dt * 7);
      U.uTime.value = calm ? 0 : time;
      U.uLine.value = S.line;
      U.uWater.value.copy(sea.light);
      U.uCaus.value = S.caus;
      U.uTorch.value.x += (torch.x - U.uTorch.value.x) * tk;
      U.uTorch.value.y += (torch.y - U.uTorch.value.y) * tk;
      U.uTorch.value.z = S.torch;
      U.uTorch.value.w = W / H < 1 ? 0.2 : 0.34;
      w.uTop.value.copy(sea.top);
      w.uBot.value.copy(sea.bot);
      w.uRays.value = S.rays;
      w.uWarp.value = warp;
      w.uWord.value = S.word;
      w.uWordPos.value.set(-pointer.sx * 0.012, S.wordY + pointer.sy * 0.01);
      w.uWordCol.value.copy(sea.word);
      w.uWordLit.value.copy(sea.lit);
      water.front.visible = S.line > -0.1 && S.line < 1.12;

      bubbles.uniforms.scroll.value = scroll;
      bubbles.uniforms.alpha.value = S.bub;
      bubbles.uniforms.snow.value = S.snow;
      bubbles.free.visible = S.bub > 0.01 && !calm;
      bubbles.jet.visible = S.jet > 0.01 && !calm;
      if (bubbles.jet.visible) {
        bubbles.jetU.alpha.value = S.jet;
        watch.node.valve.localToWorld(bubbles.jetU.from.value.set(21.2, 0, 0));
        bubbles.jetU.dir.value.set(Math.cos(rad(150)), Math.sin(rad(150)), 0).applyQuaternion(watch.root.quaternion);
      }
      renderer.render(scene, camera);
      if (!document.hidden) adapt(dt);
    },
  };
}
