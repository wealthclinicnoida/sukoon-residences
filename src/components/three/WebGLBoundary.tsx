"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

interface BoundaryProps {
  /** Rendered instead of the canvas when WebGL cannot start or throws. */
  fallback: (retry: () => void) => ReactNode;
  children: ReactNode;
  onError?: (error: Error) => void;
}

interface BoundaryState {
  failed: boolean;
  attempt: number;
}

/**
 * Error boundary for anything that touches WebGL. Catches renderer creation
 * failures (no GPU, blocked WebGL, context limit) and scene errors, then hands
 * over to an architectural fallback. Retrying remounts the subtree fresh.
 */
export class WebGLBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { failed: false, attempt: 0 };

  static getDerivedStateFromError(): Partial<BoundaryState> {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error);
    if (process.env.NODE_ENV !== "production") console.warn("[webgl] scene failed", error, info.componentStack);
  }

  retry = () => this.setState((s) => ({ failed: false, attempt: s.attempt + 1 }));

  render() {
    if (this.state.failed) return this.props.fallback(this.retry);
    return <WebGLAttempt key={this.state.attempt}>{this.props.children}</WebGLAttempt>;
  }
}

function WebGLAttempt({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** Cheap capability probe. Creates and immediately releases a context, so call it once. */
export function webglAvailable(): boolean {
  if (typeof document === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
