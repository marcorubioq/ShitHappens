import { NO_ABILITIES, validateInput } from '@sh/shared';
import type { PlayerInput } from '@sh/shared';

/** Held inputs survive lower packet frequency; reliable edges are consumed exactly once. */
export class RemoteInputBuffer {
  private latest: PlayerInput | undefined;
  private receivedAt = -Infinity;
  private lastState = -1;
  private lastAction = -1;
  private seq = 0;
  private jump = false;
  private interact = false;
  private edges = {
    vomitPressed: false,
    trapPressed: false,
    dashPressed: false,
  };
  receive(input: PlayerInput, now: number, action = false) {
    validateInput(input);
    if (action) {
      if (input.seq <= this.lastAction) return;
      this.lastAction = input.seq;
      this.jump ||= input.jumpPressed;
      this.interact ||= input.interactPressed ?? false;
      for (const key of ['vomitPressed', 'trapPressed', 'dashPressed'] as const)
        this.edges[key] ||= input.abilities?.[key] ?? false;
    }
    if (input.seq > this.lastState) {
      this.latest = structuredClone(input);
      this.lastState = input.seq;
      this.receivedAt = now;
    }
  }
  consume(now: number): PlayerInput {
    const fresh = now - this.receivedAt < 250;
    const latest = fresh ? this.latest : undefined;
    const result: PlayerInput = {
      seq: this.seq++,
      moveX: latest?.moveX ?? 0,
      moveZ: latest?.moveZ ?? 0,
      jumpPressed: fresh && this.jump,
      interactPressed: fresh && this.interact,
      ...(latest?.aim ? { aim: latest.aim } : {}),
      abilities: {
        ...NO_ABILITIES,
        ...latest?.abilities,
        ...this.edges,
        peeHeld: fresh && (latest?.abilities?.peeHeld ?? false),
      },
    };
    if (!fresh) result.abilities = { ...NO_ABILITIES };
    this.jump = false;
    this.interact = false;
    this.edges = {
      vomitPressed: false,
      trapPressed: false,
      dashPressed: false,
    };
    return result;
  }
  clear() {
    this.latest = undefined;
    this.receivedAt = -Infinity;
    this.lastState = this.lastAction = -1;
    this.jump = false;
    this.interact = false;
    this.edges = {
      vomitPressed: false,
      trapPressed: false,
      dashPressed: false,
    };
  }
}
