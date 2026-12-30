"use client";

/**
 * DOM labels pinned to a point in the 3D scene (beacons, room labels, tour markers).
 *
 * A trimmed stand-in for drei's <Html> (position + centring only). Like drei, each label
 * renders its children into a small React root of its own, laid over the canvas and
 * moved every frame. Unlike drei, it never unmounts that root synchronously: when the
 * canvas is torn down inside a React commit (Strict Mode's double mount in development,
 * a route hidden by <Activity>, a WebGL reset), the label is detached at once and its
 * root unmounted right after the commit. A synchronous unmount there is a race React
 * reports as a console error ("Attempted to synchronously unmount a root while React
 * was already rendering"), which is what lit the dev overlay on /explore.
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as THREE from "three";

const world = new THREE.Vector3();

interface SceneHtmlProps {
  position: [number, number, number];
  children: ReactNode;
  /** Stacking order among the canvas overlays (below the page chrome). */
  zIndex?: number;
}

export function SceneHtml({ position, children, zIndex = 20 }: SceneHtmlProps) {
  const anchor = useRef<THREE.Group>(null);
  const root = useRef<Root | null>(null);
  /** The label's host element: created with its root, owned by the effect below. */
  const node = useRef<HTMLDivElement | null>(null);
  const last = useRef("");
  const gl = useThree((s) => s.gl);

  useLayoutEffect(() => {
    const parent = gl.domElement.parentNode;
    if (!parent) return;
    const el = document.createElement("div");
    el.style.position = "absolute";
    el.style.top = "0";
    el.style.left = "0";
    el.style.willChange = "transform";
    el.style.zIndex = String(zIndex);
    parent.appendChild(el);
    const r = createRoot(el);
    node.current = el;
    root.current = r;
    last.current = "";
    return () => {
      node.current = null;
      root.current = null;
      el.remove();
      queueMicrotask(() => r.unmount());
    };
  }, [gl, zIndex]);

  // Re-render the label's own root whenever its content changes.
  useLayoutEffect(() => {
    root.current?.render(children);
  });

  useFrame(({ camera, size }) => {
    const g = anchor.current;
    const el = node.current;
    if (!g || !el) return;
    g.getWorldPosition(world).project(camera);
    // Behind the camera (or beyond the far plane): hide rather than mirror onto the screen.
    if (world.z < -1 || world.z > 1) {
      if (last.current !== "hidden") {
        el.style.display = "none";
        last.current = "hidden";
      }
      return;
    }
    const x = Math.round((world.x * 0.5 + 0.5) * size.width);
    const y = Math.round((-world.y * 0.5 + 0.5) * size.height);
    const t = `translate3d(${x}px,${y}px,0) translate(-50%,-50%)`;
    if (t !== last.current) {
      if (last.current === "hidden" || last.current === "") el.style.display = "block";
      el.style.transform = t;
      last.current = t;
    }
  });

  return <group ref={anchor} position={position} />;
}
