"""Convierte alturas en mapas de normales y comprime las texturas a WebP."""
import os
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d

Image.MAX_IMAGE_PIXELS = None
SRC, DST = "blender/out", "public/tex"
os.makedirs(DST, exist_ok=True)
rng = np.random.default_rng(1993)
TAU = 2 * np.pi


def normal(h, strength, wrap=False):
    p = np.pad(h, 1, mode="wrap" if wrap else "edge")
    dx = (p[1:-1, 2:] - p[1:-1, :-2]) * strength
    dy = (p[2:, 1:-1] - p[:-2, 1:-1]) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return Image.fromarray(((n * 0.5 + 0.5) * 255 + 0.5).astype("uint8"))


def gray(name):
    return np.asarray(Image.open(f"{SRC}/{name}.png").convert("L")).astype("float32") / 255


def save(im, name, q=90, size=None, small=None):
    if size:
        im = im.resize((size, size), Image.LANCZOS)
    im.save(f"{DST}/{name}.webp", quality=q, method=5)
    if small:
        im.resize((small, small), Image.LANCZOS).save(f"{DST}/{name}.sm.webp", quality=q, method=5)
    print(name, os.path.getsize(f"{DST}/{name}.webp") // 1024, "KB")


def polar(S, R):
    yy, xx = np.mgrid[0:S, 0:S].astype("float32")
    x, y = (xx / S * 2 - 1) * R, (yy / S * 2 - 1) * R
    return x, y, np.hypot(x, y), np.arctan2(y, x)


def arabesque(S, R, n, twist, depth):
    """Ondas de Ginebra que salen del centro y se van curvando."""
    x, y, r, a = polar(S, R)
    p = ((a + twist * r) / TAU * n) % 1.0
    wave = -((p * 2 - 1) ** 2) * r * depth
    # Rayado fino, paralelo a cada banda
    lines = np.sin((p + np.floor((a + twist * r) / TAU * n) * 0.37) * TAU * 9) * 0.05 * np.clip(r / 8, 0, 1)
    return wave + lines, r


def main():
    for n in ("dial", "bezel"):
        save(Image.open(f"{SRC}/{n}.png").convert("RGB"), n, 88, small=2048)
    save(Image.open(f"{SRC}/date.png").convert("RGB"), "date", 86, 2048, 1024)
    save(Image.open(f"{SRC}/caseback_color.png").convert("RGB"), "caseback", 86, 2048, 1024)
    for n in ("bridge", "rotor"):
        save(Image.open(f"{SRC}/{n}_color.png").convert("RGB"), n, 88, small=1024)

    S = 2048
    # Tapa: letras grabadas sobre un cepillado circular
    x, y, r, a = polar(S, 19.5)
    ring = gaussian_filter1d(rng.normal(size=900).astype("float32"), 0.8)
    brush = np.interp(r, np.linspace(0, 27.6, 900), ring) * 0.03
    save(normal(gaussian_filter(gray("caseback_height"), 1.3) + brush, 2.6), "caseback_n", 88, small=1024)

    # Puentes y rotor: arabescos y texto grabado
    h, r = arabesque(S, 13.2, 36, 0.045, 1.15)
    save(normal(h + gaussian_filter(gray("bridge_height"), 1.0) * 1.4, 0.75), "bridge_n", 88, small=1024)
    h, r = arabesque(S, 13.2, 36, 0.045, 1.15)
    fine, _ = arabesque(S, 13.2, 72, 0.10, 2.2)
    h = np.where(r < 4.77, fine, h)
    save(normal(h + gaussian_filter(gray("rotor_height"), 1.0) * 1.4, 0.75), "rotor_n", 88, small=1024)

    # Perlage de la platina: circulos solapados
    S, R = 1024, 13.2
    h = np.zeros((S, S), "float32")
    px = S / (2 * R)
    step, rad = 0.82, 0.62
    n = int(2 * R / step) + 2
    yy, xx = np.mgrid[0:S, 0:S].astype("float32")
    for j in range(n):
        for i in range(n):
            cx, cy = (i * step + (j % 2) * step / 2) * px, j * step * 0.866 * px
            k = int(rad * px) + 2
            y0, y1, x0, x1 = max(0, int(cy) - k), min(S, int(cy) + k), max(0, int(cx) - k), min(S, int(cx) + k)
            if y1 <= y0 or x1 <= x0:
                continue
            d = np.hypot(xx[y0:y1, x0:x1] - cx, yy[y0:y1, x0:x1] - cy) / px
            h[y0:y1, x0:x1] = np.where(d < rad, np.sin(d * TAU / 0.13) * 0.35 + d * 1.7, h[y0:y1, x0:x1])
    save(normal(h, 0.7), "perlage_n", 86)

    # Cepillado que se repite: vetas a lo largo de U
    def veta(largo, ancho):
        f = gaussian_filter1d(rng.normal(size=(S, S)).astype("float32"), largo, axis=1, mode="wrap")
        f = gaussian_filter1d(f, ancho, axis=0, mode="wrap")
        return f / f.std()

    streak = veta(60, 0.6) * 0.5 + veta(150, 1.6) * 0.8 + veta(300, 4) * 0.9
    save(normal(streak, 0.4, True), "brush_n", 86)
    tono = veta(60, 0.6) * 0.55 + veta(150, 1.4) * 0.75 + veta(300, 3) * 0.3
    save(Image.fromarray((np.clip(0.84 + tono * 0.042, 0.6, 1) * 255).astype("uint8")), "brush", 80)

    # Caustica que se repite: suma de ondas, afilada
    S = 512
    yy, xx = np.mgrid[0:S, 0:S].astype("float32") / S * TAU
    f = np.zeros((S, S), "float32")
    for k in range(5):
        u, v = xx.copy(), yy.copy()
        for i in range(1, 5):
            u, v = u + np.sin(v * (i % 3 + 1) + k * 1.3 + i) * 0.55 / i, v + np.cos(u * (i % 3 + 1) + k * 2.1 + i * 1.7) * 0.55 / i
        f += np.abs(np.sin(u * 2 + k)) * np.abs(np.sin(v * 2 + k * 0.7))
    f = 1 - np.abs(f / f.max() * 2 - 1)
    save(Image.fromarray((np.clip(f ** 7, 0, 1) * 255).astype("uint8")), "caustics", 84)

    if os.path.exists(f"{SRC}/ao.png"):
        # Lo que queda sin hornear se rellena con el vecino: en negro, los
        # mipmaps ensuciarian los bordes de las piezas a lo lejos.
        o = np.asarray(Image.open(f"{SRC}/ao.png").convert("L"))
        i = distance_transform_edt(o == 0, return_distances=False, return_indices=True)
        save(Image.fromarray(o[tuple(i)]), "ao", 80, 4096, 2048)


main()
