/**
 * Asynchronous texture sets: synthesised in a small Web Worker pool, wrapped as cached
 * Three.js textures on arrival. Falls back to the main thread (one set per idle slot)
 * when workers are unavailable, so a scene always gets its materials eventually.
 *
 * `resetTextureClient()` is called when a 3D stage tears down: it terminates the
 * workers and drops any result still in flight, so late results can never repopulate
 * a texture cache that has just been disposed.
 */
import { synthesize, type SynthMaps, type TextureKind } from "./texture-synth";
import { publishTextureProgress } from "./texture-progress";
import { textureKey, textureSetFromMaps, type TextureSet, type TextureSetOptions } from "./textures";

export { subscribeTextureProgress, textureProgress } from "./texture-progress";

type Pending = { key: string; resolve: (set: TextureSet) => void; reject: (err: Error) => void };
type WorkerReply = { id: number; maps?: SynthMaps; error?: string };

const inflight = new Map<string, Promise<TextureSet>>();
const ready = new Map<string, TextureSet>();
const pending = new Map<number, Pending>();

let pool: Worker[] | null = null;
let workersFailed = false;
let nextId = 1;
let cursor = 0;
let generation = 0;
let requested = 0;
let completed = 0;

function emit() {
  publishTextureProgress({ requested, completed });
}

function spawnPool(): Worker[] | null {
  if (workersFailed || typeof Worker === "undefined") return null;
  if (pool) return pool;
  try {
    const size = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    pool = Array.from({ length: size }, () => {
      const worker = new Worker(new URL("../workers/texture-worker.ts", import.meta.url), { type: "module", name: "sukoon-textures" });
      worker.onmessage = (event: MessageEvent<WorkerReply>) => settle(event.data);
      worker.onerror = () => failWorkers();
      return worker;
    });
    return pool;
  } catch {
    failWorkers();
    return null;
  }
}

/** A worker failed to load or crashed: finish everything outstanding on the main thread. */
function failWorkers() {
  workersFailed = true;
  pool?.forEach((w) => w.terminate());
  pool = null;
  const stranded = [...pending.values()];
  pending.clear();
  for (const job of stranded) {
    const [kind, size, seed, tint, normals] = job.key.split("|");
    enqueueMainThread(job.key, kind as TextureKind, { size: Number(size), seed: Number(seed), tint: tint || undefined, normals: normals === "n" }, job);
  }
}

function settle({ id, maps, error }: WorkerReply) {
  const job = pending.get(id);
  if (!job) return; // From a previous generation: dropped.
  pending.delete(id);
  if (!maps) {
    job.reject(new Error(error ?? "Texture synthesis failed"));
    return;
  }
  job.resolve(textureSetFromMaps(job.key, maps));
}

const mainQueue: Array<() => void> = [];
let mainBusy = false;

function pumpMainThread() {
  if (mainBusy) return;
  const next = mainQueue.shift();
  if (!next) return;
  mainBusy = true;
  const run = () => {
    next();
    mainBusy = false;
    pumpMainThread();
  };
  if ("requestIdleCallback" in window) window.requestIdleCallback(run, { timeout: 400 });
  else setTimeout(run, 16);
}

function enqueueMainThread(key: string, kind: TextureKind, options: TextureSetOptions, job: Pending) {
  const gen = generation;
  mainQueue.push(() => {
    if (gen !== generation) return;
    try {
      job.resolve(textureSetFromMaps(key, synthesize(kind, options)));
    } catch (err) {
      job.reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
  pumpMainThread();
}

/** Load a texture set, synthesising it off the main thread the first time. */
export function loadTextureSet(kind: TextureKind, options: TextureSetOptions = {}): Promise<TextureSet> {
  const key = textureKey(kind, options);
  const done = ready.get(key);
  if (done) return Promise.resolve(done);
  const existing = inflight.get(key);
  if (existing) return existing;

  const gen = generation;
  requested += 1;
  emit();
  const promise = new Promise<TextureSet>((resolve, reject) => {
    const job: Pending = { key, resolve, reject };
    const workers = spawnPool();
    if (workers) {
      const id = nextId++;
      pending.set(id, job);
      workers[cursor++ % workers.length].postMessage({ id, kind, options });
    } else {
      enqueueMainThread(key, kind, options, job);
    }
  }).then(
    (set) => {
      if (gen === generation) {
        ready.set(key, set);
        inflight.delete(key);
        completed += 1;
        emit();
      }
      return set;
    },
    (err: Error) => {
      if (gen === generation) {
        inflight.delete(key);
        completed += 1;
        emit();
      }
      throw err;
    },
  );
  inflight.set(key, promise);
  return promise;
}

/** Count an external texture load (photographic PBR sets, HDR environments) in the loading progress. */
export function trackTextureJob<T>(job: Promise<T>): Promise<T> {
  const gen = generation;
  requested += 1;
  emit();
  const finish = () => {
    if (gen !== generation) return;
    completed += 1;
    emit();
  };
  job.then(finish, finish);
  return job;
}

/** Tear down: terminate workers and forget everything in flight. Call after disposing the texture cache. */
export function resetTextureClient(): void {
  generation += 1;
  pool?.forEach((w) => w.terminate());
  pool = null;
  pending.clear();
  inflight.clear();
  ready.clear();
  mainQueue.length = 0;
  requested = 0;
  completed = 0;
  emit();
}
