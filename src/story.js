import { Color } from 'three';
import { track } from './tracks.js';
import { ZERO } from './watch.js';

const MM = 0.1;

// Color del mar segun la profundidad (metros). light: la luz que queda para
// los objetos; el rojo se apaga primero, luego el verde, el azul aguanta.
const SEA = [
  // m     arriba     abajo      luz [r, g, b]          palabra    palabra con linterna
  [0, '#74cfc9', '#2a9fa9', [0.80, 1.0, 1.0], '#0b4a5e', '#0b4a5e'],
  [8, '#63c8c4', '#2598a5', [0.62, 0.98, 1.0], '#d9f5f0', '#ffffff'],
  [20, '#3aa9b3', '#116e8b', [0.30, 0.90, 1.0], '#c4edec', '#ffffff'],
  [35, '#1b86a0', '#0a4f73', [0.13, 0.78, 1.0], '#a9e1e8', '#ffffff'],
  [60, '#0f6382', '#063552', [0.045, 0.60, 0.92], '#23484f', '#e0262d'],
  [110, '#0a4364', '#04213a', [0.03, 0.42, 0.80], '#3f8fae', '#ffffff'],
  [180, '#06304f', '#021424', [0.025, 0.36, 0.72], '#2a6f94', '#ffffff'],
  [240, '#06304c', '#021320', [0.09, 0.48, 0.80], '#1f5a7c', '#ffffff'],
  [300, '#031523', '#01060c', [0.02, 0.20, 0.42], '#123a55', '#dff4ff'],
].map(([m, top, bot, l, word, lit]) => ({ m, top: new Color(top), bot: new Color(bot), light: new Color(...l), word: new Color(word), lit: new Color(lit) }));
export function seaAt(m, out) {
  let i = 0;
  while (i < SEA.length - 2 && m > SEA[i + 1].m) i++;
  const a = SEA[i], b = SEA[i + 1], u = Math.min(1, Math.max(0, (m - a.m) / (b.m - a.m)));
  for (const k of ['top', 'bot', 'light', 'word', 'lit']) out[k].lerpColors(a[k], b[k], u);
  return out;
}
export const newSea = () => ({ top: new Color(), bot: new Color(), light: new Color(), word: new Color(), lit: new Color() });

/** Construye todas las pistas en unidades de pantallas de scroll. */
// En telefonos bajos el texto ocupa mas parte de la pantalla: reloj menor y mas arriba
// La altura es la de 100svh, que no cambia cuando el navegador esconde su barra.
export const view = { low: false };
export const fitFor = (aspect) => (aspect < 1.2 ? (1.2 / aspect) ** 0.62 : 1) * (view.low ? 1.2 : 1);

export function createStory({ start, portrait, balance, aspect }) {
  const at = (id, u = 0) => start[id] + u;
  const P = (desk, port) => (portrait ? port : desk);
  const T = {};
  const add = (name, ...keys) => { T[name] = track(keys); };

  // Encuadre del despiece: el eje entero cabe a lo ancho (o a lo alto)
  const fit = fitFor(aspect);
  const up = view.low ? 0.045 : 0;
  const wide = P(32.5 * Math.max(1, 1.74 / aspect), 69) / fit;

  // ---- Profundidad y superficie --------------------------------------------------
  add('depth',
    [0, 0], [at('superficie', 0.75), 0], [at('zafiro', 0), 8], [at('zafiro', 1), 10], [at('bisel', 0), 18], [at('bisel', 2), 30], [at('olas', 0), 60], [at('olas', 1.3), 60],
    [at('helio', 0), 115], [at('helio', 1.3), 125], [at('calibre', 0), 180], [at('calibre', 2.3), 190], [at('despiece', 0.4), 240], [at('despiece', 2.8), 245],
    [at('fondo', 0), 300], [at('fondo', 1.4), 300], [at('subida', 0.1), 32], [at('subida', 0.9), 9], [at('manos', -0.25), 3], [at('manos', 0.1), 0]);
  add('line', [0, P(0.5, 0.5)], [at('superficie', 0.12), P(0.515, 0.52)], [at('zafiro', -0.12), 1.2], [at('manos', -0.75), 1.2], [at('manos', 0.05), P(0.4, 0.5)], [at('manos', 0.6), P(0.4, 0.5)]);

  // ---- Camara ---------------------------------------------------------------
  add('az',
    [0, -6], [at('superficie', 0.8), 6], [at('zafiro', 0), 38], [at('zafiro', 0.55), 26], [at('zafiro', 1), 8],
    [at('bisel', 0), 0], [at('bisel', 2), 0], [at('olas', 0), -32], [at('olas', 1.4), 24],
    [at('helio', 0), -22], [at('helio', 0.7), -50], [at('helio', 1.4), -84], [at('calibre', 0), -180], [at('calibre', 1.1), -162],
    [at('calibre', 2.4), -206], [at('despiece', 0.5), -238], [at('despiece', 2.6), P(-302, -298)], [at('despiece', 3.6), -340],
    [at('fondo', 0), -360], [at('fondo', 1.6), -368], [at('subida', 0), -540], [at('subida', 1.4), -560], [at('manos', 0), -720 + 26], [at('manos', 0.6), -720 + 26]);
  add('el',
    [0, 6], [at('superficie', 0.8), -4], [at('zafiro', 0), 16], [at('zafiro', 0.55), 22], [at('zafiro', 1), 8],
    [at('bisel', 0), 0], [at('bisel', 2), 0], [at('olas', 0), -36], [at('olas', 1.4), -22],
    [at('helio', 0), 10], [at('helio', 0.7), 24], [at('helio', 1.4), 8], [at('calibre', 0), 0], [at('calibre', 1.1), 20],
    [at('calibre', 2.4), -16], [at('despiece', 0.5), 14], [at('despiece', 2.6), 14], [at('despiece', 3.6), 8],
    [at('fondo', 0), 0], [at('fondo', 1.6), -5], [at('subida', 0), 6], [at('subida', 1.4), 16], [at('manos', 0), 9]);
  add('dist',
    [0, P(14.6, 17.8)], [at('superficie', 0.8), P(13.6, 15.6)], [at('zafiro', 0), 12.8], [at('zafiro', 0.55), 6.8], [at('zafiro', 1), 11.4],
    [at('bisel', 0), P(8.6, 12.6)], [at('bisel', 2), P(8.6, 12.6)], [at('olas', 0), P(8, 9.2)], [at('olas', 1.4), P(9.4, 10.4)],
    [at('helio', 0), 12], [at('helio', 0.7), 6.6], [at('helio', 1.4), 11.5], [at('calibre', 0), 10], [at('calibre', 1.1), P(5.8, 7.2)],
    [at('calibre', 2.4), 8.6], [at('despiece', 0.6), wide], [at('despiece', 2.8), wide], [at('despiece', 3.6), 22],
    [at('fondo', 0), P(12.5, 13.8)], [at('fondo', 1.6), P(11, 12.6)], [at('subida', 0), 15], [at('subida', 1.4), 12.6], [at('manos', 0), P(15.2, 17.4)]);
  add('roll',
    [at('superficie', 0), P(-5, -4)], [at('superficie', 0.8), 0], [at('zafiro', 0), P(-6, 0)], [at('bisel', 0), 0], [at('olas', 0), P(12, 0)], [at('olas', 1.4), P(-6, 0)], [at('helio', 0), 0],
    [at('calibre', 2.4), 0], [at('despiece', 0.5), P(0, 90)], [at('despiece', 2.8), P(0, 90)], [at('despiece', 3.7), 0]);
  add('tx', [at('zafiro', 0), 0], [at('helio', 0), 0], [at('helio', 0.7), -1.5], [at('helio', 1.4), 0], [at('calibre', 0), 0],
    [at('calibre', 1.1), balance.x * MM * 0.2], [at('calibre', 2.4), 0]);
  add('ty', [at('helio', 0), 0], [at('helio', 0.7), 0.95], [at('helio', 1.4), 0], [at('calibre', 0), 0],
    [at('calibre', 1.1), balance.y * MM * 0.22], [at('calibre', 2.4), 0]);
  add('tz', [at('superficie', 0.7), 0], [at('zafiro', 0), 1.0], [at('zafiro', 0.55), 2.2], [at('bisel', 0), 0.3], [at('olas', 0), 0.5], [at('olas', 1.4), 0.8],
    [at('helio', 0), 0], [at('calibre', 0), -0.3], [at('calibre', 2.4), -0.9],
    [at('despiece', 0.5), -0.4], [at('despiece', 2.6), -0.4], [at('despiece', 3.7), 0], [at('fondo', 1.6), 0], [at('subida', 0), -2.6], [at('subida', 1.4), -2.6], [at('manos', 0), 0]);
  add('ox', [0, P(-0.092, 0)], [at('superficie', 0.7), P(-0.06, 0)], [at('zafiro', 0), P(0.13, 0)], [at('zafiro', 1), P(0.12, 0)], [at('bisel', 0), P(0.215, 0)], [at('bisel', 2), P(0.215, 0)],
    [at('olas', 0), P(-0.19, 0)], [at('olas', 1.4), P(-0.21, 0)], [at('helio', 0), P(0.17, 0)], [at('helio', 1.4), P(0.17, 0)],
    [at('calibre', 0), P(-0.2, 0)], [at('calibre', 1.1), P(-0.25, 0)], [at('calibre', 2.4), P(-0.2, 0)], [at('despiece', 0.5), 0], [at('despiece', 3.6), 0],
    [at('fondo', 0), P(0.15, 0)], [at('fondo', 1.6), P(0.15, 0)], [at('subida', 0), P(-0.17, 0)], [at('subida', 1.4), P(-0.17, 0)], [at('manos', 0), 0]);
  add('oy', [0, P(0.02, 0.092 + up)], [at('superficie', 0.7), P(0.01, 0.08 + up)], [at('zafiro', 0), P(0, 0.11 + up)], [at('bisel', 0), P(-0.08, 0.22 + up)], [at('bisel', 2), P(-0.08, 0.22 + up)],
    [at('olas', 0), P(0, 0.13 + up)], [at('helio', 1.4), P(0, 0.13 + up)], [at('calibre', 0.6), P(0, 0.15 + up)], [at('calibre', 2.4), P(0, 0.15 + up)], [at('despiece', 0.5), P(-0.07, -0.1)], [at('despiece', 2.8), P(-0.07, -0.1)],
    [at('fondo', 0), P(0, 0.155 + up)], [at('subida', 1.4), P(0, 0.13 + up)], [at('manos', 0), P(0.06, 0.155 + up)]);
  add('par', [0, 7], [at('bisel', -0.4), 6], [at('bisel', 0), 2], [at('bisel', 2), 2], [at('olas', 0), 6], [at('calibre', 1.1), 4], [at('despiece', 0.5), 6]);

  // ---- Despiece: cada pieza sale hacia la camara y la cruza ----------------------
  const OUT = 420;
  const home = [[at('despiece', 1.4), OUT], [at('despiece', 1.5), 0]];
  const leave = (name, lift, t0, t1, t2) => add(`z_${name}`, [t0, 0], [t0 + (t1 - t0) * 0.5, lift], [t1, lift * 1.15], [t2, OUT], ...home);
  leave('crystal', 18, at('zafiro', -0.45), at('zafiro', 1), at('bisel', -0.1));
  leave('insert', 8, at('bisel', 1.8), at('olas', -0.85), at('olas', -0.3));
  leave('ring', 4, at('bisel', 1.9), at('olas', -0.75), at('olas', -0.15));
  leave('second', 16, at('olas', -0.1), at('olas', 1.35), at('helio', -0.3));
  leave('minute', 12, at('olas', -0.05), at('olas', 1.4), at('helio', -0.25));
  leave('hour', 8, at('olas', 0), at('olas', 1.45), at('helio', -0.2));
  leave('marks', 3, at('olas', 0.2), at('olas', 1.5), at('helio', -0.15));
  leave('dial', 1.4, at('olas', 1), at('helio', -0.6), at('helio', 0.05));
  leave('date', 0.7, at('olas', 1.1), at('helio', -0.55), at('helio', 0.1));
  const back = (name, lift) => add(`z_${name}`, [at('calibre', 1.3), 0], [at('calibre', 2.4), lift], [at('despiece', 1.4), lift], [at('despiece', 1.5), 0]);
  const gone = (id) => add(`z_${id}`, [at('calibre', -0.35), 0], [at('calibre', 0), -14], [at('calibre', 0.45), -OUT], [at('despiece', 1.4), -OUT], [at('despiece', 1.5), 0]);
  gone('back'); gone('window');
  back('rotor', -15); back('winding', -10.5); back('cock', -7.5); back('balance', -4.5); back('hair', -3); back('bridge', -1.6);
  // El brazalete se aparta antes del bisel; caja y aro dejan solo al calibre
  add('z_strap', [at('zafiro', 0.75), 0], [at('bisel', -0.15), -OUT], [at('despiece', 1.4), -OUT], [at('despiece', 1.5), 0]);
  add('z_body', [at('calibre', 0.15), 0], [at('calibre', 0.8), OUT], ...home);
  add('z_holder', [at('calibre', 0.12), 0], [at('calibre', 0.75), OUT], ...home);
  add('full', [at('despiece', -0.55), 0], [at('despiece', 0.7), 1], [at('despiece', 2.75), 1], [at('despiece', 3.75), 0]);
  add('crown', [at('helio', 0.9), 0], [at('helio', 1.5), 0.6], [at('calibre', -0.3), 0.6], [at('calibre', 0), 0]);
  add('valve', [at('helio', -0.1), 0], [at('helio', 0.55), 1], [at('helio', 1.3), 1], [at('calibre', -0.3), 0]);
  add('lug', [at('helio', 0.7), 0], [at('helio', 1.4), 0]);
  // 2: estirado para el despiece. 1: lazo con el cierre desplegado, que se pliega a la vista
  add('open', [at('bisel', 0), 0], [at('bisel', 0.3), 2], [at('despiece', 2.9), 2], [at('despiece', 4), 1], [at('fondo', 2), 1], [at('subida', 0.35), 0]);
  // Vuelta de campana para que el cierre quede con el OMEGA derecho, como se lee en la muneca
  add('spin', [at('fondo', 1.6), 0], [at('subida', 0), 180], [at('subida', 1.4), 180], [at('manos', 0), 360]);
  add('links', [at('despiece', 0), 0], [at('despiece', 0.8), 0.6], [at('despiece', 2.8), 0.6], [at('despiece', 3.7), 0]);

  // ---- Inmersion marcada en el bisel ---------------------------------------------------
  add('diveOn', [at('bisel', -0.6), 0], [at('bisel', -0.35), 1], [at('bisel', 2), 1], [at('olas', 0), 0]);
  // Solo se gira en su escena, que lo explica. Vuelve a cero cuando ya ha salido de cuadro
  add('bezel', [at('bisel', -0.3), 0], [at('bisel', 0.3), -15], [at('olas', 0.4), -15], [at('olas', 0.5), 0]);
  add('dive', [at('bisel', 0.42), 0], [at('bisel', 1.85), 35]);
  add('follow', [at('bisel', -0.6), 0], [at('bisel', 0), 1], [at('bisel', 1.85), 1], [at('olas', -0.4), 0]);

  // ---- Luz ---------------------------------------------------------------------------
  add('env', [0, 0.92], [at('zafiro', 0), 0.95], [at('bisel', 0), 1.0], [at('olas', 0), 0.95], [at('helio', 0), 1.0], [at('helio', 0.7), 0.95], [at('calibre', 0.4), 1.05], [at('calibre', 2.4), 1.2], [at('despiece', 0.3), 2.1],
    [at('despiece', 3.4), 2.1], [at('fondo', -0.15), 0.32], [at('fondo', 1.5), 0.32], [at('subida', 0), 0.95], [at('manos', 0), 0.95]);
  add('key', [0, 1.3], [at('bisel', 0), 1.3], [at('olas', 0), 1.5], [at('helio', 0), 1.2], [at('calibre', 0.4), 1.2], [at('despiece', 0), 1.5], [at('despiece', 3.4), 1.4],
    [at('fondo', -0.15), 0.35], [at('fondo', 1.5), 0.35], [at('subida', 0), 1.2], [at('manos', 0), 1.3]);
  add('lume', [at('helio', -0.3), 0], [at('fondo', -0.8), 0], [at('fondo', 0), 1], [at('fondo', 1.5), 1], [at('subida', -0.35), 0]);
  add('torch', [at('bisel', 1.6), 0], [at('olas', -0.1), 1], [at('fondo', 1.55), 1], [at('subida', -0.1), 0]);
  add('caus', [0, 0.55], [at('zafiro', 0), 0.75], [at('bisel', 0), 0.5], [at('olas', 0), 0.14], [at('helio', 0), 0], [at('subida', -0.3), 0], [at('subida', 0.6), 0.45], [at('manos', 0), 0.55]);
  add('rays', [0, 0.35], [at('zafiro', 0), 0.85], [at('bisel', 1), 0.75], [at('olas', 0), 0.55], [at('helio', 0.5), 0.2], [at('calibre', 0), 0.06], [at('fondo', 0), 0], [at('subida', -0.4), 0], [at('subida', 0.6), 0.8], [at('manos', 0), 0.35]);
  add('bub', [0, 0.35], [at('zafiro', -0.5), 1], [at('zafiro', 0.4), 0.55], [at('olas', 0), 0.4], [at('calibre', 0), 0.8], [at('fondo', 0), 0.9], [at('subida', -0.6), 1], [at('subida', 0.5), 0.7], [at('manos', 0), 0.35]);
  add('snow', [at('bisel', 1.4), 0], [at('olas', 0.3), 1], [at('fondo', 1.5), 1], [at('subida', -0.3), 0]);
  add('jet', [at('helio', 0.25), 0], [at('helio', 0.55), 1], [at('helio', 1.15), 1], [at('helio', 1.5), 0]);

  // ---- Palabras: aparecen al hundirse y se quedan arriba -----------------------------------
  const pad = 0.03;
  const SAY = {
    superficie: P([['Sea', 'left', pad, 0.53, 0.35, 0.18], ['master', 'right', 0.945, 0.53, 0.35, 0.35]], [['Sea', 'left', 0.05, 0.875, 0.13, 0.42], ['master', 'right', 0.95, 0.4, 0.13, 0.9]]),
    zafiro: P([['Zafiro', 'left', pad, 0.71, 0.42, 0.56]], [['Zafiro', 'left', 0.05, 0.84, 0.2, 0.9]]),
    bisel: null,
    olas: P([['Rojo', 'right', 0.95, 0.7, 0.46, 0.8]], [['Rojo', 'left', 0.05, 0.84, 0.2, 0.9]]),
    helio: P([['Helio', 'left', pad, 0.71, 0.42, 0.5]], [['Helio', 'left', 0.05, 0.84, 0.2, 0.9]]),
    calibre: P([['8800', 'right', 0.95, 0.7, 0.44, 0.8]], [['8800', 'left', 0.05, 0.84, 0.2, 0.9]]),
    fondo: P([['300', 'left', pad, 0.7, 0.42, 0.4]], [['300', 'left', 0.05, 0.84, 0.2, 0.9]]),
    subida: P([['Acero', 'right', 0.95, 0.7, 0.42, 0.52]], [['Acero', 'left', 0.05, 0.84, 0.2, 0.9]]),
  };
  const spans = [];
  for (const [id, a, b] of [['superficie', -1, 1.05], ['zafiro', -0.4, 1.55], ['bisel', -0.35, 2.55], ['olas', -0.4, 1.95], ['helio', -0.4, 1.9], ['calibre', -0.4, 2.85], ['fondo', -0.4, 2.1], ['subida', -0.4, 1.7]]) {
    const s = at(id, a), e = at(id, b), hero = id === 'superficie';
    spans.push({ id, s, e, lines: SAY[id],
      o: hero ? track([[0, 1], [e - 0.35, 1], [e, 0]]) : track([[s, 0], [s + 0.45, 1], [e - 0.4, 1], [e, 0]]),
      y: hero ? track([[0, 0], [e, 0.42]]) : track([[s, -0.09], [s + 0.6, -0.01], [e - 0.6, 0.02], [e, 0.4]]) });
  }
  const num = P([['', 'left', pad, 0.7, 0.36, 0.8]], [['', 'left', 0.05, 0.84, 0.1, 0.9]])[0];

  return {
    sample(t, S) {
      for (const k in T) S[k] = T[k](t);
      const w = spans.find((x) => t > x.s && t < x.e);
      S.word = w ? w.o(t) : 0;
      S.wordY = w ? w.y(t) : 0;
      S.say = w ? { id: w.id, lines: w.lines ?? [[`${Math.round(S.dive)} min`, ...num.slice(1)]] } : null;
      // La camara acompana al minutero y lo mantiene hacia arriba
      const a = (((45 + S.dive) * 6) % 360) * (Math.PI / 180);
      S.tx += Math.sin(a) * 1.6 * S.follow;
      S.ty += Math.cos(a) * 1.6 * S.follow;
      const turn = (a * 180) / Math.PI;
      S.roll -= (turn > 180 ? turn - 360 : turn) * S.follow;
      return S;
    },
  };
}

export const freshState = () => ({ ...ZERO, depth: 0, line: 0.4, az: 0, el: 0, dist: 15, roll: 0, tx: 0, ty: 0, tz: 0, ox: 0, oy: 0, par: 0, uaz: 0, uel: 0, user: 0,
  diveOn: 0, dive: 0, follow: 0, env: 1, key: 2, lume: 0, torch: 0, caus: 0, rays: 0, bub: 0, snow: 0, jet: 0, word: 0, wordY: 0, say: null });
