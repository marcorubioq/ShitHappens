import { NO_ABILITIES } from '@sh/shared';
import type { Ability, PlayerInput } from '@sh/shared';

export function isEditing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    !!target.closest('input,textarea,select,[contenteditable="true"]')
  );
}
export function createPlayerInput(
  actions: {
    gameplayEnabled?(): boolean;
    toggleDebug(): void;
    reset(): void;
    impact(): void;
    menu?(): void;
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
  let fireHeld = false;
  let pad = { right: 0, forward: 0, fire: false, active: false };
  let touch = {
    right: 0,
    forward: 0,
    fire: false,
    active: false,
    /** Direction the stick is read in, relative to the camera. */
    offset: 0,
  };
  let cursor: { x: number; y: number } | null = null;
  let pressed = { vomitPressed: false, trapPressed: false, dashPressed: false };
  function clear() {
    held.clear();
    jump = false;
    interact = false;
    grab = false;
    fireHeld = false;
    pad = { right: 0, forward: 0, fire: false, active: false };
    touch = { ...pad, offset: 0 };
    cursor = null;
    movementChord = '';
    pressed = { vomitPressed: false, trapPressed: false, dashPressed: false };
  }
  function useAbility(ability: Exclude<Ability, 'pee'>) {
    if (ability === 'vomit') pressed.vomitPressed = true;
    else if (ability === 'trap') pressed.trapPressed = true;
    else pressed.dashPressed = true;
  }
  function selectSkill(skill: Exclude<Ability, 'dash'>) {
    selected = skill;
    fireHeld = false;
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
        if (event.code === 'KeyQ') selectSkill('pee');
        if (event.code === 'KeyE') selectSkill('vomit');
        if (event.code === 'KeyR') selectSkill('trap');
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
      fireHeld = true;
      if (selected && selected !== 'pee') useAbility(selected);
    }
    if (event.button === 2) {
      event.preventDefault();
      cursor = null;
      fireHeld = false;
    }
  }
  function pointerUp(event: PointerEvent) {
    if (event.button === 0) {
      fireHeld = false;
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
  target.addEventListener('pointerup', pointerUp);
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
    selectSkill,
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
      const fire = fireHeld || pad.fire || touch.fire;
      const length = Math.max(1, Math.hypot(right, forward));
      const chord = `${right}:${forward}`;
      if (chord !== movementChord) {
        movementYaw = yaw;
        movementChord = chord;
      }
      const inputYaw = (stableMovement ? movementYaw : yaw) + touch.offset;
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
          peeHeld: fire && selected === 'pee',
          vomitHeld: fire && selected === 'vomit',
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
      target.removeEventListener('pointerup', pointerUp);
      target.removeEventListener('pointercancel', clear);
      target.removeEventListener('pointermove', pointerMove);
      target.removeEventListener('contextmenu', context);
    },
  };
}
