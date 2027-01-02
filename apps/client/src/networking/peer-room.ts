import { signalUrl } from './signal-url';
import {
  decodePeerMessage,
  encodePeerMessage,
  fromOtherVersion,
  packRelay,
  unpackRelay,
  validateRoomSettings,
  validPlayerId,
} from '@sh/shared';
import type {
  NetworkStatus,
  PeerFrame,
  PeerMessage,
  PeerRole,
  RoomSettings,
  RoomPlayer,
} from '@sh/shared';
interface PeerDiagnostics {
  id: string;
  ice: RTCIceConnectionState;
  gathering: RTCIceGatheringState;
  connection: RTCPeerConnectionState;
  route: string | null;
  rttMs: number | null;
  iceWarning: string | null;
}

export interface NetworkDiagnostics {
  signaling: 'idle' | 'connecting' | 'open' | 'closed';
  services: string[] | null;
  peers: PeerDiagnostics[];
  lastPeerFailure: (PeerDiagnostics & { error: string }) | null;
  signalingError: string | null;
}

interface Link {
  rtc: RTCPeerConnection;
  control: RTCDataChannel | null;
  state: RTCDataChannel | null;
  candidates: RTCIceCandidateInit[];
  ready: boolean;
  /** Game data goes through the room server instead of directly. */
  relay: boolean;
  relayTimer: ReturnType<typeof setTimeout> | null;
  seen: number;
  bad: number;
  inputPeriod: number;
  inputCount: number;
  timeout: ReturnType<typeof setTimeout> | null;
  ping: { token: number; sentAt: number } | null;
  rttMs: number | null;
  iceWarning: string | null;
  /** Last full frame; trimmed frames are rebuilt from it. */
  base: PeerFrame | null;
}
const idle = (): NetworkStatus => ({
  role: null,
  phase: 'idle',
  code: '',
  message: '',
  settings: null,
  connected: false,
  players: [],
});
/** A reliable channel this far behind cannot catch up, so the player is dropped. */
const MAX_CONTROL_QUEUE = 524_288;
/**
 * About two trimmed frames with 13 participants. State waiting here is already
 * old: past this, skip it and let a later, newer one go instead.
 */
const MAX_STATE_QUEUE = 4096;
/** A free hosting plan puts the room server to sleep; waking it takes a while. */
const SLEEPY_SERVER_MS = 75_000;
const LOCAL_SERVER_MS = 10_000;
/** Direct connections take a second or two; past this, use the server. */
const DIRECT_MS = 7000;
const CONNECT_MS = 25_000;
const PING_MS = 1000;
/** Silence after which a player counts as gone. */
const SILENCE_MS = 12_000;
/** Loading a match can freeze a slow PC or phone for a good while. */
const LOADING_SILENCE_MS = 45_000;
const LOADING_MS = 60_000;
export class PeerRoom {
  private ws: WebSocket | null = null;
  private readonly links = new Map<string, Link>();
  private status: NetworkStatus = idle();
  private iceServers: RTCIceServer[] = [];
  private iceServices: string[] | null = null;
  private signalingError: string | null = null;
  private lastPeerFailure: NetworkDiagnostics['lastPeerFailure'] = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private cancelOpen: ((message?: string) => void) | null = null;
  private opening: ReturnType<typeof setTimeout> | null = null;
  private startedAt = -Infinity;
  private checkedAt = 0;
  constructor(
    private readonly hooks: {
      message: (message: PeerMessage, id: string) => void;
      closed: () => void;
      roster?: () => void;
    },
  ) {}
  snapshot(): NetworkStatus {
    return structuredClone(this.status);
  }
  diagnostics(): NetworkDiagnostics {
    return {
      signaling:
        this.ws?.readyState === WebSocket.OPEN
          ? 'open'
          : this.status.phase === 'signaling'
            ? 'connecting'
            : this.status.phase === 'closed'
              ? 'closed'
              : 'idle',
      services: this.iceServices,
      peers: [...this.links].map(([id, link]) =>
        this.peerDiagnostics(id, link),
      ),
      lastPeerFailure: this.lastPeerFailure,
      signalingError: this.signalingError,
    };
  }
  private peerDiagnostics(id: string, link: Link): PeerDiagnostics {
    const { rtc } = link;
    const pair = rtc.sctp?.transport.iceTransport?.getSelectedCandidatePair?.();
    return {
      id,
      ice: rtc.iceConnectionState,
      gathering: rtc.iceGatheringState,
      connection: rtc.connectionState,
      route: link.relay
        ? 'servidor de salas'
        : pair
          ? [pair.local.type, pair.remote.type].join(' / ')
          : null,
      rttMs: link.rttMs,
      iceWarning: link.iceWarning,
    };
  }
  private clearDiagnostics() {
    this.iceServices = null;
    this.signalingError = null;
    this.lastPeerFailure = null;
  }
  configure(settings: RoomSettings) {
    validateRoomSettings(settings);
    if (this.status.role === 'host') {
      if (
        (settings.capacity ?? settings.bots + 2) <
        Math.max(
          1,
          ...(this.status.players ?? []).map((p) => Number(p.id.slice(7)) + 1),
        )
      )
        throw new RangeError(
          'La capacidad debe conservar los slots de los humanos conectados.',
        );
      this.status.settings = structuredClone(settings);
      this.signal({
        type: 'configure',
        capacity: settings.capacity ?? settings.bots + 2,
      });
      this.send({ type: 'settings', settings }, true);
    } else this.status.settings = structuredClone(settings);
  }
  playing() {
    this.startedAt = performance.now();
    this.status.phase = 'playing';
    if (this.status.role === 'host')
      this.signal({ type: 'phase', playing: true });
  }
  lobby() {
    this.status.phase = 'lobby';
    if (this.status.role === 'host')
      this.signal({ type: 'phase', playing: false });
  }
  async open(
    role: PeerRole,
    code = '',
    settings?: RoomSettings,
  ): Promise<void> {
    this.dispose();
    this.clearDiagnostics();
    this.status = {
      ...idle(),
      role,
      phase: 'signaling',
      message: 'Conectando con la sala...',
      settings: settings ?? null,
    };
    const url = signalUrl();
    let ws: WebSocket;
    try {
      ws = new WebSocket(url);
    } catch {
      const message = 'Dirección del servidor de salas inválida.';
      this.signalingError = message;
      this.fail(message);
      throw new Error(message);
    }
    return new Promise((resolve, reject) => {
      this.ws = ws;
      ws.binaryType = 'arraybuffer';
      this.cancelOpen = (message = 'Conexión de sala cancelada.') =>
        reject(new Error(message));
      const remote = url.startsWith('wss:');
      const waking = setTimeout(() => {
        if (this.ws === ws && this.opening && remote)
          this.status.message =
            'Despertando el servidor de salas. Puede tardar un minuto...';
      }, 4000);
      this.opening = setTimeout(
        () => {
          this.signalFailure('No responde el servidor de salas.');
        },
        remote ? SLEEPY_SERVER_MS : LOCAL_SERVER_MS,
      );
      ws.onopen = () =>
        this.signal({
          type: role === 'host' ? 'create' : 'join',
          code: code.trim().toUpperCase(),
          capacity: settings?.capacity ?? (settings ? settings.bots + 2 : 4),
        });
      ws.onerror = () => {
        if (this.ws === ws && !this.survivesWithoutServer())
          this.signalFailure('No se pudo conectar al servidor de salas.');
      };
      ws.onclose = () => {
        if (this.ws === ws && !this.survivesWithoutServer())
          this.signalFailure('Se cerró el servicio de salas.');
      };
      ws.onmessage = (e) => {
        if (this.ws !== ws) return;
        if (e.data instanceof ArrayBuffer) {
          this.receiveRelayed(e.data);
          return;
        }
        void (async () => {
          const m = JSON.parse(String(e.data));
          if (m.type === 'error') {
            const message = String(m.message);
            if (this.opening) this.signalFailure(message);
            else {
              this.signalingError = message;
              this.status.message = message;
            }
            return;
          }
          if (m.type === 'left') {
            // If the host really left, its channels close too.
            if (this.survivesWithoutServer()) return;
            this.signalFailure(String(m.message));
            return;
          }
          if (m.type === 'joined') {
            if (
              m.role !== role ||
              !validPlayerId(m.id) ||
              !Array.isArray(m.iceServers) ||
              typeof m.code !== 'string'
            )
              throw new Error('Sala incompatible');
            if (this.opening) clearTimeout(this.opening);
            clearTimeout(waking);
            this.opening = null;
            this.cancelOpen = null;
            this.status.selfId = m.id;
            this.status.code = m.code;
            this.status.phase = role === 'host' ? 'waiting' : 'connecting';
            this.status.message =
              role === 'host'
                ? 'Comparte el codigo.'
                : 'Conectando con el anfitrion...';
            this.iceServers = m.iceServers;
            this.iceServices = [
              ...new Set(
                this.iceServers.flatMap(({ urls }) =>
                  [urls].flat().map((url) => {
                    if (url === 'stun:stun.l.google.com:19302')
                      return 'Google STUN';
                    return /^(turns?):/i.test(url) ? 'TURN' : 'STUN';
                  }),
                ),
              ),
            ];
            if (role === 'guest') this.makePeer('player-0', false);
            this.checkedAt = performance.now();
            this.timer = setInterval(
              () => this.checkLinks(performance.now()),
              PING_MS,
            );
            resolve();
          } else if (m.type === 'roster') {
            if (
              !Array.isArray(m.players) ||
              m.players.length > 10 ||
              !m.players.every(
                (p: RoomPlayer) =>
                  validPlayerId(p.id) &&
                  typeof p.name === 'string' &&
                  p.name.length <= 40 &&
                  typeof p.ready === 'boolean',
              )
            )
              throw new Error('Lista de jugadores invalida');
            this.status.players = m.players;
            if (role === 'host')
              for (const id of this.links.keys())
                if (!m.players.some((p: RoomPlayer) => p.id === id))
                  this.closeLink(id);
            this.refresh();
            this.hooks.roster?.();
          } else if (
            m.type === 'peer' &&
            role === 'host' &&
            validPlayerId(m.peerId)
          )
            this.makePeer(m.peerId, true);
          else if (m.type === 'relay') this.useRelay(m.from);
          else if (m.type === 'peer-left' && role === 'host') {
            this.closeLink(m.peerId);
            this.hooks.roster?.();
          } else if (m.type === 'description' || m.type === 'ice') {
            const link = this.links.get(m.from);
            if (!link) return;
            if (link.relay) return;
            try {
              if (m.type === 'description') {
                await link.rtc.setRemoteDescription(m.description);
                if (this.links.get(m.from) !== link) return;
                for (const candidate of link.candidates.splice(0))
                  await link.rtc.addIceCandidate(candidate);
                if (role === 'guest') {
                  await link.rtc.setLocalDescription(
                    await link.rtc.createAnswer(),
                  );
                  if (this.links.get(m.from) !== link) return;
                  this.signal({
                    type: 'description',
                    to: 'player-0',
                    description: link.rtc.localDescription,
                  });
                }
              } else if (link.rtc.remoteDescription)
                await link.rtc.addIceCandidate(m.candidate);
              else link.candidates.push(m.candidate);
            } catch {
              // A failed peer must not tear down the other players or a replacement link.
              if (this.links.get(m.from) === link)
                this.drop(
                  m.from,
                  'No se pudo negociar la conexión con el jugador.',
                );
            }
          }
        })().catch(() => {
          if (this.ws === ws)
            this.signalFailure('No se pudo negociar la conexión.');
        });
      };
    });
  }
  /**
   * The server only introduces players. Once they are connected to each other,
   * losing it must not end the match; the room just stops taking new people.
   */
  private survivesWithoutServer(): boolean {
    const direct = [...this.links.values()].some(
      (link) => link.ready && !link.relay,
    );
    if (!direct) return false;
    this.ws = null;
    for (const [id, link] of this.links)
      if (link.relay) this.drop(id, 'Se cerró el servicio de salas.');
    this.status.message = this.signalingError =
      'Sin servidor de salas: la partida sigue, pero nadie más puede entrar.';
    return true;
  }
  private checkLinks(now: number) {
    // After our own freeze their messages are still waiting to be read.
    const frozen = now - this.checkedAt > PING_MS * 3;
    this.checkedAt = now;
    const limit =
      now - this.startedAt < LOADING_MS ? LOADING_SILENCE_MS : SILENCE_MS;
    for (const [id, link] of this.links) {
      if (!link.ready) continue;
      if (frozen) link.seen = now;
      if (now - link.seen > limit) {
        this.drop(id, 'El jugador dejó de responder.');
        continue;
      }
      const token = Date.now();
      if (!link.ping || now - link.ping.sentAt > 10000)
        link.ping = { token, sentAt: now };
      this.send({ type: 'ping', time: token }, true, id);
    }
  }
  private refresh() {
    if (!this.status.role) return;
    const ready =
      this.status.role === 'host'
        ? (this.status.players ?? [])
            .filter((p) => p.id !== 'player-0')
            .every((p) => this.links.get(p.id)?.ready)
        : this.links.get('player-0')?.ready === true;
    this.status.connected = ready;
    if (this.status.phase !== 'playing')
      this.status.phase = ready ? 'lobby' : 'connecting';
    this.status.message = ready
      ? 'Sala lista. Los humanos reemplazan bots.'
      : 'Estableciendo conexiones...';
  }
  private signal(message: object) {
    if (this.ws?.readyState === WebSocket.OPEN)
      this.ws.send(JSON.stringify({ version: 2, ...message }));
  }
  private makePeer(id: string, offer: boolean) {
    if (this.links.has(id)) return;
    const rtc = new RTCPeerConnection({ iceServers: this.iceServers });
    const link: Link = {
      rtc,
      control: null,
      state: null,
      candidates: [],
      ready: false,
      relay: false,
      relayTimer: null,
      seen: performance.now(),
      bad: 0,
      inputPeriod: 0,
      inputCount: 0,
      timeout: null,
      ping: null,
      rttMs: null,
      iceWarning: null,
      base: null,
    };
    this.links.set(id, link);
    link.timeout = setTimeout(
      () =>
        this.drop(
          id,
          'No se pudo conectar con el otro jugador. Recarguen el juego en los dos aparatos y prueben otra vez.',
        ),
      CONNECT_MS,
    );
    // The guest decides, so both sides never disagree about the route.
    if (!offer)
      link.relayTimer = setTimeout(() => this.useRelay(id), DIRECT_MS);
    rtc.onicecandidate = (e) => {
      if (e.candidate && this.links.get(id) === link)
        this.signal({ type: 'ice', to: id, candidate: e.candidate.toJSON() });
    };
    rtc.onicecandidateerror = ({ errorCode }) => {
      link.iceWarning =
        errorCode === 701
          ? 'ICE 701: un servidor STUN/TURN no respondió en una ruta.'
          : 'Error al recopilar candidatos ICE (' + errorCode + ').';
    };
    rtc.ondatachannel = (e) => this.attach(id, link, e.channel);
    rtc.onconnectionstatechange = () => {
      if (
        this.links.get(id) !== link ||
        !['failed', 'closed'].includes(rtc.connectionState)
      )
        return;
      if (link.ready) this.drop(id, 'Se perdió la conexión.');
      // No direct route: the host waits for the guest to ask for the server.
      else if (!offer) this.useRelay(id);
    };
    if (offer) {
      this.attach(
        id,
        link,
        rtc.createDataChannel('control', { ordered: true }),
      );
      this.attach(
        id,
        link,
        rtc.createDataChannel('state', { ordered: false, maxRetransmits: 0 }),
      );
      void (async () => {
        await rtc.setLocalDescription(await rtc.createOffer());
        this.signal({
          type: 'description',
          to: id,
          description: rtc.localDescription,
        });
      })().catch(() => this.drop(id, 'No se pudo crear conexión.'));
    }
  }
  private attach(id: string, link: Link, channel: RTCDataChannel) {
    if (channel.label === 'control' && !link.control) link.control = channel;
    else if (channel.label === 'state' && !link.state) link.state = channel;
    else {
      channel.close();
      return;
    }
    channel.binaryType = 'arraybuffer';
    channel.onopen = () => {
      if (
        this.links.get(id) !== link ||
        link.ready ||
        link.control?.readyState !== 'open' ||
        link.state?.readyState !== 'open'
      )
        return;
      this.connected(id, link);
    };
    channel.onmessage = (e) => {
      if (typeof e.data !== 'string' && !(e.data instanceof ArrayBuffer))
        return;
      this.receive(id, link, e.data);
    };
    channel.onclose = () => {
      if (this.links.get(id) === link)
        this.drop(
          id,
          this.status.role === 'guest'
            ? 'El anfitrión salió de la sala.'
            : 'El jugador salió.',
        );
    };
    channel.onerror = () => {
      if (this.links.get(id) === link) this.drop(id, 'Error en la conexión.');
    };
  }
  private connected(id: string, link: Link) {
    link.seen = performance.now();
    link.ready = true;
    for (const timer of [link.timeout, link.relayTimer])
      if (timer) clearTimeout(timer);
    link.timeout = link.relayTimer = null;
    if (this.status.role === 'host') {
      this.signal({ type: 'ready', peerId: id });
      if (this.status.settings)
        this.send(
          { type: 'settings', settings: this.status.settings },
          true,
          id,
        );
    }
    this.refresh();
    this.hooks.roster?.();
  }
  /**
   * Gives up on the direct route. The guest asks, the host switches and
   * answers; older servers and games ignore the question.
   */
  private useRelay(id: string) {
    const link = this.links.get(id);
    if (!link || !this.ws) return;
    const guest = this.status.role === 'guest';
    if (link.relay) {
      // The host's answer.
      if (guest && !link.ready) this.connected(id, link);
      return;
    }
    if (guest && link.ready) return;
    link.relay = true;
    this.closeDirect(link);
    this.signal({ type: 'relay', to: id });
    if (!guest) this.connected(id, link);
  }
  private receiveRelayed(envelope: ArrayBuffer) {
    const packet = unpackRelay(envelope);
    if (!packet) return;
    const id =
      this.status.role === 'guest' ? 'player-0' : `player-${packet.slot}`;
    const link = this.links.get(id);
    if (!link?.relay) return;
    // Anything from the host proves that it switched.
    if (!link.ready) this.connected(id, link);
    this.receive(id, link, packet.data);
  }
  private receive(id: string, link: Link, data: string | ArrayBuffer) {
    link.seen = performance.now();
    const m = decodePeerMessage(data, link.base);
    if (!m) {
      if (fromOtherVersion(data)) {
        this.drop(
          id,
          'Tienen versiones distintas del juego. Recarguen el link o usen el mismo descargable en los dos aparatos.',
        );
        return;
      }
      if (++link.bad >= 3) this.drop(id, 'Datos incompatibles.');
      return;
    }
    if (m.type === 'stale') return;
    if ((m.type === 'start' || m.type === 'frame') && m.frame.full)
      link.base = m.frame;
    if (m.type === 'ping') {
      this.send({ type: 'pong', time: m.time }, true, id);
      return;
    }
    if (m.type === 'pong') {
      if (link.ping?.token === m.time) {
        link.rttMs = performance.now() - link.ping.sentAt;
        link.ping = null;
      }
      return;
    }
    if (this.status.role === 'host') {
      if (m.type !== 'input' && m.type !== 'action' && m.type !== 'look')
        return;
      const now = performance.now();
      if (now - link.inputPeriod > 1000) {
        link.inputPeriod = now;
        link.inputCount = 0;
      }
      if (++link.inputCount > 150) return;
    }
    this.hooks.message(m, id);
  }
  send(message: PeerMessage, reliable = false, to?: string) {
    const data = encodePeerMessage(message);
    for (const [id, link] of this.links) {
      if (to && to !== id) continue;
      if (link.relay) {
        if (link.ready) this.sendRelayed(id, data, reliable);
        continue;
      }
      const channel = reliable ? link.control : link.state;
      if (channel?.readyState !== 'open') continue;
      if (
        channel.bufferedAmount >
        (reliable ? MAX_CONTROL_QUEUE : MAX_STATE_QUEUE)
      ) {
        if (reliable) this.drop(id, 'La conexión no sigue el ritmo.');
        continue;
      }
      try {
        if (typeof data === 'string') channel.send(data);
        else channel.send(data);
      } catch {
        this.drop(id, 'No se pudo enviar la partida.');
      }
    }
  }
  private sendRelayed(
    id: string,
    data: string | Uint8Array,
    reliable: boolean,
  ) {
    if (this.ws?.readyState !== WebSocket.OPEN) return;
    const queued = this.ws.bufferedAmount;
    if (queued > MAX_CONTROL_QUEUE) {
      this.drop(id, 'La conexión no sigue el ritmo.');
      return;
    }
    // One socket carries every relayed player.
    const relayed = [...this.links.values()].filter((l) => l.relay).length;
    if (!reliable && queued > MAX_STATE_QUEUE * relayed) return;
    const slot = this.status.role === 'guest' ? 0 : Number(id.slice(7));
    this.ws.send(packRelay(slot, data, !reliable));
  }
  private closeDirect(link: Link) {
    for (const c of [link.control, link.state])
      if (c) {
        c.onclose = null;
        c.onerror = null;
        c.onopen = null;
        c.onmessage = null;
        c.close();
      }
    link.control = link.state = null;
    link.rtc.onicecandidate = null;
    link.rtc.onicecandidateerror = null;
    link.rtc.onconnectionstatechange = null;
    link.rtc.ondatachannel = null;
    link.rtc.close();
  }
  private closeLink(id: string) {
    const link = this.links.get(id);
    if (!link) return;
    this.links.delete(id);
    for (const timer of [link.timeout, link.relayTimer])
      if (timer) clearTimeout(timer);
    this.closeDirect(link);
  }
  private drop(id: string, message: string) {
    const link = this.links.get(id);
    if (!link) return;
    this.lastPeerFailure = {
      ...this.peerDiagnostics(id, link),
      error: message,
    };
    if (this.status.role === 'guest') {
      this.fail(message);
      return;
    }
    this.closeLink(id);
    // The server's next list would leave them out; without it, do it here.
    if (!this.ws)
      this.status.players = (this.status.players ?? []).filter(
        (p) => p.id !== id,
      );
    this.signal({ type: 'drop', peerId: id });
    this.refresh();
    this.hooks.roster?.();
  }
  leave() {
    this.dispose();
    this.status = idle();
    this.clearDiagnostics();
  }
  private signalFailure(message: string) {
    this.signalingError = message;
    this.fail(message);
  }
  private fail(message: string) {
    if (this.status.phase === 'closed' || this.status.phase === 'idle') return;
    this.cancelOpen?.(message);
    this.cancelOpen = null;
    this.dispose();
    this.status = { ...idle(), phase: 'closed', message };
    this.hooks.closed();
  }
  private dispose() {
    const cancel = this.cancelOpen;
    this.cancelOpen = null;
    cancel?.();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.opening) clearTimeout(this.opening);
    this.opening = null;
    for (const id of this.links.keys()) this.closeLink(id);
    const ws = this.ws;
    this.ws = null;
    ws?.close();
  }
}
