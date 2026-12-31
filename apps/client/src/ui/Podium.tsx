import { useEffect, useRef, useState } from 'react';
import type { LookChoices, ScoreEntry } from '@sh/shared';
import { createPodiumView } from '../rendering/podium-view';

export function Podium({
  leaders,
  looks,
}: {
  leaders: readonly ScoreEntry[];
  looks: LookChoices | undefined;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [initial] = useState(() => ({
    leaders: leaders.slice(0, 3),
    looks,
  }));
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!host.current) return;
    try {
      const view = createPodiumView(
        host.current,
        initial.leaders,
        initial.looks,
      );
      return () => view.dispose();
    } catch {
      setError(true);
    }
  }, [initial]);
  return (
    <div className="podium">
      <div ref={host} className="podium-stage" />
      {error && (
        <p>Podio visual no disponible. La clasificación se conserva.</p>
      )}
      <div className="podium-names">
        {[1, 0, 2].map((i) => {
          const p = initial.leaders[i];
          return (
            <div key={i}>
              {p && (
                <>
                  <strong>
                    {i + 1}. {p.name}
                  </strong>
                  <span>
                    {i === 0
                      ? 'A bailar'
                      : i === 1
                        ? 'Saltando'
                        : 'Tomando aire'}
                  </span>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
