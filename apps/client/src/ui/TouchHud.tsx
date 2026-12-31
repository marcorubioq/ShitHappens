import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent, ReactNode } from 'react';
import type { Ability, CombatSnapshot } from '@sh/shared';
import type { LabController } from './controller';
import { enterFullscreen, touchStick } from '../input/touch-controls';
import type { TouchControls } from '../input/touch-controls';
import './touch.css';

const STICK_RADIUS = 52;

/** Follows one finger from its first contact until it lifts, wherever it goes. */
function useFinger(handlers: {
  down?(event: PointerEvent<HTMLElement>): void;
  move?(event: PointerEvent<HTMLElement>, dx: number, dy: number): void;
  up?(): void;
}) {
  const finger = useRef<{ id: number; x: number; y: number } | null>(null);
  const end = (event: PointerEvent<HTMLElement>) => {
    if (finger.current?.id !== event.pointerId) return;
    finger.current = null;
    handlers.up?.();
  };
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (finger.current) return;
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      finger.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
      handlers.down?.(event);
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      const last = finger.current;
      if (last?.id !== event.pointerId) return;
      const dx = event.clientX - last.x,
        dy = event.clientY - last.y;
      last.x = event.clientX;
      last.y = event.clientY;
      handlers.move?.(event, dx, dy);
    },
    onPointerUp: end,
    onPointerCancel: end,
    onLostPointerCapture: end,
  };
}

function Stick({ touch }: { touch: TouchControls }) {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLElement>(null);
  const origin = useRef({ x: 0, y: 0 });
  const finger = useFinger({
    down(event) {
      origin.current = { x: event.clientX, y: event.clientY };
      const zone = event.currentTarget.getBoundingClientRect();
      if (!base.current) return;
      base.current.dataset.held = 'true';
      base.current.style.left = `${event.clientX - zone.left}px`;
      base.current.style.top = `${event.clientY - zone.top}px`;
    },
    move(event) {
      const dx = event.clientX - origin.current.x,
        dy = event.clientY - origin.current.y;
      const value = touchStick(dx, dy, STICK_RADIUS);
      touch.move(value.x, value.y);
      const limit = Math.min(1, STICK_RADIUS / (Math.hypot(dx, dy) || 1));
      if (knob.current)
        knob.current.style.transform = `translate(${dx * limit}px, ${dy * limit}px)`;
    },
    up() {
      touch.move(0, 0);
      if (knob.current) knob.current.style.transform = '';
      if (!base.current) return;
      delete base.current.dataset.held;
      base.current.style.left = base.current.style.top = '';
    },
  });
  return (
    <div className="touch-move" data-testid="touch-move" {...finger}>
      <div className="touch-stick" ref={base}>
        <i ref={knob} />
      </div>
    </div>
  );
}

function ActionButton({
  touch,
  id,
  name,
  icon,
  down,
  up,
  cooldown = 0,
  recharge = 1,
  gauge,
  dimmed = false,
  selected = false,
}: {
  touch: TouchControls;
  id: string;
  name: string;
  icon: ReactNode;
  down(): void;
  up?(): void;
  cooldown?: number;
  recharge?: number;
  /** Charge or remaining amount from 0 to 1 while the ability is in use. */
  gauge?: number | undefined;
  dimmed?: boolean;
  selected?: boolean;
}) {
  const [held, setHeld] = useState(false);
  const [readyCount, setReadyCount] = useState(0);
  const cooling = cooldown > 0;
  const wasCooling = useRef(cooling);
  useEffect(() => {
    if (wasCooling.current && !cooling) setReadyCount((count) => count + 1);
    wasCooling.current = cooling;
  }, [cooling]);
  const finger = useFinger({
    down() {
      setHeld(true);
      down();
    },
    move: (_event, dx, dy) => touch.look(dx, dy),
    up() {
      setHeld(false);
      up?.();
    },
  });
  const fill = cooling
    ? 1 - Math.min(1, cooldown / recharge)
    : (gauge ?? (dimmed ? 0 : 1));
  return (
    <button
      type="button"
      tabIndex={-1}
      className="touch-button"
      data-testid={`touch-${id}`}
      data-state={cooling ? 'cooling' : gauge !== undefined ? 'using' : 'ready'}
      data-cooldown={cooldown.toFixed(2)}
      data-held={held}
      data-dimmed={dimmed || cooling}
      data-selected={selected}
      aria-label={cooling ? `${name}, ${cooldown.toFixed(1)} s` : name}
      style={{ '--fill': fill } as CSSProperties}
      {...finger}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r="46" />
        <circle className="fill" cx="50" cy="50" r="46" pathLength="1" />
      </svg>
      <span className="touch-icon" aria-hidden="true">
        {icon}
      </span>
      {cooling ? (
        <strong>
          {cooldown < 1 ? cooldown.toFixed(1) : Math.ceil(cooldown)}
        </strong>
      ) : (
        <small>{name}</small>
      )}
      {readyCount > 0 && <i key={readyCount} className="touch-flash" />}
    </button>
  );
}

export function TouchHud({
  controller,
  combat,
  respawning,
}: {
  controller: LabController;
  combat: CombatSnapshot;
  respawning: boolean;
}) {
  const touch = controller.touch;
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement);
  useEffect(() => {
    const change = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', change);
    return () => {
      document.removeEventListener('fullscreenchange', change);
      touch.reset();
    };
  }, [touch]);
  const look = useFinger({ move: (_event, dx, dy) => touch.look(dx, dy) });
  const { participants, loot } = controller.training();
  const human = participants[0]!.id;
  const state = combat.actors[human];
  const body = controller.snapshot();
  const held = !!state?.grabbedBy;
  const blocked =
    respawning ||
    (state?.stunRemaining ?? 0) > 0 ||
    held ||
    !!state?.grabMiss ||
    ['downed', 'recovering', 'fallen'].includes(body.state);
  const hanging = body.state === 'hanging';
  const selected = controller.selectedSkill();
  const { config } = combat;
  const ability = (id: Ability, recharge: number) => ({
    touch,
    id,
    cooldown: state?.cooldowns[id] ?? 0,
    recharge,
    dimmed: blocked || hanging || !!state?.grab,
    selected: selected === id,
  });
  return (
    <div
      className="touch-hud"
      aria-label="Controles táctiles"
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="touch-look" data-testid="touch-look" {...look} />
      <Stick touch={touch} />
      <div className="touch-top">
        <button
          type="button"
          className="secondary"
          onClick={() => controller.openMenu()}
        >
          Menú
        </button>
        {!fullscreen && document.fullscreenEnabled && (
          <button
            type="button"
            className="secondary"
            aria-label="Pantalla completa"
            onClick={() => void enterFullscreen()}
          >
            ⛶
          </button>
        )}
      </div>
      <div className="touch-actions">
        <ActionButton
          {...ability('pee', config.peeCooldown)}
          name="Mear"
          icon="💦"
          gauge={
            state?.channeling
              ? state.channelRemaining / config.peeMaxSeconds
              : undefined
          }
          down={() => touch.press('pee')}
          up={() => touch.release('pee')}
        />
        <ActionButton
          {...ability('vomit', config.vomitCooldown)}
          name="Vomitar"
          icon="🤮"
          gauge={state?.vomitCharging ? (state.vomitCharge ?? 0) : undefined}
          down={() => touch.press('vomit')}
          up={() => touch.release('vomit')}
        />
        <ActionButton
          {...ability('trap', config.trapCooldown)}
          name="Cagar"
          icon="💩"
          down={() => touch.press('trap')}
        />
        <ActionButton
          touch={touch}
          id="grab"
          name={held ? '¡Suéltate!' : 'Agarrar'}
          icon="✊"
          cooldown={state?.grab || held ? 0 : (state?.grabCooldown ?? 0)}
          recharge={config.grabCooldown}
          gauge={
            held
              ? (state?.grabEscape ?? 0)
              : state?.grab
                ? state.grab.remaining / config.grabSeconds
                : undefined
          }
          dimmed={
            !state?.grab &&
            !held &&
            (blocked || hanging || loot?.items[0]?.carrierId === human)
          }
          down={touch.grab}
        />
        <ActionButton
          {...ability('dash', config.dashCooldown)}
          dimmed={blocked || hanging || !!state?.grab || !!state?.airDashUsed}
          name="Peo"
          icon="💨"
          down={touch.dash}
        />
        <ActionButton
          touch={touch}
          id="jump"
          name={hanging ? 'Subir' : 'Saltar'}
          icon="⬆"
          dimmed={blocked}
          down={touch.jump}
        />
      </div>
    </div>
  );
}
