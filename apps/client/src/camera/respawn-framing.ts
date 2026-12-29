import type { ParticipantSnapshot, Vector3 } from '@sh/shared';

/** Keep a safe arena view during falls, then blend back without changing manual yaw. */
export class RespawnFraming {
  private last: Vector3 | null = null;
  private generation = -1;
  private blend = 0;
  update(human: ParticipantSnapshot, dt: number, extent: number) {
    const p = human.character.body.position;
    this.last ??= { ...p };
    if (this.generation !== -1 && this.generation !== human.generation)
      this.blend = 0.6;
    this.generation = human.generation;
    const overview =
      human.respawning ||
      human.character.state === 'fallen' ||
      (p.y < -0.8 && !human.character.grip);
    if (!overview && (p.y >= 0.2 || human.character.grip)) this.last = { ...p };
    const margin = extent * 0.45;
    const position = overview
      ? {
          x: Math.max(-margin, Math.min(margin, this.last.x)),
          y: 1.1,
          z: Math.max(-margin, Math.min(margin, this.last.z)),
        }
      : this.last;
    this.blend = Math.max(0, this.blend - Math.min(dt, 0.05));
    return { position, overview, relocating: this.blend > 0 };
  }
}
