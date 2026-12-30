/**
 * Day and dusk skies for the portal massing model, shared by the three.js scene (fog and
 * mist colours) and the frame's CSS backdrop behind the transparent canvas, so the
 * fogged ridge melts into the sky. Free of three.js so the teaser can import it.
 *
 * `MASSING_WEATHER` holds the same pair for the Mist and Rain views: the scene eases its
 * fog toward these colours while the backdrop crossfades to the matching gradient.
 */
export const MASSING_SKY = {
  day: { fog: "#C9CCC6", mist: "#E6E5DF", backdrop: "linear-gradient(180deg, #8E9DAA 0%, #B3BCBF 22%, #C9CCC6 46%, #C9CCC6 100%)" },
  dusk: { fog: "#18223A", mist: "#26324C", backdrop: "linear-gradient(180deg, #3D3A55 0%, #27304A 20%, #18223A 46%, #18223A 100%)" },
} as const;

export const MASSING_WEATHER = {
  mist: {
    day: { fog: "#D2D4CF", backdrop: "linear-gradient(180deg, #B9C1C4 0%, #C9CDCA 26%, #D2D4CF 44%, #D2D4CF 100%)" },
    dusk: { fog: "#232C40", backdrop: "linear-gradient(180deg, #353850 0%, #2A3247 22%, #232C40 44%, #232C40 100%)" },
  },
  rain: {
    day: { fog: "#9AA2A6", backdrop: "linear-gradient(180deg, #737D85 0%, #8B949A 24%, #9AA2A6 46%, #9AA2A6 100%)" },
    dusk: { fog: "#121A29", backdrop: "linear-gradient(180deg, #22263A 0%, #1A2132 22%, #121A29 46%, #121A29 100%)" },
  },
} as const;
