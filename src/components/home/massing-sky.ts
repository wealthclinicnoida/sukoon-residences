/**
 * Day and dusk skies for the portal massing model, shared by the three.js scene (fog and
 * mist colours) and the frame's CSS backdrop behind the transparent canvas, so the
 * fogged ridge melts into the sky. Free of three.js so the teaser can import it.
 */
export const MASSING_SKY = {
  day: { fog: "#C9CCC6", mist: "#E6E5DF", backdrop: "linear-gradient(180deg, #8E9DAA 0%, #B3BCBF 22%, #C9CCC6 46%, #C9CCC6 100%)" },
  dusk: { fog: "#18223A", mist: "#26324C", backdrop: "linear-gradient(180deg, #3D3A55 0%, #27304A 20%, #18223A 46%, #18223A 100%)" },
} as const;
