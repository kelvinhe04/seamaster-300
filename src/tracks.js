// Interpolacion cubica monotona (PCHIP): pasa por cada clave sin frenar en seco
// y sin pasarse. Las esperas (dos valores iguales) quedan planas.
export function track(keys) {
  const k = keys.slice().sort((a, b) => a[0] - b[0]).filter((e, i, l) => !i || e[0] - l[i - 1][0] > 1e-4);
  const n = k.length;
  if (n === 1) return () => k[0][1];
  const x = k.map((e) => e[0]), y = k.map((e) => e[1]);
  const h = [], d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) { h[i] = x[i + 1] - x[i]; d[i] = (y[i + 1] - y[i]) / h[i]; }
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1];
    m[i] = (a + b) / (a / d[i - 1] + b / d[i]);
  }
  let i = 0;
  return (t) => {
    if (t <= x[0]) return y[0];
    if (t >= x[n - 1]) return y[n - 1];
    while (t < x[i]) i--;
    while (t > x[i + 1]) i++;
    const u = (t - x[i]) / h[i], v = 1 - u;
    return y[i] * (1 + 2 * u) * v * v + m[i] * h[i] * u * v * v + y[i + 1] * u * u * (3 - 2 * u) - m[i + 1] * h[i] * u * u * v;
  };
}
