import type { ExploreState } from "@/lib/routes";

/**
 * Which 3D scene a URL state needs. Exterior, floor plates and unit cards share the
 * exterior scene, so moving between them never fades; changing scene does.
 */
export function stageKey(state: ExploreState): string {
  switch (state.view) {
    case "scene":
      return `scene:${state.scene}`;
    case "cutaway":
      return `cutaway:${state.level}`;
    default:
      return "exterior";
  }
}

export type ExploreMode = "exterior" | "cutaway" | "scene";

export const modeOf = (state: ExploreState): ExploreMode => (state.view === "scene" ? "scene" : state.view === "cutaway" ? "cutaway" : "exterior");
