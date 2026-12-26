"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { useEntrance } from "./use-entrance";

interface InViewProps {
  children: ReactNode;
  as?: "div" | "section" | "figure" | "span";
  className?: string;
  style?: CSSProperties;
}

/**
 * A server-rendered block whose descendants animate on entry: it carries the
 * data-motion attribute that the .split-word, .rise-in, .pause-open and .map-draw rules
 * key off. Children keep rendering on the server.
 */
export function InView({ children, as: Tag = "div", className, style }: InViewProps) {
  const ref = useRef<HTMLElement>(null);
  useEntrance(ref);
  return (
    <Tag ref={ref as never} className={className} style={style}>
      {children}
    </Tag>
  );
}
