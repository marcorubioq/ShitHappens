import type { MatchSnapshot } from '@sh/shared';

export function ScoreTable({ match }: { match: MatchSnapshot }) {
  const scoresLoot = match.standings.some((p) => p.lootPoints !== undefined);
  return (
    <table className="score-table">
      <thead>
        <tr>
          <th>Puesto</th>
          <th>Jugador</th>
          {scoresLoot && <th>Puntos</th>}
          {scoresLoot && <th>Entregas</th>}
          <th>{scoresLoot ? 'KOs y cabezas' : 'Puntos'}</th>
          <th>Caídas</th>
          <th>{scoresLoot ? 'En la ronda' : 'Puntos ronda'}</th>
        </tr>
      </thead>
      <tbody>
        {match.standings.map((p) => (
          <tr key={p.id} data-human={p.id === (match.viewerId ?? 'player-0')}>
            <td>{p.place}</td>
            <th scope="row">
              <i style={{ background: p.color }} />
              {p.name}
            </th>
            {scoresLoot && <td>{p.lootPoints ?? 0}</td>}
            {scoresLoot && <td>{p.deliveries ?? 0}</td>}
            <td>{p.kos}</td>
            <td>{p.falls}</td>
            <td>{p.roundKos}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
export function MatchHud({
  match,
  touch = false,
  showScoreboard,
}: {
  match: MatchSnapshot;
  touch?: boolean;
  showScoreboard: () => void;
}) {
  const seconds = Math.ceil(match.remainingSeconds);
  return (
    <div className="match-hud" aria-label="Estado de partida">
      <span>
        RONDA {match.round} / {match.config.rounds}
      </span>
      <strong data-testid="round-timer">
        {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
      </strong>
      <button className="secondary" onClick={showScoreboard}>
        {touch ? 'Marcador' : 'Marcador · Tab'}
      </button>
    </div>
  );
}
export function Scoreboard({
  match,
  touch = false,
  close,
}: {
  match: MatchSnapshot;
  touch?: boolean;
  close: () => void;
}) {
  return (
    <div className="score-backdrop">
      <section className="match-panel" role="dialog" aria-label="Marcador">
        <div className="panel-heading">
          RONDA {match.round} / {match.config.rounds}
          <button
            className="secondary"
            onClick={close}
            aria-label="Cerrar marcador"
          >
            ×
          </button>
        </div>
        <h2>Así va el caos.</h2>
        <ScoreTable match={match} />
        <p>
          {match.standings.some((p) => p.lootPoints !== undefined)
            ? 'Gana el mayor puntaje. Las entregas desempatan.'
            : 'Más puntos, menos caídas.'}{' '}
          {touch ? 'Toca × para volver.' : 'Suelta Tab para volver.'}
        </p>
      </section>
    </div>
  );
}
