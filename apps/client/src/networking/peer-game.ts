import { NO_ABILITIES } from '@sh/shared';
import type {
  PlayerInput,
  TrainingSnapshot,
  PeerFrame,
  PeerMessage,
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
  private sent = 0;
  private received = -1;
  private epoch = 0;
  constructor(hooks: {
    frame: (frame: PeerFrame, start: boolean) => void;
    lobby: () => void;
    closed: () => void;
  }) {
    this.room = new PeerRoom({
      closed: hooks.closed,
      message: (message: PeerMessage) => {
        const role = this.room.snapshot().role;
        if (
          role === 'host' &&
          (message.type === 'input' || message.type === 'action') &&
          message.epoch === this.epoch &&
          this.room.snapshot().phase === 'playing'
        )
          this.input.receive(
            message.input,
            performance.now(),
            message.type === 'action',
          );
        if (role !== 'guest') return;
        if (message.type === 'settings') this.room.configure(message.settings);
        else if (message.type === 'lobby') {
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
            { ...f, snapshot: playerPerspective(f.snapshot, 'player-1') },
            message.type === 'start',
          );
        }
      },
    });
  }
  reset() {
    this.sent = 0;
    this.received = -1;
    this.epoch = 0;
    this.input.clear();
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
    this.room.send(
      {
        type: start ? 'start' : 'frame',
        frame: { seq: this.sent++, epoch: this.epoch, paused, snapshot },
      },
      start || reliable,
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
