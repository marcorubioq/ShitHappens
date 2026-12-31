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

/** Seconds after a drag before the camera moves on its own again. */
const FOLLOW_DELAY = 0.5;
/** Pixels a resting thumb may tremble without counting as a drag. */
const DRAG_THRESHOLD = 10;
const STEER_SPEED = 2.2;
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const ease = (angle: number, rate: number, limit: number, dt: number) => {
  const step = angle * (1 - Math.exp(-rate * dt));
  return Math.sign(step) * Math.min(Math.abs(step), limit * dt);
};

/**
 * Keeps the camera behind the player.
 *
 * The stick is relative to the camera, so simply chasing the player would spin
 * forever while the thumb points back. Ahead and sideways, the stick steers
 * the view. Pulled back, the player turns round once: the heading is held in
 * the world while the camera swings behind it. `offset` is the difference
 * between the direction the stick is read in and the camera.
 */
export function createFollow() {
  let offset = 0;
  let turningBack = false;
  return {
    get offset() {
      return offset;
    },
    reset() {
      offset = 0;
      turningBack = false;
    },
    /** Returns the camera turn for this frame, in radians. */
    update(
      stick: { x: number; y: number },
      /** Angle from the camera to the view from behind; null holds it still. */
      behind: number | null,
      manual: boolean,
      dt: number,
    ) {
      dt = Math.min(dt, 0.1);
      if (!stick.x && !stick.y) {
        offset = 0;
        turningBack = false;
        if (manual || behind === null) return 0;
        const angle = wrap(behind);
        return Math.abs(angle) < 0.05 ? 0 : ease(angle, 5, 5, dt);
      }
      if (behind === null) return 0;
      // Clockwise from straight ahead, while a camera yaw grows the other way.
      const heading = Math.atan2(stick.x, -stick.y);
      turningBack = Math.abs(heading) > (turningBack ? 1.7 : 2.2);
      if (turningBack) {
        if (manual) return 0;
        const turn = ease(wrap(offset - heading), 5, 5, dt);
        offset = wrap(offset - turn);
        return turn;
      }
      offset -= ease(offset, 5, 5, dt);
      return manual ? 0 : -STEER_SPEED * stick.x * dt;
    },
  };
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
  /** Angle to the view from behind, or null while the player is down. */
  behind(): number | null;
  /** True while the player could pick the loot up. */
  lootInReach(): boolean;
}) {
  let active = matchMedia('(hover: none) and (pointer: coarse)').matches;
  let stick = { x: 0, y: 0 };
  let firing: TouchSkill | null = null;
  const follow = createFollow();
  let quiet = FOLLOW_DELAY;
  let drag = { x: 0, y: 0 };
  function reset() {
    stick = { x: 0, y: 0 };
    firing = null;
    follow.reset();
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
      drag = { x: drag.x + dx, y: drag.y + dy };
      if (Math.hypot(drag.x, drag.y) > DRAG_THRESHOLD) {
        quiet = 0;
        drag = { x: 0, y: 0 };
      }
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
    grab() {
      if (actions.gameplay()) actions.input.pressGrab();
    },
    reset,
    /** Once per frame, so a held finger survives input.clear(). */
    update(dt: number) {
      const enabled = active && actions.gameplay();
      quiet += dt;
      const fade = Math.exp(-4 * dt);
      drag = { x: drag.x * fade, y: drag.y * fade };
      if (enabled) {
        const manual = quiet < FOLLOW_DELAY;
        const turn = follow.update(stick, actions.behind(), manual, dt);
        if (turn) actions.turn(turn);
        // Walking over the loot is enough: a thumb has no free finger for it.
        if (actions.lootInReach()) actions.input.pressInteract();
      }
      actions.input.setTouch({
        right: enabled ? stick.x : 0,
        forward: enabled ? -stick.y : 0,
        fire: enabled && firing !== null,
        active: enabled,
        offset: follow.offset,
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
