import {
  arenaHeight,
  arenaLedge,
  lootLayout,
  type ParticipantSnapshot,
  type TrainingSnapshot,
} from '@sh/shared';

const STEP = 1 / 60;
/** El cuerpo tiene ancho: puede apoyarse o rebotar en un borde sin estar encima. */
const BODY_MARGIN = 0.2;
/** Más lento que esto todavía puede ser un salto tardío (coyote time). */
const MIN_FALL_SPEED = 1.8;
const DIAGONAL = Math.SQRT1_2;
const DRIFT = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [DIAGONAL, DIAGONAL],
  [DIAGONAL, -DIAGONAL],
  [-DIAGONAL, DIAGONAL],
  [-DIAGONAL, -DIAGONAL],
] as const;

/**
 * Predice si una caída ya no tiene vuelta: sigue la trayectoria con las mismas
 * consultas de suelo y borde de la simulación, y deja como margen lo que el
 * jugador aún puede desviarse en el aire. Solo sirve para presentación.
 */
export function doomedFall(
  p: ParticipantSnapshot,
  options: TrainingSnapshot['options'],
  /** Lifts are where this angle puts them. */
  barAngle = 0,
): boolean {
  const c = p.character;
  if (
    p.respawning ||
    c.grounded ||
    c.grip ||
    c.state === 'hanging' ||
    c.body.velocity.y > -MIN_FALL_SPEED
  )
    return false;
  const { config } = c;
  const loot = options.arena === 'loot';
  const layout = lootLayout(options.lootMap);
  const extent = config.groundHalfExtent;
  const height = loot
    ? layout.height
    : options.arena === 'vertical'
      ? arenaHeight
      : (x: number, z: number, below = Infinity) =>
          Math.abs(x) <= extent && Math.abs(z) <= extent && below >= -0.05
            ? 0
            : null;
  const ledge = loot
    ? layout.ledge
    : options.arena === 'vertical'
      ? arenaLedge
      : () => null;
  const steering =
    c.state === 'downed'
      ? 0
      : config.acceleration *
        (c.rebounding ? config.reboundAirControl : config.airControl);
  const at = { ...c.body.position },
    v = { ...c.body.velocity };
  for (let t = 0; at.y > options.killPlane; t += STEP) {
    const reach = BODY_MARGIN + (steering * t * t) / 2;
    const feet = at.y - config.halfSegment;
    const onLift = (x: number, z: number) =>
      loot && feet + 0.3 >= (layout.liftHeight(x, z, barAngle) ?? Infinity);
    const saved = (x: number, z: number) =>
      onLift(x, z) ||
      height(x, z, feet) !== null ||
      ledge({ x, y: at.y, z }, v) !== null;
    if (saved(at.x, at.z)) return false;
    if (DRIFT.some(([x, z]) => saved(at.x + x * reach, at.z + z * reach)))
      return false;
    v.y += config.gravity * STEP;
    at.x += v.x * STEP;
    at.y += v.y * STEP;
    at.z += v.z * STEP;
  }
  return true;
}
