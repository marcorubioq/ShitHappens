import { NO_ABILITIES, validateInput } from '@sh/shared';
import type { PlayerInput } from '@sh/shared';

/** Longest host stall that a guest's press survives. */
const PRESS_MS = 1000;
const NO_PRESSES = {
  vomitPressed: false,
  trapPressed: false,
  dashPressed: false,
};

/** Held inputs survive lower packet frequency; reliable edges are consumed exactly once. */
export class RemoteInputBuffer {
  private latest: PlayerInput | undefined;
  private receivedAt = -Infinity;
  private pressedAt = -Infinity;
  private lastState = -1;
  private lastAction = -1;
  private seq = 0;
  private jump = false;
  private interact = false;
  private grab = false;
  private edges = { ...NO_PRESSES };
  receive(input: PlayerInput, now: number, action = false) {
    validateInput(input);
    if (action) {
      if (input.seq <= this.lastAction) return;
      this.lastAction = input.seq;
      this.pressedAt = now;
      this.jump ||= input.jumpPressed;
      this.interact ||= input.interactPressed ?? false;
      this.grab ||= input.grabPressed ?? false;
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
    // A slow host frame must not swallow a press. Held controls still expire.
    const press = now - this.pressedAt < PRESS_MS;
    const aim = (press ? this.latest : latest)?.aim;
    const result: PlayerInput = {
      seq: this.seq++,
      moveX: latest?.moveX ?? 0,
      moveZ: latest?.moveZ ?? 0,
      jumpPressed: press && this.jump,
      interactPressed: press && this.interact,
      grabPressed: press && this.grab,
      ...(aim ? { aim } : {}),
      abilities: {
        ...NO_ABILITIES,
        ...latest?.abilities,
        // Presses only come from reliable actions, never from held state.
        ...(press ? this.edges : NO_PRESSES),
      },
    };
    this.jump = false;
    this.interact = false;
    this.grab = false;
    this.edges = { ...NO_PRESSES };
    return result;
  }
  clear() {
    this.latest = undefined;
    this.receivedAt = this.pressedAt = -Infinity;
    this.lastState = this.lastAction = -1;
    this.jump = false;
    this.interact = false;
    this.grab = false;
    this.edges = { ...NO_PRESSES };
  }
}
