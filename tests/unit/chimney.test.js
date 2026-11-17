import { describe, expect, it } from 'vitest';
import { CHIMNEY_FALLBACK, findChimneyTop } from '../../src/train/chimney.js';

describe('findChimneyTop', () => {
  it('finds the centre and radius of the highest ring of vertices', () => {
    const positions = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      positions.push(0.029 * Math.cos(a), 0.335, 0.393 + 0.029 * Math.sin(a));
    }
    positions.push(0.08, 0.2, 0.1, -0.08, 0.15, -0.4, 0, 0.3, 0.2); // body, lower down
    const top = findChimneyTop(positions);
    expect(top.x).toBeCloseTo(0, 6);
    expect(top.y).toBeCloseTo(0.335, 6);
    expect(top.z).toBeCloseTo(0.393, 6);
    expect(top.radius).toBeCloseTo(0.029, 6);
  });

  it('returns null without vertices', () => {
    expect(findChimneyTop([])).toBeNull();
  });

  it('has a fallback at the measured chimney of steam.glb', () => {
    expect(CHIMNEY_FALLBACK).toEqual({ x: 0, y: 0.335, z: 0.393, radius: 0.029 });
  });
});
