import { readFileSync, statSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { describe, expect, it } from 'vitest';
import { prepareScenery } from '../../scripts/prepare-scenery.js';

const ASSET = 'src/assets/scenery/scenery.glb';

/** A small stand-in for the Blender export: root shifted like the real file, plus track and ticket. */
function blenderExport() {
  const doc = new Document();
  const buffer = doc.createBuffer();
  const mesh = (name) => {
    const position = doc.createAccessor().setType('VEC3').setBuffer(buffer)
      .setArray(new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 0.01, 0]));
    const prim = doc.createPrimitive().setAttribute('POSITION', position).setMaterial(doc.createMaterial(`mat-${name}`));
    return doc.createMesh(name).addPrimitive(prim);
  };
  const tree = doc.createNode('tree_00').setMesh(mesh('tree')).setTranslation([0.2, 0, 0.1]);
  const scenery = doc.createNode('scenery')
    .addChild(doc.createNode('trees').addChild(tree))
    .addChild(doc.createNode('mountains')) // left empty in Blender
    .addChild(doc.createNode('island_group'));
  const track = doc.createNode('track').addChild(doc.createNode('rail-left').setMesh(mesh('rail')));
  const ticket = doc.createNode('ticket-card (reference)').setMesh(mesh('ticket'));
  const root = doc.createNode('endless-line').setTranslation([0, 0, -1.8911])
    .addChild(scenery).addChild(track).addChild(ticket);
  doc.createScene().addChild(root);
  return doc;
}

const names = (doc) => doc.getRoot().listNodes().map((n) => n.getName()).sort();

describe('prepareScenery', () => {
  it('keeps only the scenery, as the single root', async () => {
    const doc = await prepareScenery(blenderExport());
    const roots = doc.getRoot().getDefaultScene().listChildren();
    expect(roots.map((n) => n.getName())).toEqual(['scenery']);
    expect(names(doc)).not.toContain('track');
    expect(names(doc)).not.toContain('rail-left');
    expect(names(doc)).not.toContain('ticket-card (reference)');
    expect(doc.getRoot().listMeshes().map((m) => m.getName())).toEqual(['tree']);
  });

  it('centres the scenery on the ticket (drops the root offset)', async () => {
    const doc = await prepareScenery(blenderExport());
    const tree = doc.getRoot().listNodes().find((n) => n.getName() === 'tree_00');
    const [x, y, z] = tree.getWorldTranslation();
    expect(x).toBeCloseTo(0.2, 5);
    expect(y).toBeCloseTo(0, 5);
    expect(z).toBeCloseTo(0.1, 5);
  });

  it('drops empty groups', async () => {
    const doc = await prepareScenery(blenderExport());
    expect(names(doc)).not.toContain('mountains');
    expect(names(doc)).not.toContain('island_group');
    expect(names(doc)).toContain('trees');
  });

  it('throws if the export has no scenery group', async () => {
    const doc = new Document();
    doc.createScene().addChild(doc.createNode('something-else'));
    await expect(prepareScenery(doc)).rejects.toThrow(/scenery/);
  });
});

describe('the scenery asset in the app', () => {
  it('stays small', () => {
    expect(statSync(ASSET).size).toBeLessThanOrEqual(400_000);
  });

  it('is the scenery only, centred on the ticket', async () => {
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    const doc = await io.readBinary(new Uint8Array(readFileSync(ASSET)));
    const roots = doc.getRoot().getDefaultScene().listChildren();
    expect(roots.map((n) => n.getName())).toEqual(['scenery']);
    expect(roots[0].getWorldTranslation()).toEqual([0, 0, 0]);
    expect(names(doc)).not.toContain('track');
    // Every placed object sits on or just around the A6 ticket (1 × 0.55).
    for (const node of doc.getRoot().listNodes()) {
      if (!node.getMesh()) continue;
      const [x, , z] = node.getWorldTranslation();
      expect(Math.abs(x), node.getName()).toBeLessThanOrEqual(0.55);
      expect(Math.abs(z), node.getName()).toBeLessThanOrEqual(0.32);
    }
  });
});
