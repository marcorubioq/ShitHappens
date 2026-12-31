import { useState } from 'react';
import { LOOT_FIELDS, validateLoot } from '@sh/shared';
import type { LootConfig, LootSnapshot } from '@sh/shared';
import type { LabController } from './controller';

export function LootDebug({
  controller,
  loot,
}: {
  controller: LabController;
  loot: LootSnapshot;
}) {
  const [draft, setDraft] = useState<LootConfig>({ ...loot.config });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return (
    <details>
      <summary>Mercancia normal L2</summary>
      {Object.entries(LOOT_FIELDS).map(
        ([key, [label, unit, min, max, step]]) => (
          <label className="field" key={key}>
            {label} - {unit}
            <input
              type="number"
              aria-label={label}
              min={min}
              max={max}
              step={step}
              value={draft[key as keyof typeof LOOT_FIELDS]}
              onChange={(e) =>
                setDraft({ ...draft, [key]: e.target.valueAsNumber })
              }
            />
          </label>
        ),
      )}
      <label>
        <input
          type="checkbox"
          checked={draft.autoPickup}
          onChange={(e) => setDraft({ ...draft, autoPickup: e.target.checked })}
        />
        Recogida automatica
      </label>
      <button
        disabled={busy}
        onClick={() => {
          try {
            validateLoot(draft);
            setBusy(true);
            setError('');
            void controller
              .applyLootConfig(draft)
              .catch((e) => setError(String(e)))
              .finally(() => setBusy(false));
          } catch (e) {
            setError(String(e));
          }
        }}
      >
        Aplicar mercancia y reiniciar
      </button>
      <p role="status">{error}</p>
      <p>
        {loot.items
          .map((i) => `${i.id}: ${i.state} / ${i.carrierId ?? 'sin portador'}`)
          .join(', ')}
      </p>
    </details>
  );
}
