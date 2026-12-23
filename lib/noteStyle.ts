// Deterministic per-message styling for sticky notes (safe for client and server).

export const NOTE_TINTS = ["pearl", "ivory", "blush", "mist", "champagne"] as const;
export type NoteTint = (typeof NOTE_TINTS)[number];

/** Max absolute tilt in degrees. */
export const MAX_ROTATION = 1.5;

/** FNV-1a 32-bit hash: small, fast, and stable across runtimes. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function noteStyle(id: string): { tint: NoteTint; rotation: number } {
  const hash = hashString(id);
  const tint = NOTE_TINTS[hash % NOTE_TINTS.length];
  // 31 steps between -MAX_ROTATION and +MAX_ROTATION, from different bits than the tint.
  const step = (hash >>> 8) % 31;
  const rotation = Math.round((-MAX_ROTATION + (step / 30) * 2 * MAX_ROTATION) * 10) / 10;
  return { tint, rotation };
}
