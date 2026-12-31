import { fixedDataKey, NO_ABILITIES } from '@sh/shared';
import type {
  PlayerInput,
  TrainingSnapshot,
  PeerFrame,
  PeerMessage,
  Look,
} from '@sh/shared';
import { PeerRoom } from './peer-room';
import { RemoteInputBuffer } from './remote-input';

export function playerPerspective(
  snapshot: TrainingSnapshot,
  id: string,
): TrainingSnapshot {
  const name = (playerId: string, current: string) =>
    playerId === id ? 'Tú' : playerId === 'player-0' ? 'Anfitrión' : current;
  return {
    ...snapshot,
    participants: [...snapshot.participants]
      .sort((a, b) => Number(b.id === id) - Number(a.id === id))
      .map((p) => ({ ...p, name: name(p.id, p.name) })),
    ...(snapshot.match
      ? {
          match: {
            ...snapshot.match,
            viewerId: id,
            standings: snapshot.match.standings.map((p) => ({
              ...p,
              name: name(p.id, p.name),
            })),
          },
        }
      : {}),
  };
}
export class PeerGame {
  readonly room: PeerRoom;
  readonly input = new RemoteInputBuffer();
  private readonly inputs = new Map<string, RemoteInputBuffer>();
  clearInputs() {
    this.input.clear();
    for (const buffer of this.inputs.values()) buffer.clear();
  }
  consumeInputs(now: number) {
    return new Map(
      [...this.inputs].map(([id, buffer]) => [id, buffer.consume(now)]),
    );
  }
  private readonly looks = new Map<string, Look>();
  /** Characters chosen by the connected guests, for the host's next match. */
  guestLooks(): Record<string, Look> {
    return Object.fromEntries(this.looks);
  }
  /** Tells the host which character this guest wears; repeat it when it changes. */
  sendLook(look: Look) {
    this.room.send({ type: 'look', look }, true);
  }
  private sent = 0;
  private steps = 0;
  private revision = 0;
  private fixedData = '';
  private received = -1;
  private epoch = 0;
  constructor(hooks: {
    frame: (frame: PeerFrame, start: boolean) => void;
    lobby: () => void;
    closed: () => void;
    roster?: () => void;
    look?: () => Look;
  }) {
    this.room = new PeerRoom({
      closed: hooks.closed,
      roster: () => {
        const ids = new Set(this.room.snapshot().players?.map((p) => p.id));
        for (const id of this.inputs.keys())
          if (!ids.has(id)) this.inputs.delete(id);
        for (const id of this.looks.keys())
          if (!ids.has(id)) this.looks.delete(id);
        hooks.roster?.();
      },
      message: (message: PeerMessage, id: string) => {
        const role = this.room.snapshot().role;
        if (role === 'host' && message.type === 'look')
          this.looks.set(id, message.look);
        if (
          role === 'host' &&
          (message.type === 'input' || message.type === 'action') &&
          message.epoch === this.epoch &&
          this.room.snapshot().phase === 'playing'
        ) {
          let buffer = this.inputs.get(id);
          if (!buffer) {
            buffer = id === 'player-1' ? this.input : new RemoteInputBuffer();
            this.inputs.set(id, buffer);
          }
          buffer.receive(
            message.input,
            performance.now(),
            message.type === 'action',
          );
        }
        if (role !== 'guest') return;
        if (message.type === 'settings') {
          this.room.configure(message.settings);
          // The host greets with its settings: a safe moment to say who we are.
          if (hooks.look) this.sendLook(hooks.look());
        } else if (message.type === 'lobby') {
          this.room.lobby();
          hooks.lobby();
        } else if (message.type === 'frame' || message.type === 'start') {
          const f = message.frame;
          if (
            f.seq <= this.received ||
            (message.type === 'frame' && f.epoch !== this.epoch)
          )
            return;
          this.epoch = f.epoch;
          this.received = f.seq;
          if (message.type === 'start') this.room.playing();
          hooks.frame(
            {
              ...f,
              snapshot: playerPerspective(
                f.snapshot,
                this.room.snapshot().selfId ?? 'player-1',
              ),
            },
            message.type === 'start',
          );
        }
      },
    });
  }
  reset() {
    this.sent = 0;
    this.fixedData = '';
    this.received = -1;
    this.epoch = 0;
    this.clearInputs();
    this.inputs.clear();
    this.looks.clear();
  }
  /** One state per three 60 Hz steps. The tick is frozen during the countdown. */
  stepped(snapshot: TrainingSnapshot) {
    if (++this.steps % 3 === 0) this.broadcast(snapshot, false);
  }
  broadcast(
    snapshot: TrainingSnapshot,
    paused: boolean,
    start = false,
    reliable = false,
  ) {
    if (this.room.snapshot().role !== 'host' || !this.room.snapshot().connected)
      return;
    if (start) {
      this.epoch++;
      this.room.playing();
    }
    const fixedData = fixedDataKey(snapshot);
    const full = start || fixedData !== this.fixedData;
    if (full) {
      this.fixedData = fixedData;
      this.revision++;
    }
    this.room.send(
      {
        type: start ? 'start' : 'frame',
        frame: {
          seq: this.sent++,
          epoch: this.epoch,
          paused,
          revision: this.revision,
          full,
          snapshot,
        },
      },
      full || reliable,
    );
  }
  sendInput(command: PlayerInput) {
    const abilities = { ...NO_ABILITIES, ...command.abilities };
    this.room.send({
      type: 'input',
      epoch: this.epoch,
      input: {
        ...command,
        jumpPressed: false,
        interactPressed: false,
        grabPressed: false,
        abilities: {
          ...abilities,
          vomitPressed: false,
          trapPressed: false,
          dashPressed: false,
        },
      },
    });
    if (
      command.jumpPressed ||
      command.interactPressed ||
      command.grabPressed ||
      abilities.vomitPressed ||
      abilities.trapPressed ||
      abilities.dashPressed
    )
      this.room.send(
        { type: 'action', epoch: this.epoch, input: command },
        true,
      );
  }
}
