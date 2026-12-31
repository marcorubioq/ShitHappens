import { expect, it } from 'vitest';
import { DEFAULT_CHARACTER } from '@sh/shared';
import { CharacterSimulation } from './character-simulation';
import { createLabWorld } from '../physics/lab-world';
import { rotate } from './math';

it('captures a tilted articulated body without snapping its limbs, then remains vulnerable to impacts', async () => {
  const errors: number[] = [];
  for (const tilt of [-1.2, -0.6, 0.6, 1.2]) {
    const world = await createLabWorld(DEFAULT_CHARACTER, false);
    const c = CharacterSimulation.attach(world, DEFAULT_CHARACTER, {
      position: { x: 0, y: -0.25, z: 0 },
    });
    try {
      const origin = c.snapshot().body.position,
        q = { x: 0, y: 0, z: Math.sin(tilt / 2), w: Math.cos(tilt / 2) };
      // Arrange the entire test rig in the same tilted frame, preserving its joint anchors.
      world.forEachRigidBody((body) => {
        const p = body.translation(),
          offset = rotate(q, {
            x: p.x - origin.x,
            y: p.y - origin.y,
            z: p.z - origin.z,
          });
        body.setTranslation(
          {
            x: origin.x + offset.x,
            y: origin.y + offset.y,
            z: origin.z + offset.z,
          },
          true,
        );
        body.setRotation(q, true);
        body.setLinvel({ x: 0, y: -3, z: 0 }, true);
      });
      const before = structuredClone(c.snapshot().body.position);
      expect(c.grabLedge({ x: 0.3, y: 0, z: 0 }, { x: 1, y: 0, z: 0 })).toBe(
        true,
      );
      expect(c.snapshot().body.position).toEqual(before);
      let peak = 0;
      for (let tick = 0; tick < 240; tick++) {
        c.prepareStep();
        world.step();
        c.finishStep();
        peak = Math.max(peak, c.snapshot().jointError);
        expect(
          Object.values(c.snapshot().body.position).every(Number.isFinite),
        ).toBe(true);
      }
      errors.push(peak);
      expect(peak).toBeLessThan(0.2);
      expect(c.snapshot().grip?.ready).toBe(true);
      c.applyImpact({ x: -100, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, false);
      expect(c.snapshot().grip).toBeUndefined();
      expect(c.snapshot().bodies).toBe(5);
    } finally {
      c.dispose();
      world.free();
    }
  }
  console.log('tilted ledge capture peak joint errors', errors);
});
