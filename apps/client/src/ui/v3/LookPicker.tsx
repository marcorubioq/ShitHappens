import { useState } from 'react';
import type { Look } from '@sh/shared';
import { asset } from '../../asset';
import type { LabController } from '../controller';

const NAMES: readonly (readonly [Look, string])[] = [
  ['cat', 'Gato'],
  ['snowman', 'Muñeco de nieve'],
  ['dog', 'Perro'],
  ['unicorn', 'Gato unicornio'],
  ['terry', 'Terry'],
  ['boxcat', 'Gato caja'],
  ['rider', 'Sofía'],
  ['mia', 'Mia'],
  ['hoodie', 'Chica de negro'],
];
/** Every player picks their own, guests included. */
export function LookPicker({
  controller,
  busy,
}: {
  controller: LabController;
  busy: boolean;
}) {
  const [look, setLook] = useState(() => controller.look());
  return (
    <div className="looks" role="group" aria-label="Tu personaje">
      <span className="eyebrow">Tu personaje</span>
      {NAMES.map(([value, name]) => (
        <button
          key={value}
          type="button"
          className={`card ${value === look ? 'selected' : ''}`}
          aria-pressed={value === look}
          disabled={busy}
          onClick={() => {
            controller.chooseLook(value);
            setLook(value);
          }}
        >
          <img src={asset(`/ui-v3/look-${value}.png`)} alt="" />
          <span>{name}</span>
        </button>
      ))}
    </div>
  );
}
