/**
 * Texture loading progress, kept free of three.js so DOM loaders (the /explore
 * loading screen) can read it without pulling the 3D bundle into their chunk.
 * texture-client.ts publishes here; anything may subscribe.
 */
import { useSyncExternalStore } from "react";

export interface TextureProgress {
  /** Sets requested since the last reset. */
  requested: number;
  /** Sets finished (or failed) since the last reset. */
  completed: number;
}

const listeners = new Set<() => void>();
const initial: TextureProgress = { requested: 0, completed: 0 };
let snapshot: TextureProgress = initial;

export function publishTextureProgress(next: TextureProgress): void {
  snapshot = next;
  for (const fn of listeners) fn();
}

export function textureProgress(): TextureProgress {
  return snapshot;
}

export function subscribeTextureProgress(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useTextureProgress(): TextureProgress {
  return useSyncExternalStore(subscribeTextureProgress, textureProgress, () => initial);
}
