import { ArchitecturalPlate } from "@/components/plate/ArchitecturalPlate";
import { project } from "@/data/project";
import { PauseStage } from "./PauseStage";

/** The deck line in two spoken beats, split before its "and" (the words are unchanged). */
function beats(line: string): readonly [string, string] {
  const at = line.indexOf(" and ");
  return at > 0 ? [line.slice(0, at), line.slice(at + 1)] : [line, ""];
}

/**
 * Band 4 (#pause): stepping out onto the infinity terrace at dusk. The courtyard still
 * settles its zoom under slow valley mist and whisper-light glints on the pool, while
 * the ( ) device opens outward and the deck's third line arrives in two beats: "The joy
 * of doing nothing", a breath, "and feeling everything." "Listen to the valley" switches
 * the ambient soundscape (muted until chosen, shared with the header toggle). The
 * photograph is server-rendered; the stage, motion and canvases are client.
 */
export function PauseBand() {
  return (
    <PauseStage
      plate={<ArchitecturalPlate slot="pause-courtyard" fill sizes="(max-aspect-ratio: 7/3) 300vh, 125vw" />}
      beats={beats(project.lines.pause)}
      footnote="Representative photograph · synthesised ambient soundscape (muted until chosen)"
    />
  );
}
