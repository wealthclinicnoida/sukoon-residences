/**
 * Optional overrides for the show residence. /explore renders the residence with
 * none, exactly as built; /studio passes the visitor's design for one room, so the
 * Decor Studio dresses the same architectural shell rather than a copy of it.
 *
 * Three-free: the studio maps its DesignConfig onto these types outside the canvas.
 */
import type { MaterialPresetId } from "@/data/materials";
import type { FinishOverrides } from "./layout";

export type SeatingForm = "low-modular" | "curved" | "structured";
export type TableForm = "sculpted" | "monolith" | "inlay";
export type CeilingForm = "flat" | "cove" | "beams";

/** Plan rooms the studio can furnish. */
export type FurnishedRoomId = "living-pavilion" | "dining-atelier" | "master-sanctuary" | "meditation-alcove";

export interface FurnishingConfig {
  room: FurnishedRoomId;
  seating: { form: SeatingForm; fabric: MaterialPresetId };
  table: { form: TableForm; material: MaterialPresetId };
  /** Null: no rug, the floor finish shows. */
  rug: MaterialPresetId | null;
  accents: { accentChair: boolean; planter: boolean; art: boolean; curtains: boolean };
}

export interface ResidenceOverrides {
  finishes?: FinishOverrides;
  furnishing?: FurnishingConfig;
  ceiling?: { room: FurnishedRoomId; form: CeilingForm };
}
