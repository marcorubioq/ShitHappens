import { deflateSync, inflateSync, strFromU8, strToU8 } from 'fflate';
import type { Quaternion, Vector3 } from './index';

/**
 * Binary form of a trimmed frame: poses as small integers, everything else as
 * deflated JSON. A full room fits in about 2 KB, so one lost packet rarely
 * costs a frame and the host can feed nine guests from a home connection.
 *
 * Layout: u8 version, u8 participants, u16 JSON bytes, JSON, then per
 * participant a torso (position f32 x3, rotation i16 x4, velocity i16 x3) and
 * four limbs (offset from the torso i16 x3, rotation i16 x4). Little endian.
 */
interface Pose {
  position: Vector3;
  rotation: Quaternion;
}
export interface WirePose {
  body: Pose & { velocity: Vector3 };
  limbs: Pose[];
}
const HEADER = 4;
const LIMBS = 4;
const POSE_BYTES = 26 + LIMBS * 14;
/** Steps per metre: 2 mm velocities up to 65 m/s, 0.25 mm limbs up to 8 m. */
const VELOCITY = 500;
const LIMB = 4000;
const UNIT = 32767;
const MAX_REST = 64_000;
/** Common text both sides already know, so small frames do not resend it. */
const DICTIONARY = strToU8(
  '"headPoopArmed":false,"rebounding":false,"grip":{"anchor":{"x":0,"y":0,"z":0},"ready":false},"windup":{"ability":"vomit","remaining":0.,"grab":{"targetId":"player-1","remaining":0.,"grabbedBy":"player-"trappedRemaining":0,"streams":[{"actorId":"player-","origin":{"x":,"y":,"z":,"end":{"x":"events":[{"id":1,"kind":"trap-trigger","head-poop","dash","vomit","position":{"x":,"direction":{"x":"remaining":0."traps":[{"id":1,"ownerId":"player-"age":"state":"hanging","downed","recovering","unstable","airborne","cooldowns":{"pee":0,"vomit":0,"trap":0,"dash":0},"channelRemaining":0,"stunRemaining":0,"immunityRemaining":0,"channeling":false,"place":1,"deliveries":0,"lootPoints":0,"kos":0,"falls":0,"roundKos":0,"roundFalls":0,"generation":0,"respawning":false,"respawnRemaining":0,"character":{"tick":"state":"grounded","grounded":true,"facing":-"jumps":0},{"id":"player-1","player-2","player-3","player-4","player-5","player-6","player-7","player-8","player-9","player-10","player-11","player-12"',
);
const int16 = (value: number, scale: number) =>
  Math.max(-UNIT, Math.min(UNIT, Math.round(value * scale)));

export function packFrame(
  version: number,
  rest: string,
  poses: readonly WirePose[],
): Uint8Array<ArrayBuffer> {
  const json = deflateSync(strToU8(rest), {
    level: 6,
    mem: 4,
    dictionary: DICTIONARY,
  });
  const bytes = new Uint8Array(
    HEADER + json.length + poses.length * POSE_BYTES,
  );
  const view = new DataView(bytes.buffer);
  bytes[0] = version;
  bytes[1] = poses.length;
  view.setUint16(2, json.length, true);
  bytes.set(json, HEADER);
  let at = HEADER + json.length;
  const put = (value: number, scale: number) => {
    view.setInt16(at, int16(value, scale), true);
    at += 2;
  };
  const putRotation = ({ x, y, z, w }: Quaternion) => {
    for (const value of [x, y, z, w]) put(value, UNIT);
  };
  for (const { body, limbs } of poses) {
    const { x, y, z } = body.position;
    for (const value of [x, y, z]) {
      view.setFloat32(at, value, true);
      at += 4;
    }
    putRotation(body.rotation);
    put(body.velocity.x, VELOCITY);
    put(body.velocity.y, VELOCITY);
    put(body.velocity.z, VELOCITY);
    for (let i = 0; i < LIMBS; i++) {
      const limb = limbs[i]!;
      put(limb.position.x - x, LIMB);
      put(limb.position.y - y, LIMB);
      put(limb.position.z - z, LIMB);
      putRotation(limb.rotation);
    }
  }
  return bytes;
}

/** Throws on malformed data; the caller treats that as an invalid message. */
export function unpackFrame(
  data: ArrayBuffer | Uint8Array,
  version: number,
): { rest: string; poses: WirePose[] } {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint8(1);
  const jsonBytes = view.getUint16(2, true);
  if (
    bytes[0] !== version ||
    bytes.length !== HEADER + jsonBytes + count * POSE_BYTES
  )
    throw new RangeError('Invalid frame');
  // A fixed buffer: hostile data cannot expand past it.
  const rest = strFromU8(
    inflateSync(bytes.subarray(HEADER, HEADER + jsonBytes), {
      out: new Uint8Array(MAX_REST),
      dictionary: DICTIONARY,
    }),
  );
  let at = HEADER + jsonBytes;
  const get = (scale: number) => {
    at += 2;
    return view.getInt16(at - 2, true) / scale;
  };
  const getFloat = () => {
    at += 4;
    return view.getFloat32(at - 4, true);
  };
  const getRotation = () => ({
    x: get(UNIT),
    y: get(UNIT),
    z: get(UNIT),
    w: get(UNIT),
  });
  const poses = Array.from({ length: count }, (): WirePose => {
    const position = { x: getFloat(), y: getFloat(), z: getFloat() };
    const rotation = getRotation();
    const velocity = { x: get(VELOCITY), y: get(VELOCITY), z: get(VELOCITY) };
    const limbs = Array.from({ length: LIMBS }, () => ({
      position: {
        x: position.x + get(LIMB),
        y: position.y + get(LIMB),
        z: position.z + get(LIMB),
      },
      rotation: getRotation(),
    }));
    return { body: { position, rotation, velocity }, limbs };
  });
  return { rest, poses };
}
