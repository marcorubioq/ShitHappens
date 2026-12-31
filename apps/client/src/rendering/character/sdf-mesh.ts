import * as THREE from 'three';

/** Signed distance in metres: negative inside, positive outside. */
export type Field = (x: number, y: number, z: number) => number;

export const ellipsoid =
  (c: readonly number[], r: readonly number[]): Field =>
  (x, y, z) => {
    const px = (x - c[0]!) / r[0]!,
      py = (y - c[1]!) / r[1]!,
      pz = (z - c[2]!) / r[2]!;
    const k0 = Math.hypot(px, py, pz);
    const k1 = Math.hypot(px / r[0]!, py / r[1]!, pz / r[2]!);
    return k1 === 0 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
  };

/** Capsule whose radius changes from `ra` to `rb`; `flat` thins it along Z. */
export const limb =
  (
    a: readonly number[],
    b: readonly number[],
    ra: number,
    rb: number,
    flat = 1,
  ): Field =>
  (x, y, z) => {
    const bx = b[0]! - a[0]!,
      by = b[1]! - a[1]!,
      bz = (b[2]! - a[2]!) / flat;
    const px = x - a[0]!,
      py = y - a[1]!,
      pz = (z - a[2]!) / flat;
    const t = THREE.MathUtils.clamp(
      (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz),
      0,
      1,
    );
    return (
      (Math.hypot(px - bx * t, py - by * t, pz - bz * t) - ra - (rb - ra) * t) *
      Math.min(1, flat)
    );
  };

/** Union whose seams melt together over `k` metres. */
export const blend =
  (k: number, ...fields: Field[]): Field =>
  (x, y, z) => {
    let a = fields[0]!(x, y, z);
    for (let i = 1; i < fields.length; i++) {
      const b = fields[i]!(x, y, z);
      const h = Math.max(k - Math.abs(a - b), 0) / k;
      a = Math.min(a, b) - (h * h * k) / 4;
    }
    return a;
  };

function gradient(field: Field, p: THREE.Vector3, out: THREE.Vector3) {
  const e = 0.002;
  return out
    .set(
      field(p.x + e, p.y, p.z) - field(p.x - e, p.y, p.z),
      field(p.x, p.y + e, p.z) - field(p.x, p.y - e, p.z),
      field(p.x, p.y, p.z + e) - field(p.x, p.y, p.z - e),
    )
    .normalize();
}

/** Closed smooth mesh of `field` inside `box`, by naive surface nets. */
export function meshField(
  field: Field,
  box: THREE.Box3,
  cell: number,
): THREE.BufferGeometry {
  const size = box.getSize(new THREE.Vector3());
  const nx = Math.ceil(size.x / cell) + 1,
    ny = Math.ceil(size.y / cell) + 1,
    nz = Math.ceil(size.z / cell) + 1;
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  const values = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++)
        values[at(i, j, k)] = field(
          box.min.x + i * cell,
          box.min.y + j * cell,
          box.min.z + k * cell,
        );
  const vertices = new Int32Array(values.length).fill(-1);
  const positions: number[] = [],
    normals: number[] = [],
    indices: number[] = [];
  const p = new THREE.Vector3(),
    n = new THREE.Vector3();
  const steps = [1, nx, nx * ny];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const base = at(i, j, k);
        p.set(0, 0, 0);
        let crossings = 0;
        for (let corner = 0; corner < 8; corner++)
          for (let axis = 0; axis < 3; axis++) {
            if (corner & (1 << axis)) continue;
            const bits = [corner & 1, (corner >> 1) & 1, corner >> 2];
            const from =
              base + bits[0]! + bits[1]! * steps[1]! + bits[2]! * steps[2]!;
            const a = values[from]!,
              b = values[from + steps[axis]!]!;
            if (a < 0 === b < 0) continue;
            bits[axis] = a / (a - b);
            p.x += bits[0]!;
            p.y += bits[1]!;
            p.z += bits[2]!;
            crossings++;
          }
        if (!crossings) continue;
        p.divideScalar(crossings);
        p.set(p.x + i, p.y + j, p.z + k)
          .multiplyScalar(cell)
          .add(box.min);
        // Slide onto the real surface, so a coarse grid still looks round.
        for (let step = 0; step < 3; step++)
          p.addScaledVector(
            gradient(field, p, n),
            -THREE.MathUtils.clamp(field(p.x, p.y, p.z), -cell / 2, cell / 2),
          );
        gradient(field, p, n);
        vertices[base] = positions.length / 3;
        positions.push(p.x, p.y, p.z);
        normals.push(n.x, n.y, n.z);
      }
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++)
        for (let axis = 0; axis < 3; axis++) {
          const base = at(i, j, k);
          const inside = values[base]! < 0;
          if (inside === values[base + steps[axis]!]! < 0) continue;
          const u = steps[(axis + 1) % 3]!,
            v = steps[(axis + 2) % 3]!;
          const quad = [base, base - u, base - u - v, base - v].map(
            (index) => vertices[index]!,
          );
          if (!inside) quad.reverse();
          const [a, b, c, d] = quad as [number, number, number, number];
          indices.push(a, b, c, a, c, d);
        }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}
