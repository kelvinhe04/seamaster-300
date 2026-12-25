import * as THREE from 'three';

// Estudio fotografico: cajas de luz con caida suave y banderas negras. El acero
// solo parece acero si refleja algo con forma.
function softbox(w, h, power, edge = 0.35, tint = '#ffffff') {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const img = g.createImageData(128, 128);
  const s = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const u = Math.abs(x / 127 - 0.5) * 2, v = Math.abs(y / 127 - 0.5) * 2;
    const k = (1 - s(1 - edge, 1, u)) * (1 - s(1 - edge, 1, v));
    const i = (y * 128 + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = 255 * k;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  const map = new THREE.CanvasTexture(c);
  const m = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(tint).multiplyScalar(power), blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false, toneMapped: false });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
}

export function buildStudio(renderer, size) {
  const s = new THREE.Scene();
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(50, 48, 32),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, toneMapped: false,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: `varying vec3 p; void main(){
        float up = smoothstep(-.7, .95, p.y);
        vec3 c = mix(vec3(.035,.038,.042), vec3(.30,.32,.35), up*up);
        c += vec3(.10,.105,.11) * smoothstep(.2, 1., p.z);
        gl_FragColor = vec4(c, 1.); }`,
    }),
  );
  s.add(dome);
  const put = (m, x, y, z, roll = 0) => { m.position.set(x, y, z); m.lookAt(0, 0, 0); m.rotateZ(roll); s.add(m); };
  // +Z es hacia la camara
  put(softbox(20, 11, 7.5, 0.45), -7, 15, 12, 0.12); // ventana principal, arriba
  put(softbox(4.5, 26, 6.5, 0.6), -19, 2, 5); // tira izquierda
  put(softbox(3, 24, 9, 0.6), 18, 3, 1); // tira derecha
  put(softbox(30, 7, 4.6, 0.6), 0, -14, 11); // rebote inferior
  put(softbox(9, 7, 2.4, 0.8), 10, 6, 17); // relleno frontal
  put(softbox(24, 7, 7, 0.5), 0, 13, -14); // contra superior
  put(softbox(3, 18, 6, 0.6), -14, -1, -14);
  put(softbox(3, 18, 5, 0.6), 15, -3, -13);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, 0, 0.1, 100, { size });
  pm.dispose();
  s.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  return rt.texture;
}
