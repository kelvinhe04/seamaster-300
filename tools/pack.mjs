// Suelda, cuantiza y comprime el GLB con meshopt: blender/out/watch.glb -> public/watch.glb
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld, reorder, quantize, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { statSync } from 'node:fs';

await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
io.setLogger?.({ debug() {}, info() {}, warn() {}, error: console.error });
const doc = await io.read('blender/out/watch.glb');
// La cuantizacion escribe su propia transformacion en el nodo de la malla. Se
// cuelga cada malla de un hijo para que el nodo con nombre conserve su pivote.
for (const node of doc.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  // Los materiales lisos no usan la primera capa de UV: fuera
  for (const pr of mesh.listPrimitives()) {
    if (/^(steel_polished|gold|ruby|black|red|lume|lume_green|sapphire|rubber|silicon|groove)$/.test(pr.getMaterial()?.getName())) pr.setAttribute('TEXCOORD_0', null);
  }
  node.setMesh(null).addChild(doc.createNode(`${node.getName()}_malla`).setMesh(mesh));
}
await doc.transform(
  // Sin tocar los materiales: rotor y puentes comparten valores pero no textura
  dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH] }), prune({ keepAttributes: true }), weld(),
  reorder({ encoder: MeshoptEncoder }),
  meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 14 }),
);
await io.write('public/watch.glb', doc);
console.log('watch.glb', (statSync('public/watch.glb').size / 1024).toFixed(0), 'KB');
