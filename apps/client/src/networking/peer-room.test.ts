import { expect, test, vi } from 'vitest';
import type { PeerMessage } from '@sh/shared';
import { PeerRoom } from './peer-room';

const message: PeerMessage = { type: 'ping', time: 1 };

function roomWithQueue(queued: number) {
  const room = new PeerRoom({ message: vi.fn(), closed: vi.fn() });
  const channel = () => ({
    readyState: 'open',
    bufferedAmount: queued,
    send: vi.fn(),
    close: vi.fn(),
  });
  const control = channel(),
    state = channel();
  const links = (room as unknown as { links: Map<string, unknown> }).links;
  links.set('player-1', { control, state, rtc: { close: vi.fn() } });
  return { room, control, state, links };
}

test('state goes out while the queue is short', () => {
  const { room, state } = roomWithQueue(4_000);
  room.send(message);
  expect(state.send).toHaveBeenCalledOnce();
});

test('a backed up connection skips state but keeps the player and control messages', () => {
  const { room, control, state, links } = roomWithQueue(10_000);
  room.send(message);
  expect(state.send).not.toHaveBeenCalled();
  room.send(message, true);
  expect(control.send).toHaveBeenCalledOnce();
  expect(links.has('player-1')).toBe(true);
});

test('a control channel that cannot catch up drops the player', () => {
  const { room, links } = roomWithQueue(600_000);
  room.send(message, true);
  expect(links.has('player-1')).toBe(false);
});

test('losing the room server keeps connected players and forgets who leaves', () => {
  const { room, links } = roomWithQueue(0);
  const inner = room as unknown as {
    ws: unknown;
    status: { role: string; players: { id: string }[] };
    survivesWithoutServer(): boolean;
    drop(id: string, message: string): void;
  };
  inner.ws = { close: vi.fn() };
  inner.status.role = 'host';
  inner.status.players = [{ id: 'player-0' }, { id: 'player-1' }];
  expect(inner.survivesWithoutServer()).toBe(false);
  Object.assign(links.get('player-1')!, { ready: true });
  expect(inner.survivesWithoutServer()).toBe(true);
  expect(links.has('player-1')).toBe(true);
  inner.drop('player-1', 'gone');
  expect(room.snapshot().players?.map((p) => p.id)).toEqual(['player-0']);
});
