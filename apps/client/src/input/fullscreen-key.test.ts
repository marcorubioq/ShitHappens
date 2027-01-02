import { expect, it, vi } from 'vitest';
import { toggleFullscreenKey } from './fullscreen-key';

const key = (code: string, extra: Partial<KeyboardEvent> = {}) => ({
  code,
  repeat: false,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  preventDefault: vi.fn(),
  ...extra,
});
const page = (full: boolean) => ({
  fullscreenElement: full ? ({} as Element) : null,
  exitFullscreen: vi.fn(() => Promise.resolve()),
  documentElement: { requestFullscreen: vi.fn(() => Promise.resolve()) },
});

it('enters and leaves full screen with F11', () => {
  const windowed = page(false);
  const press = key('F11');
  expect(toggleFullscreenKey(press, windowed)).toBe(true);
  expect(press.preventDefault).toHaveBeenCalled();
  expect(windowed.documentElement.requestFullscreen).toHaveBeenCalled();
  const full = page(true);
  expect(toggleFullscreenKey(key('F11'), full)).toBe(true);
  expect(full.exitFullscreen).toHaveBeenCalled();
});

it('leaves other keys and held or modified F11 alone', () => {
  const doc = page(false);
  expect(toggleFullscreenKey(key('KeyF'), doc)).toBe(false);
  expect(toggleFullscreenKey(key('F11', { repeat: true }), doc)).toBe(false);
  expect(toggleFullscreenKey(key('F11', { ctrlKey: true }), doc)).toBe(false);
  expect(doc.documentElement.requestFullscreen).not.toHaveBeenCalled();
});

it('keeps playing when the browser refuses full screen', async () => {
  const doc = page(false);
  doc.documentElement.requestFullscreen = vi.fn(() =>
    Promise.reject(new Error('denied')),
  );
  expect(toggleFullscreenKey(key('F11'), doc)).toBe(true);
  await Promise.resolve();
});
