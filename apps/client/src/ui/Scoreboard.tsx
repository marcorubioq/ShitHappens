import type { MatchSnapshot } from '@sh/shared';

export function ScoreTable({ match }: { match: MatchSnapshot }) {
  return (
    <table className="score-table">
      <thead>
        <tr>
          <th>Puesto</th>
          <th>Jugador</th>
          <th>KOs totales</th>
          <th>Caídas</th>
          <th>KOs ronda</th>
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
  showScoreboard,
}: {
  match: MatchSnapshot;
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
        Marcador · Tab
      </button>
    </div>
  );
}
export function Scoreboard({
  match,
  close,
}: {
  match: MatchSnapshot;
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
        <p>Más KOs, menos caídas. Suelta Tab para volver.</p>
      </section>
    </div>
  );
}
