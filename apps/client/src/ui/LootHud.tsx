import { NORMAL_LOOT_POINTS } from '@sh/shared';
import type { TrainingSnapshot } from '@sh/shared';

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
      {delivered
        ? `¡Caca depositada! +${NORMAL_LOOT_POINTS} puntos`
        : item.carrierId === actor.id
          ? 'Lleva la caca al inodoro norte o sur'
          : item.state === 'recovery_pending'
            ? `Recuperando caca - ${item.recoveryRemaining.toFixed(1)} s`
            : carrier
              ? `${carrier.name} lleva la caca`
              : session.loot.targets[actor.id]
                ? touch
                  ? 'Recogiendo la caca'
                  : `${key} - Recoger caca`
                : touch
                  ? 'Busca la caca en el patio central y pasa sobre ella'
                  : `Busca la caca normal en el patio central - ${key} para recoger`}
    </div>
  );
}
