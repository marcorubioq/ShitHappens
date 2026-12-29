import type { TrainingSnapshot } from '@sh/shared';

export function LootHud({ session }: { session: TrainingSnapshot }) {
  if (!session.loot) return null;
  const actor = session.participants[0]!,
    item = session.loot.items[0];
  if (!item) return null;
  const carrier = session.participants.find((p) => p.id === item.carrierId);
  return (
    <div
      className="loot-hud"
      role="status"
      aria-label="Mercancia"
      data-state={item.state}
      data-carrier={item.carrierId ?? ''}
      data-target={session.loot.targets[actor.id] ?? ''}
    >
      {item.carrierId === actor.id
        ? 'Llevas una caca - conserva el equilibrio'
        : item.state === 'recovery_pending'
          ? `Recuperando caca - ${item.recoveryRemaining.toFixed(1)} s`
          : carrier
            ? `${carrier.name} lleva la caca`
            : session.loot.targets[actor.id]
              ? 'F - Recoger caca'
              : 'Busca la caca normal en el patio central - F para recoger'}
    </div>
  );
}
