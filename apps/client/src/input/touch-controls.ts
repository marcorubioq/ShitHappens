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

/**
 * State behind the on-screen controls. The last device used wins: a finger
 * shows them, and a mouse or a physical keyboard hides them.
 */
export function createTouchControls(actions: {
  input: ReturnType<typeof createPlayerInput>;
  gameplay(): boolean;
  look(dx: number, dy: number): void;
  /** True while the player could pick the loot up. */
  lootInReach(): boolean;
}) {
  let active = matchMedia('(hover: none) and (pointer: coarse)').matches;
  let stick = { x: 0, y: 0 };
  let firing: TouchSkill | null = null;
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
      if (actions.gameplay()) actions.look(dx, dy);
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
    update() {
      const enabled = active && actions.gameplay();
      // Walking over the loot is enough: a thumb has no free finger for it.
      if (enabled && actions.lootInReach()) actions.input.pressInteract();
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
