import { isLook } from '@sh/shared';
import type { Look } from '@sh/shared';

const KEY = 'sh-look';
/** The character this player chose last time on this device. */
export function savedLook(): Look {
  try {
    const look = localStorage.getItem(KEY);
    return isLook(look) ? look : 'cat';
  } catch {
    return 'cat';
  }
}
export function saveLook(look: Look) {
  try {
    localStorage.setItem(KEY, look);
  } catch {
    /* Storage can be unavailable in private sessions. */
  }
}
