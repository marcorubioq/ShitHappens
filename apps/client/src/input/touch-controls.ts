import { isEditing } from './player-input';
import type { createPlayerInput } from './player-input';

export type TouchSkill = 'pee' | 'vomit' | 'trap';
const STICK_DEADZONE = 0.14;

/** Radial dead zone; full deflection starts at the edge of the base. */
export function touchStick(dx: number, dy: number, radius: number) {
  const length = Math.hypot(dx, dy) / radius;
  if (!Number.isFinite(length) || length <= STICK_DEADZONE)
    return { x: 0, y: 0 };
  const speed = Math.min(1, (length - STICK_DEADZONE) / (1 - STICK_DEADZONE));
  const scale = speed / (length * radius);
  return { x: dx * scale, y: dy * scale };
}

/** Seconds without a drag or an attack before the camera moves on its own. */
const FOLLOW_DELAY = 0.8;
/**
 * Turns the camera with the player, in radians. The stick is relative to the
 * camera, so chasing the player's facing while it moves would spin forever when
 * running towards the camera. While moving, only the sideways part of the stick
 * steers. Once the stick is free, the camera returns behind the player.
 */
export function followTurn(
  stick: { x: number; y: number },
  behind: number | null,
  dt: number,
) {
  if (behind === null) return 0;
  dt = Math.min(dt, 0.05);
  if (stick.x || stick.y) return -2 * stick.x * Math.abs(stick.x) * dt;
  const angle = Math.atan2(Math.sin(behind), Math.cos(behind));
  if (Math.abs(angle) < 0.05) return 0;
  const turn = angle * (1 - Math.exp(-4 * dt));
  return Math.sign(turn) * Math.min(Math.abs(turn), 3.5 * dt);
}

/**
 * State behind the on-screen controls. The last device used wins: a finger
 * shows them, and a mouse or a physical keyboard hides them.
 */
export function createTouchControls(actions: {
  input: ReturnType<typeof createPlayerInput>;
  gameplay(): boolean;
  look(dx: number, dy: number): void;
  turn(radians: number): void;
  /** Angle to the view from behind, or null while the player isn't standing. */
  behind(): number | null;
}) {
  let active = matchMedia('(hover: none) and (pointer: coarse)').matches;
  let stick = { x: 0, y: 0 };
  let firing: TouchSkill | null = null;
  let quiet = FOLLOW_DELAY;
  function reset() {
    stick = { x: 0, y: 0 };
    firing = null;
  }
  function setActive(value: boolean) {
    if (active === value) return;
    active = value;
    reset();
  }
  const pointer = (event: PointerEvent) => {
    if (event.pointerType === 'touch') setActive(true);
    else if (event.pointerType === 'mouse') setActive(false);
  };
  const keyboard = (event: KeyboardEvent) => {
    if (!isEditing(event.target)) setActive(false);
  };
  const visibility = () => {
    if (document.hidden) reset();
  };
  window.addEventListener('pointerdown', pointer, true);
  window.addEventListener('pointermove', pointer, true);
  window.addEventListener('keydown', keyboard, true);
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', visibility);
  return {
    active: () => active,
    move(x: number, y: number) {
      stick = { x, y };
    },
    look(dx: number, dy: number) {
      if (!actions.gameplay()) return;
      if (dx || dy) quiet = 0;
      actions.look(dx, dy);
    },
    press(skill: TouchSkill) {
      if (!actions.gameplay()) return;
      actions.input.selectSkill(skill);
      if (skill === 'trap') actions.input.useAbility('trap');
      else {
        firing = skill;
        if (skill === 'vomit') actions.input.useAbility('vomit');
      }
    },
    release(skill: TouchSkill) {
      if (firing === skill) firing = null;
    },
    dash() {
      if (actions.gameplay()) actions.input.useAbility('dash');
    },
    jump() {
      if (actions.gameplay()) actions.input.pressJump();
    },
    interact() {
      if (actions.gameplay()) actions.input.pressInteract();
    },
    reset,
    /** Once per frame, so a held finger survives input.clear(). */
    update(dt: number) {
      const enabled = active && actions.gameplay();
      quiet = firing ? 0 : quiet + dt;
      if (enabled && quiet >= FOLLOW_DELAY)
        actions.turn(followTurn(stick, actions.behind(), dt));
      actions.input.setTouch({
        right: enabled ? stick.x : 0,
        forward: enabled ? -stick.y : 0,
        fire: enabled && firing !== null,
        active: enabled,
      });
    },
    dispose() {
      reset();
      window.removeEventListener('pointerdown', pointer, true);
      window.removeEventListener('pointermove', pointer, true);
      window.removeEventListener('keydown', keyboard, true);
      window.removeEventListener('blur', reset);
      document.removeEventListener('visibilitychange', visibility);
    },
  };
}
export type TouchControls = ReturnType<typeof createTouchControls>;

/** Needs a recent tap. Browsers without support keep the page as it is. */
export async function enterFullscreen() {
  try {
    if (!document.fullscreenElement)
      await document.documentElement.requestFullscreen({
        navigationUI: 'hide',
      });
    await (
      screen.orientation as ScreenOrientation & {
        lock?(orientation: 'landscape'): Promise<void>;
      }
    ).lock?.('landscape');
  } catch {
    /* The match works without full screen. */
  }
}
