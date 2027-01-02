import { NO_ABILITIES } from '@sh/shared';
import type { Ability, PlayerInput } from '@sh/shared';

export function isEditing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    !!target.closest('input,textarea,select,[contenteditable="true"]')
  );
}
/** How long a pee press waits for the stream: cooldown ending, or the host. */
const PEE_WAIT_MS = 800;
/** Quick repeated presses must not cut the stream that the first one opened. */
const PEE_STOP_MS = 300;

export function createPlayerInput(
  actions: {
    gameplayEnabled?(): boolean;
    toggleDebug(): void;
    reset(): void;
    impact(): void;
    menu?(): void;
    /** True while the player's stream is running. */
    channeling?(): boolean;
  },
  target: Window = window,
) {
  const held = new Set<string>();
  let jump = false;
  let interact = false;
  let grab = false;
  let seq = 0;
  let movementChord = '';
  let movementYaw = 0;
  let selected: Exclude<Ability, 'dash'> | null = null;
  /** One press keeps the stream open until it runs out. */
  let pee: { since: number; seen: boolean } | null = null;
  let pad = { right: 0, forward: 0, active: false };
  let touch = { ...pad };
  let cursor: { x: number; y: number } | null = null;
  let pressed = { vomitPressed: false, trapPressed: false, dashPressed: false };
  function clear() {
    held.clear();
    jump = false;
    interact = false;
    grab = false;
    pee = null;
    pad = { right: 0, forward: 0, active: false };
    touch = { ...pad };
    cursor = null;
    movementChord = '';
    pressed = { vomitPressed: false, trapPressed: false, dashPressed: false };
  }
  /** Every ability fires on the press; the click repeats the last one. */
  function useAbility(ability: Ability) {
    if (ability !== 'dash') selected = ability;
    if (ability === 'pee') {
      const now = performance.now();
      if (!pee) pee = { since: now, seen: false };
      else if (now - pee.since > PEE_STOP_MS) pee = null;
      return;
    }
    pee = null;
    if (ability === 'vomit') pressed.vomitPressed = true;
    else if (ability === 'trap') pressed.trapPressed = true;
    else pressed.dashPressed = true;
  }
  function peeHeld(): boolean {
    if (!pee) return false;
    if (actions.channeling?.()) pee.seen = true;
    else if (pee.seen || performance.now() - pee.since > PEE_WAIT_MS)
      pee = null;
    return !!pee;
  }
  function down(event: KeyboardEvent) {
    if (event.code === 'F2') {
      event.preventDefault();
      if (!event.repeat) actions.toggleDebug();
      return;
    }
    if (actions.gameplayEnabled && !actions.gameplayEnabled()) return;
    if (isEditing(event.target)) return;
    if (event.code === 'Escape' && !event.repeat) actions.menu?.();
    if (
      [
        'KeyF',
        'KeyW',
        'KeyA',
        'KeyS',
        'KeyD',
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
        'KeyE',
        'KeyQ',
        'KeyR',
        'ShiftLeft',
        'ShiftRight',
      ].includes(event.code)
    ) {
      event.preventDefault();
      held.add(event.code);
      if (!event.repeat) {
        if (event.code === 'Space') jump = true;
        if (event.code === 'KeyF') interact = grab = true;
        if (event.code === 'KeyQ') useAbility('pee');
        if (event.code === 'KeyE') useAbility('vomit');
        if (event.code === 'KeyR') useAbility('trap');
        if (event.code.startsWith('Shift')) useAbility('dash');
      }
    }
    if (!event.repeat && event.code === 'KeyI') actions.impact();
  }
  function up(event: KeyboardEvent) {
    held.delete(event.code);
  }
  function focus(event: FocusEvent) {
    if (isEditing(event.target)) clear();
  }
  function pointerDown(event: PointerEvent) {
    if (actions.gameplayEnabled && !actions.gameplayEnabled()) return;
    if (event.pointerType === 'touch') return;
    if (!(event.target instanceof HTMLCanvasElement)) return;
    if (
      event.target.dataset.inspection &&
      event.target.dataset.inspection !== 'gameplay'
    )
      return;
    if (
      event.defaultPrevented ||
      (document.pointerLockElement !== event.target &&
        event.target.dataset.cameraFallback !== 'true')
    )
      return;
    if (event.button === 0) {
      cursor = { x: event.clientX, y: event.clientY };
      if (selected) useAbility(selected);
    }
    if (event.button === 2) {
      event.preventDefault();
      cursor = null;
    }
  }
  function pointerMove(event: PointerEvent) {
    if (event.pointerType === 'touch') return;
    if (!(event.target instanceof HTMLCanvasElement)) return;
    if (document.pointerLockElement === event.target) {
      cursor = null;
      return;
    }
    cursor = event.buttons & 2 ? null : { x: event.clientX, y: event.clientY };
  }
  function context(event: MouseEvent) {
    if (event.target instanceof HTMLCanvasElement) event.preventDefault();
  }
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  target.addEventListener('blur', clear);
  document.addEventListener('focusin', focus);
  target.addEventListener('pointerdown', pointerDown);
  target.addEventListener('pointercancel', clear);
  target.addEventListener('pointermove', pointerMove);
  target.addEventListener('contextmenu', context);
  return {
    setGamepad(value: typeof pad) {
      pad = value;
    },
    setTouch(value: typeof touch) {
      touch = value;
    },
    pressJump() {
      jump = true;
    },
    pressInteract() {
      interact = true;
    },
    pressGrab() {
      grab = true;
    },
    clear,
    useAbility,
    selectedSkill: () => selected,
    pointer: () => cursor,
    read(
      yaw: number,
      aim?: { x: number; z: number },
      stableMovement = false,
    ): PlayerInput {
      const right =
        pad.right ||
        touch.right ||
        Number(held.has('KeyD') || held.has('ArrowRight')) -
          Number(held.has('KeyA') || held.has('ArrowLeft'));
      const forward =
        pad.forward ||
        touch.forward ||
        Number(held.has('KeyW') || held.has('ArrowUp')) -
          Number(held.has('KeyS') || held.has('ArrowDown'));
      const length = Math.max(1, Math.hypot(right, forward));
      const chord = `${right}:${forward}`;
      if (chord !== movementChord) {
        movementYaw = yaw;
        movementChord = chord;
      }
      const inputYaw = stableMovement ? movementYaw : yaw;
      const result: PlayerInput = {
        seq: seq++,
        moveX:
          (right * Math.cos(inputYaw) - forward * Math.sin(inputYaw)) / length,
        moveZ:
          (-right * Math.sin(inputYaw) - forward * Math.cos(inputYaw)) / length,
        jumpPressed: jump,
        interactPressed: interact,
        grabPressed: grab,
        abilities: {
          ...NO_ABILITIES,
          ...pressed,
          peeHeld: peeHeld(),
          headPoopArmed: selected === 'trap',
        },
        ...(pad.active || touch.active
          ? { aim: { x: -Math.sin(yaw), z: -Math.cos(yaw) } }
          : aim
            ? { aim }
            : {}),
      };
      jump = false;
      interact = false;
      grab = false;
      pressed = { vomitPressed: false, trapPressed: false, dashPressed: false };
      return result;
    },
    dispose() {
      clear();
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      target.removeEventListener('blur', clear);
      document.removeEventListener('focusin', focus);
      target.removeEventListener('pointerdown', pointerDown);
      target.removeEventListener('pointercancel', clear);
      target.removeEventListener('pointermove', pointerMove);
      target.removeEventListener('contextmenu', context);
    },
  };
}
