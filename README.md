# Seamaster, hasta los 300 metros

Un Omega Seamaster Diver 300M (210.30.42.20.01.001) modelado en 3D que se
hunde contigo. El scroll es la profundidad: a 60 m el rojo desaparece, a 120 se
abre la válvula de helio, a 240 el reloj queda suspendido en piezas y a 300 solo
brilla el lumen. Va en hora, el rotor da cuerda y el bisel se puede girar.

## Verlo en tu equipo

```
npm install
npm run dev
```

`npm run build` deja la web lista en `dist/`.

## Publicar

```
npm run deploy
```

Compila y sube el resultado a la rama `gh-pages`, que es la que sirve GitHub Pages:
https://kelvinhe04.github.io/seamaster-300/. En `main` está el código.

## Cómo está hecho

| Carpeta | Qué hay |
| --- | --- |
| `blender/` | El modelo, escrito en Python. `watch.py` hace el exterior y el brazalete, `movement.py` el calibre 8800, `kit.py` las herramientas y `bake.py` hornea las sombras y exporta el GLB. |
| `tools/` | `prints.mjs` dibuja esfera, bisel, fecha y grabados; `maps.py` genera el relieve, las olas y los reflejos del agua; `pack.mjs` comprime el modelo. |
| `src/cursors/` | El puntero (el minutero de flecha) y sus variantes, dibujados por `tools/cursors.mjs`. |
| `src/story.js` | El guion: cámara, piezas, luz y mar en función del scroll. Es el archivo para cambiar ritmos y encuadres. |
| `src/water.js` | El agua: línea de flotación, refracción, rayos, burbujas, linterna y pérdida de color. |
| `src/watch.js` | Materiales, despiece, brazalete, agujas y engranajes. El cierre se pliega como un mecanismo de barras: `bracelet()` resuelve los ejes para que nunca se suelte. |

Las medidas del modelo están en milímetros. Para rehacerlo desde cero, con
Blender 5.3 en el PATH y Python con numpy, scipy y Pillow:

```
npm run prints
npm run model
npm run bake
npm run maps
npm run pack
```

## Pruebas

Con `npm run dev -- --port 5203` abierto (o `URL=https://… node tools/check.mjs`):

```
node tools/check.mjs
node tools/modes.mjs
```

La primera usa la página como una persona (linterna, bisel, rotor, órbita,
despiece, noche); la segunda prueba movimiento reducido, sin WebGL, tableta,
móvil tumbado y fluidez en 4K. `node tools/modes.mjs --og` rehace la imagen para
compartir.

## Créditos

- Tipografías: Saira e Instrument Sans, y en los grabados Jost y Michroma, con
  licencia SIL OFL.
- Hecho con Blender, Three.js, GSAP y Lenis.

Proyecto personal sin ánimo de lucro ni relación con OMEGA SA. Omega y
Seamaster son marcas de su titular. No contiene fotografías de la marca. El
calibre está simplificado y la luz del agua es una aproximación.
