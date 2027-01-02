import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { NORMAL_LOOT_POINTS } from '@sh/shared';
import type { TrainingSnapshot } from '@sh/shared';
import { deliveryInfo, ENDS } from '../delivery';

export function LootHud({
  session,
  gamepad = false,
  touch = false,
}: {
  session: TrainingSnapshot;
  gamepad?: boolean;
  touch?: boolean;
}) {
  if (!session.loot) return null;
  const key = gamepad ? 'X/□' : 'F';
  const actor = session.participants[0]!,
    item = session.loot.items[0];
  if (!item) return null;
  const carrier = session.participants.find((p) => p.id === item.carrierId);
  const delivered = session.loot.events.some(
    (event) => event.kind === 'delivered' && event.actorId === actor.id,
  );
  const info = deliveryInfo(session);
  const open = info && ENDS[info.active]!;
  return (
    <div
      className="loot-hud"
      role="status"
      aria-label="Mercancia"
      data-state={item.state}
      data-carrier={item.carrierId ?? ''}
      data-x={item.position.x.toFixed(2)}
      data-z={item.position.z.toFixed(2)}
      data-target={session.loot.targets[actor.id] ?? ''}
    >
      {info && open && (
        <div
          className={`delivery ${info.warning ? 'warning' : ''}`}
          style={{ '--end': open.color } as CSSProperties}
          data-active={info.active}
        >
          <b>{open.letter}</b>
          <span>
            {info.warning
              ? `CAMBIA A ${ENDS[info.next]!.letter} EN ${Math.ceil(info.remaining)}`
              : `ENTREGA EN ${open.letter}`}
          </span>
          <i style={{ transform: `scaleX(${info.share})` }} />
        </div>
      )}
      {delivered
        ? `¡Caca depositada! +${NORMAL_LOOT_POINTS} puntos`
        : item.carrierId === actor.id
          ? open
            ? `Sigue la flecha: lleva la caca al baño ${open.letter}`
            : 'Lleva la caca al inodoro norte o sur'
          : item.state === 'recovery_pending'
            ? `Recuperando caca - ${item.recoveryRemaining.toFixed(1)} s`
            : carrier
              ? `${carrier.name} lleva la caca`
              : session.loot.targets[actor.id]
                ? touch
                  ? 'Recogiendo la caca'
                  : `${key} - Recoger caca`
                : touch
                  ? `Busca la caca en el ${info ? 'centro, arriba,' : 'patio central'} y pasa sobre ella`
                  : `Busca la caca normal en el ${info ? 'centro, arriba' : 'patio central'} - ${key} para recoger`}
    </div>
  );
}

/** Big notice, for a moment, whenever the other end opens. */
export function DeliveryBanner({ session }: { session: TrainingSnapshot }) {
  const active = session.loot?.delivery?.active;
  const before = useRef(active);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (before.current === active) return;
    const first = before.current === undefined;
    before.current = active;
    if (!active || first) return;
    setShown(true);
    const timer = setTimeout(() => setShown(false), 1800);
    return () => clearTimeout(timer);
  }, [active]);
  const end = active && ENDS[active];
  if (!shown || !end) return null;
  return (
    <div
      className="delivery-banner"
      role="alert"
      style={{ '--end': end.color } as CSSProperties}
    >
      ¡Ahora en <b>{end.letter}</b>!
    </div>
  );
}
