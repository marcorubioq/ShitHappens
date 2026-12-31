import type { NetworkDiagnostics } from '../networking/peer-room';
import type { LabMetrics } from './controller';

export function NetworkDebug({
  diagnostics,
  metrics,
}: {
  diagnostics: NetworkDiagnostics;
  metrics: LabMetrics;
}) {
  const { signaling, services, peers, lastPeerFailure, signalingError } =
    diagnostics;
  return (
    <section aria-label="Diagnóstico P2P">
      <h3>Rendimiento y conexión P2P</h3>
      <p>
        FPS de esta ventana: <b>{metrics.fps.toFixed(0)}</b>
        <br />
        Fotograma medio: {metrics.frameMs.toFixed(1)} ms
        {metrics.peakFrameMs !== undefined &&
          ' · Pico: ' + metrics.peakFrameMs.toFixed(1) + ' ms'}
      </p>
      {metrics.remoteFrames && (
        <p>
          Estados del anfitrión: {metrics.remoteFrames.perSecond.toFixed(1)}/s
          <br />
          Mayor intervalo entre estados:{' '}
          {metrics.remoteFrames.longestGapMs.toFixed(0)} ms
        </p>
      )}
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
