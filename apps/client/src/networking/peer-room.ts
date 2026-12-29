import { decodePeerMessage, encodePeerMessage } from '@sh/shared';
import type {
  NetworkStatus,
  PeerMessage,
  PeerRole,
  RoomSettings,
} from '@sh/shared';

export class PeerRoom {
  private ws: WebSocket | null = null;
  private rtc: RTCPeerConnection | null = null;
  private control: RTCDataChannel | null = null;
  private state: RTCDataChannel | null = null;
  private candidates: RTCIceCandidateInit[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private opening: ReturnType<typeof setTimeout> | null = null;
  private cancelOpen: (() => void) | null = null;
  private seen = 0;
  private bad = 0;
  private inputPeriod = 0;
  private inputCount = 0;
  private status: NetworkStatus = {
    role: null,
    phase: 'idle',
    code: '',
    message: '',
    settings: null,
    connected: false,
  };
  constructor(
    private readonly hooks: {
      message: (message: PeerMessage) => void;
      closed: () => void;
    },
  ) {}
  snapshot(): NetworkStatus {
    return { ...this.status };
  }
  configure(settings: RoomSettings) {
    this.status.settings = structuredClone(settings);
    if (this.status.role === 'host')
      this.send({ type: 'settings', settings }, true);
  }
  playing() {
    this.status.phase = 'playing';
  }
  lobby() {
    if (this.status.connected) this.status.phase = 'lobby';
  }
  async open(role: PeerRole, code = ''): Promise<void> {
    this.dispose();
    this.bad = 0;
    this.inputPeriod = 0;
    this.inputCount = 0;
    this.candidates = [];
    this.status = {
      role,
      phase: 'signaling',
      code: '',
      message: 'Conectando con la sala…',
      settings: null,
      connected: false,
    };
    const url =
      import.meta.env.VITE_SIGNAL_URL ||
      `${location.protocol === 'https:' ? 'wss:' : 'ws:'}//${location.host}/signal`;
    return new Promise((resolve, reject) => {
      this.cancelOpen = () => reject(new Error('Conexión de sala cancelada.'));
      const ws = new WebSocket(url);
      this.ws = ws;
      const initial = setTimeout(() => {
        if (this.ws !== ws) return;
        reject(new Error('No responde el servidor de salas.'));
        this.fail('No responde el servidor de salas.');
      }, 10_000);
      this.opening = initial;
      ws.onopen = () =>
        ws.send(
          JSON.stringify({
            version: 1,
            type: role === 'host' ? 'create' : 'join',
            code: code.trim().toUpperCase(),
          }),
        );
      ws.onerror = () => {
        if (this.ws !== ws) return;
        clearTimeout(initial);
        if (this.status.connected) return;
        reject(new Error('No se pudo conectar al servidor de salas.'));
        this.fail('No se pudo conectar al servidor de salas.');
      };
      ws.onclose = () => {
        clearTimeout(initial);
        if (this.ws !== ws) return;
        if (!this.status.connected) {
          reject(new Error('Se cerró la conexión de sala.'));
          this.fail('Se cerró la conexión de sala.');
        }
      };
      ws.onmessage = (event) => {
        if (this.ws !== ws) return;
        void (async () => {
          const m = JSON.parse(String(event.data));
          if (m.type === 'error') {
            clearTimeout(initial);
            reject(new Error(m.message));
            this.fail(String(m.message));
            return;
          }
          if (m.type === 'left') {
            this.fail(String(m.message));
            return;
          }
          if (m.type === 'joined') {
            clearTimeout(initial);
            if (
              m.role !== role ||
              typeof m.code !== 'string' ||
              !Array.isArray(m.iceServers)
            )
              throw new Error('Respuesta de sala inválida');
            this.status.code = m.code;
            this.status.phase = role === 'host' ? 'waiting' : 'connecting';
            this.status.message =
              role === 'host'
                ? 'Comparte el código con tu amigo.'
                : 'Estableciendo conexión…';
            this.makePeer(m.iceServers);
            if (role === 'guest') this.connectionTimeout();
            this.cancelOpen = null;
            resolve();
          } else if (m.type === 'peer' && role === 'host') {
            this.status.phase = 'connecting';
            this.connectionTimeout();
            this.attach(
              this.rtc!.createDataChannel('control', { ordered: true }),
            );
            this.attach(
              this.rtc!.createDataChannel('state', {
                ordered: false,
                maxRetransmits: 0,
              }),
            );
            await this.rtc!.setLocalDescription(await this.rtc!.createOffer());
            this.signal({
              type: 'description',
              description: this.rtc!.localDescription,
            });
          } else if (m.type === 'description' && this.rtc) {
            await this.rtc.setRemoteDescription(m.description);
            for (const candidate of this.candidates.splice(0))
              await this.rtc.addIceCandidate(candidate);
            if (role === 'guest') {
              await this.rtc.setLocalDescription(await this.rtc.createAnswer());
              this.signal({
                type: 'description',
                description: this.rtc.localDescription,
              });
            }
          } else if (m.type === 'ice' && this.rtc) {
            if (this.rtc.remoteDescription)
              await this.rtc.addIceCandidate(m.candidate);
            else this.candidates.push(m.candidate);
          }
        })().catch(() => {
          if (this.ws === ws) this.fail('No se pudo negociar la conexión.');
        });
      };
    });
  }
  private signal(message: object) {
    if (this.ws?.readyState === WebSocket.OPEN)
      this.ws.send(JSON.stringify({ version: 1, ...message }));
  }
  private makePeer(iceServers: RTCIceServer[]) {
    const rtc = new RTCPeerConnection({ iceServers });
    this.rtc = rtc;
    rtc.onicecandidate = (event) => {
      if (event.candidate && this.rtc === rtc)
        this.signal({ type: 'ice', candidate: event.candidate.toJSON() });
    };
    rtc.ondatachannel = (event) => this.attach(event.channel);
    rtc.onconnectionstatechange = () => {
      if (
        this.rtc === rtc &&
        ['failed', 'closed'].includes(rtc.connectionState)
      )
        this.fail('Se perdió la conexión con el otro jugador.');
    };
  }
  private connectionTimeout() {
    if (this.timeout) clearTimeout(this.timeout);
    this.timeout = setTimeout(
      () =>
        this.fail(
          'No se pudo conectar entre redes. Comprueba la configuración TURN.',
        ),
      20_000,
    );
  }
  private attach(channel: RTCDataChannel) {
    if (channel.label === 'control') this.control = channel;
    else if (channel.label === 'state') this.state = channel;
    else {
      channel.close();
      return;
    }
    channel.onopen = () => {
      if (
        this.control?.readyState !== 'open' ||
        this.state?.readyState !== 'open' ||
        this.status.connected
      )
        return;
      if (this.timeout) clearTimeout(this.timeout);
      this.timeout = null;
      this.seen = performance.now();
      this.status.connected = true;
      this.status.phase = 'lobby';
      this.status.message = 'Los dos jugadores están conectados.';
      if (this.status.role === 'host' && this.status.settings)
        this.send({ type: 'settings', settings: this.status.settings }, true);
      this.timer = setInterval(() => {
        if (performance.now() - this.seen > 10_000) {
          this.fail('El otro jugador dejó de responder.');
          return;
        }
        this.send({ type: 'ping', time: Date.now() }, true);
      }, 1000);
    };
    channel.onmessage = (event) => {
      this.seen = performance.now();
      if (typeof event.data !== 'string') return;
      const message = decodePeerMessage(event.data);
      if (!message) {
        if (++this.bad >= 3) this.fail('Datos incompatibles del otro jugador.');
        return;
      }
      if (
        this.status.role === 'host' &&
        (message.type === 'input' || message.type === 'action')
      ) {
        const now = performance.now();
        if (now - this.inputPeriod > 1000) {
          this.inputPeriod = now;
          this.inputCount = 0;
        }
        if (++this.inputCount > 150) return;
      }
      if (message.type === 'ping') {
        this.send({ type: 'pong', time: message.time }, true);
        return;
      }
      if (message.type === 'pong') return;
      this.hooks.message(message);
    };
    channel.onclose = () => {
      if (this.status.connected)
        this.fail('El otro jugador salió de la partida.');
    };
    channel.onerror = () => this.fail('Error en la conexión de partida.');
  }
  send(message: PeerMessage, reliable = false) {
    const channel = reliable ? this.control : this.state;
    if (channel?.readyState !== 'open') return;
    if (channel.bufferedAmount > 131_072) {
      if (reliable)
        this.fail('La conexión no puede seguir el ritmo de la partida.');
      return;
    }
    try {
      channel.send(encodePeerMessage(message));
    } catch {
      this.fail('No se pudo enviar el estado de partida.');
    }
  }
  leave() {
    this.dispose();
    this.status = {
      role: null,
      phase: 'idle',
      code: '',
      message: '',
      settings: null,
      connected: false,
    };
  }
  private fail(message: string) {
    if (this.status.phase === 'closed' || this.status.phase === 'idle') return;
    this.dispose();
    this.status = {
      role: null,
      phase: 'closed',
      code: '',
      message,
      settings: null,
      connected: false,
    };
    this.hooks.closed();
  }
  private dispose() {
    const cancel = this.cancelOpen;
    this.cancelOpen = null;
    cancel?.();
    if (this.timer) clearInterval(this.timer);
    if (this.opening) clearTimeout(this.opening);
    this.opening = null;
    if (this.timeout) clearTimeout(this.timeout);
    this.timer = this.timeout = null;
    this.status.connected = false;
    const ws = this.ws,
      rtc = this.rtc;
    this.ws = null;
    this.rtc = null;
    if (this.control) {
      this.control.onclose = null;
      this.control.onerror = null;
      this.control.close();
    }
    if (this.state) {
      this.state.onclose = null;
      this.state.onerror = null;
      this.state.close();
    }
    this.control = this.state = null;
    rtc?.close();
    ws?.close();
    this.candidates = [];
  }
}
