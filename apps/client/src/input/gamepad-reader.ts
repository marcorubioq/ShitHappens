/** Standard Gamepad layout; normalized radial sticks preserve analog speed. */
export const GAMEPAD_DEADZONE = 0.18;
export function gamepadStick(x = 0, y = 0): { x: number; y: number } {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
  const length = Math.hypot(x, y);
  if (length <= GAMEPAD_DEADZONE) return { x: 0, y: 0 };
  const scale =
    Math.min(1, (length - GAMEPAD_DEADZONE) / (1 - GAMEPAD_DEADZONE)) / length;
  return { x: x * scale, y: y * scale };
}
export class GamepadReader {
  private identity = '';
  private previous: boolean[] = [];
  private armed = false;
  reset() {
    this.armed = false;
  }
  sample(pad: Gamepad | null) {
    if (!pad || !pad.connected || pad.mapping !== 'standard') {
      this.identity = '';
      this.previous = [];
      this.armed = false;
      return null;
    }
    const identity = `${pad.index}:${pad.id}`;
    if (identity !== this.identity) {
      this.identity = identity;
      this.previous = [];
      this.armed = false;
    }
    const buttons = pad.buttons.map((b) => b.pressed || b.value > 0.55);
    const move = gamepadStick(pad.axes[0], pad.axes[1]);
    const look = gamepadStick(pad.axes[2], pad.axes[3]);
    if (!buttons.some(Boolean) && !move.x && !move.y && !look.x && !look.y)
      this.armed = true;
    const pressed = buttons.map(
      (held, i) => this.armed && held && !this.previous[i],
    );
    this.previous = buttons;
    return {
      move: this.armed ? move : { x: 0, y: 0 },
      look: this.armed ? look : { x: 0, y: 0 },
      buttons: this.armed ? buttons : buttons.map(() => false),
      pressed,
    };
  }
}
