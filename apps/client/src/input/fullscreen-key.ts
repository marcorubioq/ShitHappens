/** Just what the full-screen toggle needs from the page. */
export interface FullscreenDocument {
  fullscreenElement: Element | null;
  exitFullscreen(): Promise<void>;
  documentElement: {
    requestFullscreen(options?: FullscreenOptions): Promise<void>;
  };
}

/**
 * F11 on a PC: real full screen through the page itself, so the pointer lock
 * and the menus keep working, instead of the browser's own F11 mode.
 * Returns whether the key was handled.
 */
export function toggleFullscreenKey(
  event: Pick<
    KeyboardEvent,
    'code' | 'repeat' | 'altKey' | 'ctrlKey' | 'metaKey' | 'preventDefault'
  >,
  doc: FullscreenDocument,
): boolean {
  if (
    event.code !== 'F11' ||
    event.repeat ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  )
    return false;
  event.preventDefault();
  const done = doc.fullscreenElement
    ? doc.exitFullscreen()
    : doc.documentElement.requestFullscreen({ navigationUI: 'hide' });
  void done.catch(() => {
    /* The game works without full screen. */
  });
  return true;
}
