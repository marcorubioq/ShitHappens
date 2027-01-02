import type { MouseEvent, ReactNode } from 'react';
export function Button({
  children,
  onClick,
  kind = 'primary',
  disabled = false,
  label,
  menuAction,
}: {
  children: ReactNode;
  onClick: (event: MouseEvent) => void;
  kind?: 'primary' | 'secondary' | 'ghost';
  disabled?: boolean;
  label?: string;
  menuAction?: 'next' | 'start' | 'back';
}) {
  return (
    <button
      type="button"
      className={`btn ${kind}`}
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      data-menu-action={menuAction}
    >
      {children}
    </button>
  );
}
export function NumberControl({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  disabled = false,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const id = `v3-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return (
    <div className="selector">
      <div>
        <label className="eyebrow" htmlFor={id}>
          {label}
        </label>
        <div>
          <input
            id={id}
            className="capacity-number"
            aria-label={label}
            type="number"
            min={min}
            max={max}
            step={step}
            value={Number.isFinite(value) ? value : ''}
            onChange={(e) => onChange(e.target.valueAsNumber)}
            disabled={disabled}
          />
        </div>
      </div>
      <div>
        <button
          type="button"
          aria-label={`Reducir ${label}`}
          disabled={disabled || value <= min}
          onClick={() =>
            onChange(
              Math.max(min, (Number.isFinite(value) ? value : min) - step),
            )
          }
        >
          −
        </button>{' '}
        <button
          type="button"
          aria-label={`Aumentar ${label}`}
          disabled={disabled || value >= max}
          onClick={() =>
            onChange(
              Math.min(max, (Number.isFinite(value) ? value : min) + step),
            )
          }
        >
          +
        </button>
      </div>
    </div>
  );
}
