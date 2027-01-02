import { GamepadReader } from './gamepad-reader';
import { createGamepadMenu } from './gamepad-menu';
import type { createPlayerInput } from './player-input';
export interface GamepadStatus {
  connected: boolean;
  active: boolean;
  supported: boolean;
}
export function createGamepadControls(actions: {
  input: ReturnType<typeof createPlayerInput>;
  gameplay(): boolean;
  menuOpen(): boolean;
  menu(): void;
  look(x: number, y: number, dt: number): void;
  zoom(value: number, dt: number): void;
  recenter(): void;
}) {
  const reader = new GamepadReader();
  const menu = createGamepadMenu();
  const status: GamepadStatus = {
    connected: false,
    active: false,
    supported: false,
  };
  let hadPad = false,
    wasGameplay = false,
    scoreboard = false;
  let focused = document.hasFocus();
  const neutral = () =>
    actions.input.setGamepad({
      right: 0,
      forward: 0,
      active: false,
    });
  const ui = (detail: { scoreboard?: boolean; toggleHud?: boolean }) =>
    window.dispatchEvent(new CustomEvent('sh:gamepad-ui', { detail }));
  const keyboard = () => {
    menu.reset();
    status.active = false;
    neutral();
  };
  const mouse = (event: MouseEvent) => {
    if (event.movementX || event.movementY) keyboard();
  };
  const blur = () => {
    focused = false;
    reader.reset();
    actions.input.clear();
    scoreboard = false;
    ui({ scoreboard: false });
  };
  const focus = () => {
    focused = true;
    reader.reset();
  };
  window.addEventListener('keydown', keyboard);
  window.addEventListener('pointerdown', keyboard);
  window.addEventListener('mousemove', mouse);
  window.addEventListener('blur', blur);
  window.addEventListener('focus', focus);
  const visibility = () => {
    reader.reset();
    actions.input.clear();
  };
  document.addEventListener('visibilitychange', visibility);
  return {
    status: () => ({ ...status }),
    update(dt: number) {
      let pads: (Gamepad | null)[] = [];
      try {
        pads = [...(navigator.getGamepads?.() ?? [])];
      } catch {
        /* Permissions Policy may disable the API. */
      }
      const pad =
        pads.find((p) => p?.connected && p.mapping === 'standard') ?? null;
      status.connected = pads.some((p) => p?.connected);
      status.supported = !!pad;
      if (hadPad && !pad) {
        actions.input.clear();
        menu.reset();
        status.active = false;
        scoreboard = false;
        ui({ scoreboard: false });
      }
      hadPad = !!pad;
      const gameplay = actions.gameplay() && focused && !document.hidden;
      if (gameplay !== wasGameplay) {
        reader.reset();
        menu.reset();
      }
      wasGameplay = gameplay;
      const s = reader.sample(pad);
      neutral();
      if (!s || !focused || document.hidden) {
        reader.reset();
        return;
      }
      const { pressed: pressed, buttons: buttons, move, look } = s;
      if (buttons.some(Boolean) || move.x || move.y || look.x || look.y)
        status.active = true;
      if (!status.active) return;
      if (pressed[9]) {
        actions.input.clear();
        reader.reset();
        if (actions.menuOpen()) menu.update(0, 0, false, true);
        else actions.menu();
        return;
      }
      if (!gameplay) {
        if (actions.menuOpen()) {
          const dx = Number(buttons[15]) - Number(buttons[14]);
          const dy = Number(buttons[13]) - Number(buttons[12]);
          const stick = move.x || move.y ? move : look;
          menu.update(
            dx || dy ? dx : stick.x,
            dx || dy ? dy : stick.y,
            !!pressed[0],
            !!pressed[2],
          );
        }
        return;
      }
      if (pressed[7] || pressed[12]) actions.input.useAbility('pee');
      if (pressed[5] || pressed[15]) actions.input.useAbility('vomit');
      if (pressed[4] || pressed[13]) actions.input.useAbility('trap');
      if (pressed[14]) ui({ toggleHud: true });
      if (pressed[0]) actions.input.pressJump();
      if (pressed[2]) {
        actions.input.pressInteract();
        actions.input.pressGrab();
      }
      if (pressed[1]) actions.input.useAbility('dash');
      if (pressed[11]) actions.recenter();
      actions.input.setGamepad({
        right: move.x,
        forward: -move.y,
        active: true,
      });
      actions.look(look.x, buttons[6] ? 0 : look.y, dt);
      if (buttons[6]) actions.zoom(look.y, dt);
      if (scoreboard !== !!buttons[8]) {
        scoreboard = !!buttons[8];
        ui({ scoreboard });
      }
    },
    dispose() {
      menu.reset();
      neutral();
      window.removeEventListener('keydown', keyboard);
      window.removeEventListener('pointerdown', keyboard);
      window.removeEventListener('mousemove', mouse);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', visibility);
    },
  };
}
