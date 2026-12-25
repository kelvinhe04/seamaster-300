import * as THREE from 'three';

// El agua: un fondo a pantalla completa con las palabras dentro, una lamina
// por delante del reloj con la linea de flotacion, y el tinte que comparten
// todos los materiales. Todo mira los mismos uniforms.
export const U = {
  uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
  uLine: { value: 0.4 }, uAmp: { value: 1 }, // altura del agua en pantalla, 0 abajo
  uWater: { value: new THREE.Color(1, 1, 1) }, // luz que queda a esta profundidad
  uTorch: { value: new THREE.Vector4(0.5, 0.5, 0, 0.3) }, // x, y, fuerza, radio
  uCaus: { value: 0 }, tCaus: { value: null },
};

export const GLSL = /* glsl */ `
  uniform float uTime, uLine, uAmp, uCaus; uniform vec2 uRes; uniform vec3 uWater; uniform vec4 uTorch; uniform sampler2D tCaus;
  float waterLine(float x) {
    float a = x * uRes.x / uRes.y;
    return uLine + uAmp * (.0085 * sin(a * 5.1 + uTime * .9) + .0050 * sin(a * 11.7 - uTime * 1.35) + .0022 * sin(a * 27. + uTime * 2.1));
  }
  float torchAt(vec2 uv) {
    vec2 d = (uv - uTorch.xy) * vec2(uRes.x / uRes.y, 1.);
    return uTorch.z * smoothstep(uTorch.w, uTorch.w * .28, length(d));
  }
  float caustic(vec2 p) {
    return min(texture2D(tCaus, p + vec2(uTime * .021, uTime * .013)).r, texture2D(tCaus, p * 1.27 + vec2(-uTime * .017, uTime * .019)).r) * 2.6;
  }
`;

/** Tine un material con el color del agua; la linterna devuelve el blanco. */
export function wet(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL}`)
      .replace('#include <opaque_fragment>', `{
        vec2 wuv = gl_FragCoord.xy / uRes;
        float under = smoothstep(.0015, -.0015, wuv.y - waterLine(wuv.x));
        float lamp = torchAt(wuv);
        vec3 tint = mix(uWater, vec3(1.), min(lamp, 1.)) * (1. + lamp * .85);
        if (uCaus > .01) tint *= 1. + uCaus * caustic(vViewPosition.xy * vec2(.085, .085) + vViewPosition.z * .02);
        outgoingLight = (outgoingLight - totalEmissiveRadiance) * mix(vec3(1.), tint, under) + totalEmissiveRadiance;
      }
      #include <opaque_fragment>`);
    prev?.call(m, sh, r);
  };
  return m;
}

const quad = (fragmentShader, uniforms, extra = {}) => {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...U, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 uv0; void main(){ uv0 = uv; gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader, ...extra,
  }));
  mesh.frustumCulled = false;
  return mesh;
};

export function buildWater() {
  const W = {
    tWord: { value: null }, uWord: { value: 0 }, uWordPos: { value: new THREE.Vector2() }, uWordCol: { value: new THREE.Color(1, 1, 1) }, uWordLit: { value: new THREE.Color(1, 1, 1) },
    uTop: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uRays: { value: 0 }, uWarp: { value: 0 }, uAir: { value: new THREE.Color('#e9f3f0') },
  };
  const back = quad(/* glsl */ `
    varying vec2 uv0; ${GLSL}
    uniform sampler2D tWord; uniform float uWord, uRays, uWarp; uniform vec2 uWordPos; uniform vec3 uWordCol, uWordLit, uTop, uBot, uAir;
    float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
    void main() {
      vec2 uv = uv0; float asp = uRes.x / uRes.y;
      float wl = waterLine(uv.x), d = wl - uv.y, under = smoothstep(-.0012, .0012, d);
      // Refraccion: fuerte junto a la superficie, y mas cuanto mas deprisa se baja
      float near = exp(-max(d, 0.) * 9.);
      vec2 q = vec2(uv.x * asp, uv.y);
      vec2 bend = vec2(sin(q.y * 31. + uTime * 1.5 + sin(q.x * 7. + uTime * .6) * 1.6), cos(q.x * 17. - uTime * 1.1 + q.y * 9.));
      bend *= under * (.0026 + near * .011 + uWarp * .012);
      // Cielo: papel claro con un resplandor suave sobre el agua
      vec3 air = uAir * mix(.965, 1.02, smoothstep(wl, 1., uv.y));
      vec3 sea = mix(uBot, uTop, pow(clamp(uv.y / max(wl, .001) , 0., 1.), 1.35));
      // Rayos que nacen de un punto por encima de la pantalla
      vec2 s = vec2((uv.x - .34) * asp, 1.45 - uv.y);
      float ang = atan(s.x, s.y);
      float ray = sin(ang * 23. + uTime * .21) * .5 + sin(ang * 41. - uTime * .33) * .3 + sin(ang * 67. + uTime * .17) * .2;
      sea += uTop * uRays * smoothstep(.0, 1., ray) * smoothstep(1.9, .35, length(s)) * .55;
      sea += uTop * uCaus * caustic(vec2(q.x * .62, q.y * 1.05) + bend * 2.) * (.10 + near * .5);
      vec3 col = mix(air, sea, under);
      float lamp = torchAt(uv) * under;
      col += (uTop * 1.6 + vec3(.012, .03, .036)) * lamp * lamp * .8;
      // Palabra
      if (uWord > .001) {
        float w = texture2D(tWord, uv - uWordPos + bend).r * uWord;
        vec3 wc = mix(uWordCol, uWordLit, min(lamp * 1.25, 1.));
        wc *= mix(1., .9 + .25 * caustic(vec2(q.x * .62, q.y * 1.05)), under * min(uCaus, 1.));
        col = mix(col, wc, w);
      }
      col += (hash(gl_FragCoord.xy) - .5) / 200.;
      gl_FragColor = linearToOutputTexel(vec4(max(col, 0.), 1.));
    }`, W);
  back.renderOrder = -100;

  // Lamina delantera: solo existe mientras se ve la superficie
  const front = quad(/* glsl */ `
    varying vec2 uv0; ${GLSL}
    uniform vec3 uTop;
    void main() {
      float wl = waterLine(uv0.x), d = wl - uv0.y, px = 1. / uRes.y;
      float under = smoothstep(0., px * 1.5, d);
      float lip = smoothstep(px * 5., 0., abs(d - px * 2.));
      float band = under * exp(-d * 26.);
      vec3 c = mix(uTop * 1.05, vec3(.93, 1., .985), clamp(lip + band * .55, 0., 1.));
      float a = under * (.13 + band * .5) + lip * .75;
      gl_FragColor = linearToOutputTexel(vec4(c, min(a, .92)));
    }`, { uTop: W.uTop }, { transparent: true });
  front.renderOrder = 100;

  // ---- Palabras: un lienzo del tamano de la pantalla que se repinta al cambiar -----
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d', { willReadFrequently: false });
  const tex = new THREE.CanvasTexture(canvas);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  W.tWord.value = tex;
  let key = '';
  function resize(w, h) {
    const k = 2048 / Math.max(w, h);
    canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
    tex.dispose();
    key = '';
  }
  /** spec: { id, lines: [[texto, alineacion, x, y, tam]] } en fracciones de pantalla; tam sobre el alto */
  function word(spec) {
    const k = spec.id + spec.lines.map((l) => l.join()).join('|');
    if (k === key) return;
    key = k;
    const { width: w, height: h } = canvas;
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff';
    g.textBaseline = 'alphabetic';
    for (const [text, align, x, y, size, max = 2] of spec.lines) {
      let px = size * h;
      g.font = `750 expanded ${px}px "Saira Variable"`;
      g.letterSpacing = `${-px * 0.02}px`;
      const wide = g.measureText(text).width;
      if (wide > max * w) { px *= (max * w) / wide; g.font = `750 expanded ${px}px "Saira Variable"`; g.letterSpacing = `${-px * 0.02}px`; }
      g.textAlign = align;
      g.fillText(text, x * w, (1 - y) * h + px * 0.35);
    }
    tex.needsUpdate = true;
  }
  return { back, front, W, resize, word };
}

/** Burbujas cerca de la superficie, nieve marina en el fondo. */
export function buildBubbles(n) {
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos.set([(Math.random() - 0.5) * 26, (Math.random() - 0.5) * 16, -13 + Math.random() * 24], i * 3);
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const uniforms = { ...U, scroll: { value: 0 }, px: { value: 1 }, alpha: { value: 0 }, snow: { value: 0 }, jet: { value: 0 }, from: { value: new THREE.Vector3() }, dir: { value: new THREE.Vector3(-1, 0.4, 0) } };
  const frag = /* glsl */ `
    ${GLSL} uniform float alpha, snow; varying float a, s;
    void main() {
      vec2 p = gl_PointCoord - .5; float r = length(p) * 2.;
      vec2 uv = gl_FragCoord.xy / uRes;
      if (r > 1. || uv.y > waterLine(uv.x) - .004) discard;
      float ring = smoothstep(.62, .92, r) * smoothstep(1., .93, r);
      float glint = smoothstep(.26, .0, length(p - vec2(-.17, -.19)));
      float bub = ring * .55 + glint * .9 + .05;
      float flake = smoothstep(1., .1, r) * .55;
      float lamp = torchAt(uv);
      vec3 c = mix(mix(vec3(.9, 1., .99), uWater * 1.5, clamp(snow, 0., 1.)), vec3(1.), min(lamp, 1.));
      gl_FragColor = linearToOutputTexel(vec4(c, mix(bub, flake * (.35 + lamp * 1.4), snow) * a * alpha));
    }`;
  const free = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, fragmentShader: frag,
    vertexShader: /* glsl */ `attribute float seed; uniform float uTime, scroll, px, snow; varying float a, s;
      void main(){ vec3 p = position; s = seed;
        float up = mix(.35 + seed * .9, -.03 - seed * .05, snow);
        p.y = mod(p.y + uTime * up + scroll * (1.1 + seed * 2.4) + 8., 16.) - 8.;
        p.x += sin(uTime * (.4 + seed) + seed * 40.) * mix(.16, .4, snow);
        vec4 mv = vec4(p.xy, p.z - 14., 1.); // en espacio de camara: es agua, no reloj
        float d = -mv.z; a = (.25 + .75 * seed) * smoothstep(.8, 4., d) * (1. - smoothstep(18., 28., d));
        gl_PointSize = px * mix(16. + pow(seed, 4.) * 210., 9. + seed * 22., snow) / d; gl_Position = projectionMatrix * mv; }`,
  }));
  free.frustumCulled = false;

  // Chorro de helio de la valvula
  const J = Math.min(n, 150), js = new Float32Array(J), jp = new Float32Array(J * 3);
  for (let i = 0; i < J; i++) js[i] = (i + Math.random()) / J;
  const jg = new THREE.BufferGeometry();
  jg.setAttribute('position', new THREE.BufferAttribute(jp, 3));
  jg.setAttribute('seed', new THREE.BufferAttribute(js, 1));
  const jetU = { ...uniforms, alpha: { value: 0 }, snow: { value: 0 } };
  const jet = new THREE.Points(jg, new THREE.ShaderMaterial({
    uniforms: jetU, transparent: true, depthWrite: false, fragmentShader: frag,
    vertexShader: /* glsl */ `attribute float seed; uniform float uTime, px; uniform vec3 from, dir; varying float a, s;
      float h(float n){ return fract(sin(n * 91.7) * 4375.5); }
      void main(){ s = h(seed * 7.); float life = fract(seed + uTime * .34), t = life * 2.6;
        float c = floor(seed + uTime * .34) + seed * 53.;
        vec3 j = vec3(h(c), h(c + 1.7), h(c + 3.1)) - .5;
        vec3 p = from + dir * (1. - exp(-t * 3.2)) * (.34 + .3 * h(c + 5.)) + j * (.06 + t * .34);
        p.y += t * t * .42 + t * .1; p.x += sin(uTime * 3. + seed * 60.) * .035 * t;
        vec4 mv = viewMatrix * vec4(p, 1.);
        a = smoothstep(0., .05, life) * smoothstep(1., .75, life);
        gl_PointSize = px * (14. + pow(s, 3.) * 90.) * (.5 + t * .4) / -mv.z; gl_Position = projectionMatrix * mv; }`,
  }));
  jet.frustumCulled = false;
  return { free, jet, uniforms, jetU };
}
