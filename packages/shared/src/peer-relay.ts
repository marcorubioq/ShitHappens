/**
 * Envelope for game messages that travel through the room server, when two
 * players cannot reach each other directly. The server only reads the header.
 * Byte 0: the guest's slot (the receiver from the host, the sender for it).
 * Byte 1: flags. Then the message, UTF-8 or binary.
 */
export const RELAY_HEADER = 2;
/** The message is JSON text. */
const TEXT = 1;
/** Old states are worthless: whoever is behind may skip it. */
export const RELAY_SKIPPABLE = 2;
/** Largest envelope: a full frame of a full room, with room to spare. */
export const MAX_RELAY_BYTES = 128_000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function packRelay(
  slot: number,
  data: string | Uint8Array,
  skippable: boolean,
): Uint8Array<ArrayBuffer> {
  const body = typeof data === 'string' ? encoder.encode(data) : data;
  const bytes = new Uint8Array(RELAY_HEADER + body.length);
  bytes[0] = slot;
  bytes[1] =
    (typeof data === 'string' ? TEXT : 0) | (skippable ? RELAY_SKIPPABLE : 0);
  bytes.set(body, RELAY_HEADER);
  return bytes;
}
export function unpackRelay(
  data: ArrayBuffer,
): { slot: number; data: string | ArrayBuffer } | null {
  if (data.byteLength <= RELAY_HEADER) return null;
  const [slot, flags] = new Uint8Array(data, 0, RELAY_HEADER) as unknown as [
    number,
    number,
  ];
  const body = data.slice(RELAY_HEADER);
  return { slot, data: flags & TEXT ? decoder.decode(body) : body };
}
