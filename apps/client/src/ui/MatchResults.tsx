import { useState } from 'react';
import type { MatchSnapshot } from '@sh/shared';
import type { LabController } from './controller';
import { ScoreTable } from './Scoreboard';
import { Podium } from './Podium';

export function MatchResults({
  match,
  controller,
}: {
  match: MatchSnapshot;
  controller: LabController;
}) {
  const [error, setError] = useState('');
  const scoresLoot = match.standings.some((p) => p.lootPoints !== undefined);
  const finished = match.phase === 'finished';
  const winners = match.standings.filter((p) => p.place === 1);
  return (
    <div className="results-backdrop">
      <section
        className="match-panel results-panel"
        role="dialog"
        aria-label={finished ? 'Resultado de partida' : 'Resultado de ronda'}
      >
        <div className="eyebrow">
          {finished ? 'PARTIDA TERMINADA' : `RONDA ${match.round} COMPLETADA`}
        </div>
        <h1>
          {finished
            ? winners.length > 1
              ? 'Victoria compartida.'
              : winners[0]?.id === (match.viewerId ?? 'player-0')
                ? 'Ganaste.'
                : `${winners[0]?.name ?? 'Fin'} gana.`
            : 'Un respiro. Y seguimos.'}
        </h1>
        {finished && <Podium leaders={match.standings.slice(0, 3)} />}
        {!finished && (
          <p>
            Ronda {match.round} de {match.config.rounds}.{' '}
            {scoresLoot
              ? 'Los puntos se acumulan hasta el final.'
              : 'Los KOs se acumulan hasta el final.'}
          </p>
        )}
        {finished && winners.length > 1 && (
          <p>
            {scoresLoot
              ? 'Empate en puntos y entregas'
              : 'Empate en KOs y caídas'}
            :{' '}
            {winners.map((p) => p.name).join(', ')}. El orden del podio es visual.
          </p>
        )}
        <div className="results-scores">
          <ScoreTable match={match} />
        </div>
        <div className="results-actions">
          <button
            disabled={controller.network().role === 'guest'}
            onClick={() => {
              try {
                if (finished) controller.rematch();
                else controller.nextRound();
              } catch (e) {
                setError(String(e));
              }
            }}
          >
            {controller.network().role === 'guest'
              ? 'Esperando al anfitrión'
              : finished
                ? 'Revancha'
                : 'Siguiente ronda'}{' '}
            ↗
          </button>
          <button className="secondary" onClick={() => controller.openMenu()}>
            Volver al lobby
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </section>
    </div>
  );
}
