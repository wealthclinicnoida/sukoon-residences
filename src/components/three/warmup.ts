/**
 * Shader and texture warm-up, run once per scene while the loading veil still covers it.
 *
 * three compiles a material's program and uploads its textures the first time an object
 * using it enters the view. On ANGLE / D3D11 a program can take a few hundred
 * milliseconds, so the first orbit of a room, or the first look out of a window, used to
 * hitch on every newly seen material. `warmScene` compiles every material in the scene,
 * visible or not (KHR_parallel_shader_compile keeps the page responsive while the driver
 * works) and uploads every loaded texture, then resolves, or after `capMs` regardless.
 *
 * The stages render through the post pipeline into half-float targets, where three
 * compiles programs without tone mapping and in linear output: the compile runs with a
 * 1×1 target bound so the programs it builds are the ones the frame will use.
 */
import * as THREE from "three";

function texturesOf(material: THREE.Material, into: Set<THREE.Texture>) {
  for (const value of Object.values(material)) {
    if ((value as THREE.Texture | null)?.isTexture) into.add(value as THREE.Texture);
  }
  // ShaderMaterial uniforms, and those a patched built-in keeps for its onBeforeCompile
  // (terrain, rocks: `userData.uniforms`).
  for (const uniforms of [(material as THREE.ShaderMaterial).uniforms, (material.userData as { uniforms?: Record<string, THREE.IUniform> }).uniforms]) {
    if (!uniforms) continue;
    for (const u of Object.values(uniforms)) {
      if ((u?.value as THREE.Texture | null)?.isTexture) into.add(u.value as THREE.Texture);
    }
  }
}

/**
 * Keeps a live scene warm after its veil has lifted: texture sets that finish loading
 * later (photographic PBR, worker-drawn textures) would otherwise upload, and their
 * materials recompile, only when the camera first turns toward them, mid-orbit. Call
 * `tick` every frame; every `every` frames it looks for materials whose program is out
 * of date and textures whose data is newer than their upload, and handles at most
 * `budget` textures and one compile batch per pass, so no single frame takes the cost.
 * A material counts as out of date once its version has held for a whole pass: one
 * re-flagged every frame is being driven live and compiles in its own render anyway.
 */
export class SceneWarmer {
  private readonly materials = new WeakMap<THREE.Material, number>();
  private readonly pending = new WeakMap<THREE.Material, number>();
  private readonly textures = new WeakMap<THREE.Texture, number>();
  private frame = 0;
  private compiling = false;
  private target: THREE.WebGLRenderTarget | null = null;

  constructor(
    private readonly every = 20,
    private readonly budget = 2,
  ) {}

  tick(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void {
    this.frame += 1;
    if (this.frame % this.every !== 0) return;
    const stale: THREE.Object3D[] = [];
    const uploads = new Set<THREE.Texture>();
    const found = new Set<THREE.Texture>();
    // Materials are shared by many meshes: each is checked once per pass.
    const checked = new Map<THREE.Material, boolean>();
    scene.traverse((o) => {
      const material = (o as THREE.Mesh).material;
      if (!material) return;
      for (const m of Array.isArray(material) ? material : [material]) {
        let isStale = checked.get(m);
        if (isStale === undefined) {
          isStale = false;
          if (this.materials.get(m) !== m.version) {
            if (this.pending.get(m) === m.version) {
              isStale = true;
              this.materials.set(m, m.version);
            } else this.pending.set(m, m.version);
          }
          checked.set(m, isStale);
          found.clear();
          texturesOf(m, found);
          for (const t of found) {
            if (t.version > 0 && this.textures.get(t) !== t.version && !(t as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture && !(t as THREE.DepthTexture).isDepthTexture) uploads.add(t);
          }
        }
        if (isStale) stale.push(o);
      }
    });
    for (const t of [...uploads].slice(0, this.budget)) {
      renderer.initTexture(t);
      this.textures.set(t, t.version);
    }
    if (stale.length && !this.compiling) {
      const previous = renderer.getRenderTarget();
      this.target ??= new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
      const target = this.target;
      const batch = new Set(stale.slice(0, 24));
      // Anything past this batch is looked at again on the next pass.
      for (const o of stale.slice(24)) {
        const material = (o as THREE.Mesh).material;
        for (const m of Array.isArray(material) ? material : [material]) this.materials.delete(m);
      }
      this.compiling = true;
      try {
        renderer.setRenderTarget(target);
        const waits: Promise<unknown>[] = [];
        for (const o of batch) waits.push(renderer.compileAsync(o, camera, scene));
        void Promise.all(waits).finally(() => {
          this.compiling = false;
        });
      } catch {
        this.compiling = false;
      } finally {
        renderer.setRenderTarget(previous);
      }
    }
  }

  dispose(): void {
    this.target?.dispose();
    this.target = null;
  }

  /** Everything currently in `scene` counts as warm (call after `warmScene`). */
  mark(scene: THREE.Scene): void {
    scene.traverse((o) => {
      const material = (o as THREE.Mesh).material;
      if (!material) return;
      for (const m of Array.isArray(material) ? material : [material]) {
        this.materials.set(m, m.version);
        const found = new Set<THREE.Texture>();
        texturesOf(m, found);
        for (const t of found) if (t.version > 0) this.textures.set(t, t.version);
      }
    });
  }
}

export function warmScene(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, { offscreen = true, capMs = 2500 } = {}): Promise<void> {
  const textures = new Set<THREE.Texture>();
  scene.traverse((o) => {
    const material = (o as THREE.Mesh).material;
    if (!material) return;
    for (const m of Array.isArray(material) ? material : [material]) texturesOf(m, textures);
  });
  for (const t of textures) {
    // Only textures whose data has arrived; render-target and depth textures belong to their passes.
    if (t.version > 0 && !(t as THREE.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture && !(t as THREE.DepthTexture).isDepthTexture) {
      renderer.initTexture(t);
    }
  }

  let compiled: Promise<unknown>;
  const previous = renderer.getRenderTarget();
  const target = offscreen ? new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }) : null;
  try {
    if (target) renderer.setRenderTarget(target);
    compiled = renderer.compileAsync(scene, camera);
  } catch {
    compiled = Promise.resolve();
  } finally {
    renderer.setRenderTarget(previous);
    target?.dispose();
  }
  return new Promise<void>((resolve) => {
    const timer = window.setTimeout(resolve, capMs);
    compiled.then(
      () => {
        window.clearTimeout(timer);
        resolve();
      },
      () => {
        window.clearTimeout(timer);
        resolve();
      },
    );
  });
}
