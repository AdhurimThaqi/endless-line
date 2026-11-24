// Turns the Blender export of the scenery into the app's asset.
//   npm run scenery [-- <export.glb>]
// Keeps only the `scenery` group (the app builds the track in code), puts it back on the
// ticket's centre, drops empty groups and shares repeated data. Writes src/assets/scenery/scenery.glb.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, weld } from '@gltf-transform/functions';

export const INPUT = 'exports/endless-line-track-scenery.glb';
export const OUTPUT = 'src/assets/scenery/scenery.glb';

/**
 * @param {import('@gltf-transform/core').Document} doc the Blender export
 * @returns {Promise<import('@gltf-transform/core').Document>} the same document, scenery only
 */
export async function prepareScenery(doc) {
  const root = doc.getRoot();
  const scenery = root.listNodes().find((node) => node.getName() === 'scenery');
  if (!scenery) throw new Error('No "scenery" group in the export.');

  // The scenery's own transform stays; whatever it hung under (e.g. a shifted root) goes.
  scenery.getParentNode()?.removeChild(scenery);
  for (const scene of root.listScenes()) {
    for (const child of scene.listChildren()) scene.removeChild(child);
  }
  for (const scene of root.listScenes().slice(1)) scene.dispose();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  root.setDefaultScene(scene);
  scene.addChild(scenery);

  for (const node of root.listNodes()) {
    if (!isUnder(node, scenery)) node.dispose();
  }

  await doc.transform(prune({ keepLeaves: false }), dedup(), weld());
  return doc;
}

function isUnder(node, ancestor) {
  for (let n = node; n; n = n.getParentNode()) if (n === ancestor) return true;
  return false;
}

// CLI
if (/prepare-scenery\.js$/.test(process.argv[1] ?? '')) {
  const { mkdirSync, statSync } = await import('node:fs');
  const { dirname } = await import('node:path');
  const input = process.argv[2] ?? INPUT;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await prepareScenery(await io.read(input));
  mkdirSync(dirname(OUTPUT), { recursive: true });
  await io.write(OUTPUT, doc);
  const nodes = doc.getRoot().listNodes().filter((n) => n.getMesh()).length;
  console.log(`${input} → ${OUTPUT}: ${nodes} objects, ${Math.round(statSync(OUTPUT).size / 1000)} KB`);
}
