/**
 * Wellness pillars, the daily rhythm and the material and sustainability principles.
 * Amenity specifications are DEMO PLACEHOLDERS until the client's amenity schedule arrives.
 */
import type { AssetSlotId } from "@/lib/assets";
import type { LevelId } from "./ids";

export interface WellnessPillar {
  id: string;
  name: string;
  summary: string;
  /** One mono-set spec line, e.g. "34 °C · mineral water". */
  spec: string;
  level: LevelId | "grounds";
  plate: AssetSlotId;
}

export const wellnessPillars: WellnessPillar[] = [
  { id: "hydrotherapy", name: "Hydrotherapy Infinity Terrace", summary: "A warm mineral pool cantilevered toward the valley, with a cold plunge and steam room arranged as a quiet circuit.", spec: "34 °C · 18 m · cold plunge 12 °C", level: "B1", plate: "pillar-hydrotherapy" },
  { id: "yoga-deck", name: "Sunrise Yoga Deck", summary: "An open timber deck facing the valley and the Himalayan ridge, for sunrise practice and evening restorative classes.", spec: "220 sq.m. · east facing", level: "B1", plate: "pillar-yoga-deck" },
  { id: "breathwork-library", name: "Silent Breathwork Library", summary: "A hushed reading room and breathwork studio where speaking is gently discouraged.", spec: "Acoustic cedar · NC-20 target", level: "B1", plate: "pillar-breathwork-library" },
  { id: "forest-dining", name: "Forest Dining Pavilion", summary: "A pavilion in the trees serving seasonal food from the orchard and nearby farms.", spec: "40 covers · open kitchen", level: "grounds", plate: "pillar-forest-dining" },
  { id: "ayurveda-atelier", name: "Ayurveda Atelier", summary: "Treatment rooms for consultations and traditional therapies with resident practitioners.", spec: "4 treatment rooms · herbal dispensary", level: "B1", plate: "pillar-ayurveda-atelier" },
  { id: "orchard-trail", name: "Organic Orchard Trail", summary: "A walking loop through citrus, plum and peach trees on the terraced slope, with resting benches along the way.", spec: "1.2 km loop · 140 trees", level: "grounds", plate: "pillar-orchard-trail" },
];

export interface RhythmMoment {
  time: string;
  title: string;
  detail: string;
  /** Wellness pillars this part of the day uses (ids from wellnessPillars). */
  pillars: string[];
}

export const dailyRhythm: RhythmMoment[] = [
  { time: "06:00", title: "Breathwork", detail: "Pranayama on the yoga deck as the valley below fills with light.", pillars: ["yoga-deck", "breathwork-library"] },
  { time: "09:00", title: "Hydrotherapy", detail: "Warm pool, cold plunge, steam: a slow circuit before the day.", pillars: ["hydrotherapy"] },
  { time: "13:00", title: "Farm Table", detail: "A long lunch in the forest pavilion, from the orchard and local farms.", pillars: ["forest-dining", "orchard-trail"] },
  { time: "17:30", title: "Valley Dusk Pause", detail: "Watch the Ganga valley turn gold from the terrace, or ride down to the river for the evening aarti.", pillars: ["hydrotherapy"] },
  { time: "21:00", title: "Silent Rest", detail: "Lights dim to candlelight. The building settles into stillness.", pillars: ["breathwork-library", "ayurveda-atelier"] },
];

export interface Principle {
  id: string;
  title: string;
  body: string;
}

export const principles: Principle[] = [
  { id: "material-honesty", title: "Material honesty", body: "Lime, stone, timber and clay, left to age visibly. Nothing pretends to be something else." },
  { id: "biophilic", title: "Biophilic by plan", body: "Every room has a view to a tree, the river or the ridge. Cross-ventilation comes before air-conditioning." },
  { id: "water", title: "Water held on site", body: "Rainwater is harvested and greywater recycled for the orchard. Indicative targets pending design." },
  { id: "quiet", title: "Engineered quiet", body: "Acoustic separation between homes and soft-start mechanical plant, so the loudest sound is the forest." },
];

export const wellnessNote = {
  placeholder: true,
  note: "Amenity sizes, temperatures and programmes are indicative until the client's amenity schedule is confirmed.",
} as const;
