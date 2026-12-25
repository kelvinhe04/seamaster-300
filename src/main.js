import './style.css';
import gsap from 'gsap';
import Lenis from 'lenis';
import { Color } from 'three';
import { createStage } from './stage.js';
import { createStory, freshState, newSea, seaAt, view } from './story.js';
import { createLabels } from './labels.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ramp = (x, a, b) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const deg = Math.PI / 180;

history.scrollRestoration = 'manual';
scrollTo(0, 0);

// ---- Carga: el bisel se completa minuto a minuto -------------------------------
const marks = $('#loaderMarks');
for (let i = 1; i < 60; i++) {
  const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  l.setAttribute('y1', i % 5 ? -47 : -56); l.setAttribute('y2', i % 5 ? -46.9 : -46);
  l.setAttribute('transform', `rotate(${i * 6})`);
  marks.append(l);
}
const progress = (p) => [...marks.children].forEach((l, i) => l.classList.toggle('on', i < p * 59));

const S = freshState(), sea = newSea(), nightSea = newSea();
seaAt(300, nightSea);
const DAY = new Color('#e9f3f0'), DUSK = new Color('#0a1c2b');
let bezelTo = 0; // minutos que el visitante ha girado el bisel
const ui = { intro: 1, explode: 0, dark: 0, lamp: 1, bezel: 0 };
const orbit = { az: 0, el: 0, va: 0, ve: 0, drag: false };
const rotor = { a: 0, v: 0 };
let reserve = 18;

// ---- Secciones y barra de scroll ----------------------------------------------------
const sections = $$('#track > section').map((el) => ({ id: el.id, el, panel: $('.panel', el), len: parseFloat(el.style.getPropertyValue('--len')) }));
const nav = $('#nav'), needle = $('#needle');
for (const s of sections) {
  const a = document.createElement('a');
  a.href = `#${s.id}`;
  a.innerHTML = `<span>${s.el.dataset.title}</span>`;
  a.setAttribute('aria-label', s.el.dataset.title);
  nav.append(a);
  s.link = a;
}

let stage, story, labels, unit = 1, start = {}, portrait = false, footerTop = 1e9;
let maxY = 1, railH = 1;
const REST = { superficie: 0, zafiro: 0.4, bisel: 0.35, olas: 0.6, helio: 0.7, calibre: 0.8, despiece: 1.3 }; // donde se para cada etapa
function measure() {
  unit = sections[0].el.offsetHeight / sections[0].len;
  const top = $('#track').offsetTop;
  for (const s of sections) start[s.id] = s.start = (s.el.offsetTop - top) / unit;
  footerTop = $('footer').offsetTop / unit;
  maxY = Math.max(1, html.scrollHeight - innerHeight);
  railH = nav.clientHeight;
  for (const s of sections) s.link.style.top = `${(((s.start + (REST[s.id] ?? 0.2)) * unit) / maxY) * 100}%`;
  portrait = innerWidth / innerHeight < 0.86;
  view.low = portrait && unit < 720;
  html.classList.toggle('low', view.low);
  stage.resize();
  story = createStory({ start, portrait, aspect: innerWidth / innerHeight, balance: stage.watch.node.mv_balance.position });
}

// ---- Bucle -----------------------------------------------------------------------
const lenis = calm ? null : new Lenis({ lerp: 0.09, wheelMultiplier: 0.9, anchors: false });
let t = 0, lastT = 0, vel = 0, clockSec = -1, night = null, current = null, red = '', shown = {};
const put = (id, v) => { if (shown[id] !== v) { shown[id] = v; $(`#${id}`).textContent = v; } };
const RED = [224, 38, 45], DULL = [74, 104, 114];

function applyDom(tt) {
  const n = S.depth > 13 || ui.dark * ramp(tt, start.manos - 0.5, start.manos) > 0.5;
  if (n !== night) { night = n; html.classList.toggle('night', n); }
  put('depth', String(Math.round(S.depth)));
  // El rojo de la interfaz tambien se pierde con el agua
  const k = Math.exp(-S.depth / 16), c = `rgb(${RED.map((v, i) => Math.round(DULL[i] + (v - DULL[i]) * k)).join(' ')})`;
  if (c !== red) { red = c; html.style.setProperty('--red', c); }

  let cur = 0;
  sections.forEach((s, i) => {
    const u = tt - s.start;
    if (u >= -0.45) cur = i;
    const last = s.id === 'manos';
    const p = i === 0 ? 1 - ui.intro : clamp((u + 0.62) / 0.6);
    const o = last ? 1 : 1 - ramp(u, s.len - 1.02, s.len - 0.7);
    const on = p > 0 && o > 0.001;
    if (on !== s.on) { s.on = on; s.panel.style.visibility = on ? 'visible' : 'hidden'; }
    if (!on) return;
    s.panel.style.setProperty('--p', p.toFixed(4));
    s.panel.classList.toggle('wipe', p < 1);
    s.panel.style.opacity = o.toFixed(3);
  });
  if (sections[cur] !== current) {
    current?.link.removeAttribute('aria-current');
    current = sections[cur];
    current.link.setAttribute('aria-current', 'true');
  }
  const f = clamp((tt * unit) / maxY);
  needle.style.transform = `translate3d(0, ${(f * railH).toFixed(1)}px, 0)`;
  nav.style.setProperty('--f', `${(f * 100).toFixed(2)}%`);
  nav.classList.toggle('over', tt > footerTop - 0.55);
  put('stop', tt > footerTop - 0.3 ? 'Ficha' : current.el.dataset.title);
  put('stopDepth', `${Math.round(S.depth)} m`);
}

let mouseAt = -1e9;
function aimTorch(time) {
  // Sin raton, la linterna busca sola sobre el reloj
  if (time - mouseAt < 4 || (stage.pointer.seen && matchMedia('(pointer: fine)').matches)) return;
  // y a sesenta metros barre tambien la palabra, para que se vea el rojo
  const w = current?.id === 'olas' ? 0.5 + 0.5 * Math.sin(time * 0.55 - 1.2) : 0;
  const x = 0.5 + S.ox + Math.sin(time * 0.62) * (portrait ? 0.24 : 0.13), y = 0.5 + S.oy + Math.sin(time * 0.93 + 1) * (portrait ? 0.09 : 0.15);
  stage.torch.x = x + ((portrait ? 0.5 : 0.76) + Math.sin(time * 1.1) * 0.12 - x) * w;
  stage.torch.y = y + ((portrait ? 0.84 : 0.7) - y) * w;
}

function frame(time, deltaMs) {
  const dt = Math.min(0.1, deltaMs / 1000);
  lenis?.raf(time * 1000);
  const target = scrollY / unit;
  t += (target - t) * (calm ? 1 : 1 - Math.exp(-dt * 8));
  if (Math.abs(target - t) < 0.0004) t = target;
  vel += ((t - lastT) / Math.max(dt, 1e-3) - vel) * (1 - Math.exp(-dt * 6));
  lastT = t;

  story.sample(t, S);
  seaAt(S.depth, sea);
  const hands = ramp(t, start.manos - 0.45, start.manos);
  if (!orbit.drag) {
    orbit.az += orbit.va * dt; orbit.el += orbit.ve * dt;
    const f = Math.exp(-dt * 2.6);
    orbit.va *= f; orbit.ve *= f;
    if (hands === 0) orbit.az = orbit.el = 0;
  }
  orbit.el = clamp(orbit.el, -70, 62);
  const ex = ui.explode * hands;
  S.user = Math.max(ex, ui.intro * 0.62);
  S.uaz = orbit.az * hands + ex * 52 - ui.intro * 74;
  S.uel = orbit.el * hands + ex * 6 + ui.intro * 16;
  S.dist += ex * (portrait ? 22 : 19) + ui.intro * 13;
  S.line -= ui.intro * 0.62;
  // De perfil, el centro es el lazo entero y no la esfera
  const side = hands * (1 - ex) * (1 - Math.max(0, Math.cos((S.az + S.uaz) * deg) * Math.cos(S.uel * deg)));
  S.tz -= side * 2.3;
  S.dist += side * 2.5;
  S.par *= 1 - ex * 0.5;
  S.torch *= ui.lamp;
  if (hands === 0 && bezelTo) { gsap.killTweensOf(ui, 'bezel'); bezelTo = ui.bezel = 0; } // fuera de las manos, el triangulo a las 12
  S.bezel += ui.bezel * hands;
  const dark = ui.dark * hands;
  for (const k of ['top', 'bot', 'light']) sea[k].lerp(nightSea[k], dark);
  stage.water.W.uAir.value.lerpColors(DAY, DUSK, dark);
  if (dark > 0) {
    S.env += (0.09 - S.env) * dark; S.key += (0.1 - S.key) * dark; S.lume = Math.max(S.lume, dark);
    S.caus *= 1 - dark; S.rays *= 1 - dark;
  }

  // Rotor: un pendulo al que empujan el raton, el dedo y el scroll
  rotor.v += (-11 * Math.sin(rotor.a) - rotor.v * 0.75 + vel * 5) * dt;
  rotor.v = clamp(rotor.v, -26, 26);
  rotor.a += rotor.v * dt;
  if (t > start.calibre - 0.5 && t < start.despiece) reserve = Math.min(55, reserve + Math.abs(rotor.v) * dt * 0.55);
  put('reserve', String(Math.floor(reserve)));
  $('#reserveBar').style.transform = `scaleX(${(reserve / 55).toFixed(3)})`;

  const date = new Date();
  if (date.getSeconds() !== clockSec) { clockSec = date.getSeconds(); put('clock', date.toLocaleTimeString('es', { hour12: false })); }
  applyDom(t);
  if (t < footerTop) {
    if (S.say) stage.water.word(S.say);
    aimTorch(time);
    stage.frame(S, { time, dt, date, scroll: t, sea, swing: rotor.a, warp: clamp(Math.abs(vel) * 0.28, 0, 1) });
    labels(ramp(t, start.despiece + 0.35, start.despiece + 1.15) * (1 - ramp(t, start.despiece + 2.5, start.despiece + 2.85)), portrait);
  }
}

// ---- Interaccion ------------------------------------------------------------------
$('#lamp').addEventListener('click', (e) => {
  const off = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', off);
  e.currentTarget.textContent = off ? 'Encender la linterna' : 'Apagar la linterna';
  gsap.to(ui, { lamp: off ? 0 : 1, duration: calm ? 0 : 0.35, overwrite: 'auto' });
});
$('#explode').addEventListener('input', (e) => gsap.to(ui, { explode: e.target.value / 100, duration: 0.7, ease: 'power3.out', overwrite: 'auto' }));
$('#lights').addEventListener('click', (e) => {
  const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', on);
  e.currentTarget.textContent = on ? 'Hacer de día' : 'Hacer de noche';
  gsap.to(ui, { dark: on ? 1 : 0, duration: calm ? 0 : 1.4, ease: 'power2.inOut', overwrite: 'auto' });
  // El lumen solo se ve de frente
  if (on) { orbit.va = orbit.ve = 0; gsap.to(orbit, { az: Math.round(orbit.az / 360) * 360, el: 0, duration: calm ? 0 : 1.4, ease: 'power2.inOut', overwrite: 'auto' }); }
});
// Cinco minutos por giro, siempre hacia la izquierda, punto a punto
function turnBezel() {
  bezelTo -= 5;
  gsap.to(ui, { bezel: bezelTo, duration: calm ? 0 : 0.55, ease: 'steps(10)', overwrite: 'auto' });
}
$('#turn').addEventListener('click', turnBezel);

const goTo = (id) => {
  const s = sections.find((x) => x.id === id);
  if (!s) return;
  const y = (s.start + (REST[id] ?? 0.2)) * unit;
  if (lenis) lenis.scrollTo(y, { duration: clamp(Math.abs(y - scrollY) / unit / 4, 1.3, 3.6) }); else scrollTo(0, y);
};
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a) { e.preventDefault(); goTo(a.hash.slice(1)); }
});

// La barra se arrastra por la aguja o por cualquier punto del carril
nav.addEventListener('pointerdown', (e) => {
  if (!stage || e.button || e.target.closest('a')) return;
  const box = nav.getBoundingClientRect(), grip = needle.contains(e.target) ? e.clientY - box.top - clamp(scrollY / maxY) * railH : 0;
  const to = (ev) => { const y = clamp((ev.clientY - box.top - grip) / railH) * maxY; if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); };
  const end = () => { html.classList.remove('dragging'); nav.removeEventListener('pointermove', to); };
  e.preventDefault();
  nav.setPointerCapture(e.pointerId);
  html.classList.add('dragging');
  nav.addEventListener('pointermove', to);
  nav.addEventListener('pointerup', end, { once: true });
  nav.addEventListener('pointercancel', end, { once: true });
  to(e);
});

// El bisel del propio reloj tambien se puede tocar
const hub = {}, edge = {};
function onBezel(x, y) {
  if (current?.id !== 'manos' || S.user > 0.02 || Math.cos((S.az + S.uaz) * deg) * Math.cos((S.el + S.uel) * deg) < 0.6) return false;
  const g = stage.watch.group.insert;
  stage.project(g, 0, 0, 4.6, hub);
  const dx = x - hub.x, dy = hub.y - y, a = Math.atan2(dy, dx);
  for (const r of [15.4, 21]) {
    stage.project(g, Math.cos(a) * r, Math.sin(a) * r, 4.6, edge);
    const d = Math.hypot(edge.x - hub.x, edge.y - hub.y), m = Math.hypot(dx, dy);
    if (r < 16 ? m < d : m > d) return false;
  }
  return true;
}
const free = (e) => !e.target.closest('button, a, input, label, footer, nav');
let down = null;
addEventListener('pointerdown', (e) => {
  if (!stage || !free(e)) return;
  down = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, bezel: onBezel(e.clientX, e.clientY) };
  if (current?.id === 'manos') { gsap.killTweensOf(orbit); orbit.drag = true; orbit.va = orbit.ve = 0; }
});
let px = 0;
addEventListener('pointermove', (e) => {
  if (!stage) return;
  const now = performance.now() / 1000, mouse = e.pointerType === 'mouse';
  if (mouse && !calm) {
    stage.pointer.x = (e.clientX / innerWidth) * 2 - 1;
    stage.pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }
  if (mouse || down) {
    stage.pointer.seen = mouse;
    stage.torch.x = e.clientX / innerWidth;
    stage.torch.y = 1 - e.clientY / innerHeight;
    mouseAt = gsap.ticker.time;
    if (!calm && now - (px.t ?? 0) < 0.12) rotor.v += (e.clientX - px.x) * 0.021;
    px = { x: e.clientX, t: now };
  }
  if (orbit.drag && down) {
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    down.x = e.clientX; down.y = e.clientY;
    orbit.az -= dx * 0.32; orbit.el += dy * 0.26;
    orbit.va = -dx * 15; orbit.ve = dy * 11;
  } else if (mouse) {
    html.classList.toggle('on-bezel', free(e) && onBezel(e.clientX, e.clientY));
  }
});
const up = (e) => {
  if (down?.bezel && e.type === 'pointerup' && Math.hypot(e.clientX - down.x0, e.clientY - down.y0) < 7) { orbit.va = orbit.ve = 0; turnBezel(); }
  down = null; orbit.drag = false;
};
addEventListener('pointerup', up);
addEventListener('pointercancel', up);
$('#manos').addEventListener('keydown', (e) => {
  if (e.target.matches('input')) return;
  const k = { ArrowLeft: 12, ArrowRight: -12 }[e.key];
  if (k) orbit.va += k * 3;
});

// ---- Arranque ------------------------------------------------------------------------
async function boot() {
  const fonts = Promise.all([document.fonts.load('750 expanded 40px "Saira Variable"'), document.fonts.load('400 16px "Instrument Sans Variable"')]);
  stage = await createStage($('#stage'), { calm, onProgress: progress });
  labels = createLabels($('#labels'), stage);
  await fonts;
  measure();
  let w0 = innerWidth, timer;
  addEventListener('resize', () => {
    // En moviles la barra del navegador cambia el alto sin parar: solo cuenta el ancho
    const jump = innerWidth !== w0 || matchMedia('(pointer: fine)').matches;
    w0 = innerWidth;
    stage.resize();
    clearTimeout(timer);
    if (jump) timer = setTimeout(measure, 120);
  });
  await stage.compile();
  if (calm) ui.intro = 0;
  gsap.ticker.lagSmoothing(0);
  gsap.ticker.add(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    html.classList.remove('loading');
    if (!calm) gsap.to(ui, { intro: 0, duration: 3.2, ease: 'expo.inOut', delay: 0.05 });
  }));
  if (import.meta.env.DEV || location.hash === '#prueba') {
    window.reloj = { S, ui, stage, start, orbit, rotor, onBezel, get reserve() { return reserve; }, jump(x) { lenis?.scrollTo(x * unit, { immediate: true, force: true }); scrollTo(0, x * unit); t = x; lastT = x; } };
  }
}
boot().catch((err) => {
  console.error(err);
  html.classList.remove('loading');
  html.classList.add('flat');
  const p = document.createElement('p');
  p.className = 'nogl';
  p.textContent = 'Tu navegador no ha podido abrir la escena 3D. Activa la aceleración por hardware o prueba con otro navegador; el texto sigue aquí debajo.';
  document.body.prepend(p);
});
