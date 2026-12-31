import type { NetworkDiagnostics } from '../networking/peer-room';

export function NetworkDebug({
  diagnostics,
}: {
  diagnostics: NetworkDiagnostics;
}) {
  const { signaling, services, peers, lastPeerFailure, signalingError } =
    diagnostics;
  return (
    <section aria-label="Diagnóstico P2P">
      <h3>Conexión P2P</h3>
      <p>
        Señalización: {signaling} · ICE:{' '}
        {services === null
          ? 'pendiente'
          : services.join(', ') || 'candidatos locales'}
      </p>
      {signalingError && <p>Error de señalización: {signalingError}</p>}
      {lastPeerFailure && (
        <p>
          Último fallo ({lastPeerFailure.id}): {lastPeerFailure.error}
          {' · '}ICE {lastPeerFailure.ice} / {lastPeerFailure.gathering}
          {lastPeerFailure.iceWarning && ' · ' + lastPeerFailure.iceWarning}
        </p>
      )}
      {peers.length === 0 && <p>Sin pares activos.</p>}
      {peers.map((peer) => (
        <p key={peer.id}>
          <b>{peer.id}</b> · ICE {peer.ice} / {peer.gathering} · WebRTC{' '}
          {peer.connection}
          <br />
          Ruta: {peer.route ?? '—'} · RTT:{' '}
          {peer.rttMs === null ? '—' : peer.rttMs.toFixed(0) + ' ms'}
          {peer.iceWarning && (
            <>
              <br />
              Aviso: {peer.iceWarning}
            </>
          )}
        </p>
      ))}
    </section>
  );
}
