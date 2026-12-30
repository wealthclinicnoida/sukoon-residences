# Asset Replacement Guide

**Sukoon Res(i)dences · Wellness Living · Narendra Nagar, Rishikesh**

This guide lists everything on the site that is still a placeholder and how to replace it: photography, logo and favicon, the 3D backdrop, 360° photography, the photoreal renders, every demo dataset, the inquiry form's delivery, and the switches to flip at launch.

**Status at handoff (Phase 6, December 2026):**

- Every photograph is free-licence stand-in imagery. None shows the project or its site.
- Every figure (areas, prices, statuses, distances, amenity specs) is indicative demo data.
- The inquiry form runs in demo mode: it sends nothing.
- Six of the seven routes are `noindex`.
- Phase 7 adds empty slots for photoreal renders (§3c). Until files are supplied, `/explore` runs on the Live 3D model.

Nothing here should be treated as client-approved until the client confirms it.

Paths are relative to the repository root.

---

## 0. Ground rules

1. **Same file name, same aspect ratio.** If you overwrite a file in place, the only code change is the slot's `credit` and, if needed, its `alt` text.
2. **Keep every file local.** Images live under `public/assets/`. Do not hotlink.
3. **Credits follow the image.** For client-owned imagery, delete the slot's `credit`. For licensed stock, replace the credit. Update [`ASSET_CREDITS.md`](ASSET_CREDITS.md) in the same change. The footer's "Image credits" list is generated from the `credit` fields.
4. **Removing `src` is safe.** Delete a slot's `src` and the page falls back to a procedural plate drawn in the brand palette, so there is never a broken image.
5. **Verify after every batch** (see [§7](#7-verify-after-changes)).

---

## 1. Photography: the 27 image slots

All slots are defined in [`src/lib/assets.ts`](src/lib/assets.ts). Each one carries `id`, `alt`, `aspect`, `recommended` (the commission target), `src`, `credit` and `plate` (the procedural fallback).

`<ArchitecturalPlate slot="…">` renders the slot through `next/image`, which generates the smaller responsive sizes. Export each file once, at the recommended size.

All files sit in `public/assets/photos/`.

**Credit rule:** remove the slot's `credit` (and its row in `ASSET_CREDITS.md`) once the file is client-owned. If you replace it with other licensed stock, update the credit instead. The notes column flags where a slot needs more than that.

| # | Slot ID | File | Aspect | Recommended size | Format | Where it renders | Notes |
|---|---|---|---|---|---|---|---|
| 1 | `hero` | `hero.webp` | 16:9 | 3840 × 2160 | WebP | Home hero; `/explore` WebGL-failure fallback (exterior and level views) | |
| 2 | `manifesto` | `manifesto.webp` | 4:5 | 1600 × 2000 | WebP | Home manifesto band | Also remove the "Representative image" label |
| 3 | `pause-courtyard` | `pause-courtyard.webp` | 21:9 | 3840 × 1646 | WebP | Home pause band | |
| 4 | `studio-before` | `studio-before.webp` | 16:10 | 2400 × 1500 | WebP | Home Decor Studio before/after slider | Same camera as `studio-after` |
| 5 | `studio-after` | `studio-after.webp` | 16:10 | 2400 × 1500 | WebP | Home Decor Studio before/after slider | Same camera as `studio-before` |
| 6 | `closing` | `closing.webp` | 16:9 | 3840 × 2160 | WebP | Home closing band | |
| 7 | `og-default` | `og-default.jpg` | 1.91:1 | 1200 × 630 | **JPEG** | Social share card for every route (`src/app/layout.tsx`) | Final render needed before launch |
| 8 | `typology-forest-suite` | `typology-forest-suite.webp` | 4:3 | 1920 × 1440 | WebP | Home typology ledger; `/residences` typology card | |
| 9 | `typology-riverfront-sanctuary` | `typology-riverfront-sanctuary.webp` | 4:3 | 1920 × 1440 | WebP | Home typology ledger; `/residences` typology card | |
| 10 | `typology-ridge-residence` | `typology-ridge-residence.webp` | 4:3 | 1920 × 1440 | WebP | Home typology ledger; `/residences` typology card | |
| 11 | `typology-sky-villa` | `typology-sky-villa.webp` | 4:3 | 1920 × 1440 | WebP | Home typology ledger; `/residences` card; WebGL fallback for `/explore` cutaway and `/studio` | |
| 12 | `pillar-hydrotherapy` | `pillar-hydrotherapy.webp` | 4:5 | 1200 × 1500 | WebP | Home wellness band; `/wellness` hero, pillar card and Daily Rhythm thumbnail | |
| 13 | `pillar-yoga-deck` | `pillar-yoga-deck.webp` | 4:5 | 1200 × 1500 | WebP | Home wellness band; `/wellness` pillar card and Daily Rhythm thumbnail | |
| 14 | `pillar-breathwork-library` | `pillar-breathwork-library.webp` | 4:5 | 1200 × 1500 | WebP | Home wellness band; `/wellness` pillar card and Daily Rhythm thumbnail | |
| 15 | `pillar-forest-dining` | `pillar-forest-dining.webp` | 4:5 | 1200 × 1500 | WebP | Home wellness band; `/wellness` pillar card and Daily Rhythm thumbnail | |
| 16 | `pillar-ayurveda-atelier` | `pillar-ayurveda-atelier.webp` | 4:5 | 1200 × 1500 | WebP | Home wellness band; `/wellness` pillar card and Daily Rhythm thumbnail | |
| 17 | `pillar-orchard-trail` | `pillar-orchard-trail.webp` | 4:5 | 1200 × 1500 | WebP | Home wellness band; `/wellness` pillar card and Daily Rhythm thumbnail | |
| 18 | `tour-living-pavilion` | `tour-living-pavilion.webp` | 16:10 | 1280 × 800 | WebP | `/explore` 360° scene strip; full-screen WebGL fallback for that scene | Best taken from the same capture as §3b |
| 19 | `tour-dining-atelier` | `tour-dining-atelier.webp` | 16:10 | 1280 × 800 | WebP | `/explore` 360° scene strip; full-screen WebGL fallback for that scene | Best taken from the same capture as §3b |
| 20 | `tour-ridge-deck` | `tour-ridge-deck.webp` | 16:10 | 1280 × 800 | WebP | Home manifesto band (secondary image); `/explore` 360° scene strip; full-screen WebGL fallback for that scene | Best taken from the same capture as §3b |
| 21 | `tour-master-sanctuary` | `tour-master-sanctuary.webp` | 16:10 | 1280 × 800 | WebP | `/explore` 360° scene strip; full-screen WebGL fallback for that scene | Best taken from the same capture as §3b |
| 22 | `tour-spa-bath` | `tour-spa-bath.webp` | 16:10 | 1280 × 800 | WebP | `/explore` 360° scene strip; full-screen WebGL fallback for that scene | Best taken from the same capture as §3b |
| 23 | `tour-meditation-alcove` | `tour-meditation-alcove.webp` | 16:10 | 1280 × 800 | WebP | `/explore` 360° scene strip; full-screen WebGL fallback for that scene | Best taken from the same capture as §3b |
| 24 | `view-dawn-mist` | `view-dawn-mist.webp` | 21:9 | 3840 × 1646 | WebP | Home "The View" time slider (05:45); `/location` hero | Plot-verified view at the stated time |
| 25 | `view-clear-ridge` | `view-clear-ridge.webp` | 21:9 | 3840 × 1646 | WebP | Home "The View" time slider (11:00) | Plot-verified view at the stated time |
| 26 | `view-golden-valley` | `view-golden-valley.webp` | 21:9 | 3840 × 1646 | WebP | Home "The View" base image and slider (17:30) | Plot-verified view at the stated time |
| 27 | `view-blue-hour` | `view-blue-hour.webp` | 21:9 | 3840 × 1646 | WebP | Home "The View" time slider (20:30) | Plot-verified view at the stated time |

### Replacing a photograph

1. Export at the slot's aspect ratio and recommended size. Use WebP at quality 80–85, except `og-default`, which must be JPEG.
2. Overwrite the file under `public/assets/photos/`, keeping the same file name.
3. In `src/lib/assets.ts`:
   - Update the slot's `alt` so it describes the new image. It is read aloud by screen readers.
   - Delete or replace its `credit`.
4. Update `ASSET_CREDITS.md`.
5. When **all** third-party photos are gone, also update the wording that calls the imagery representative.
   - Find it with `grep -rni "representative" src`.
   - It appears in:
     - `TheView.tsx` (`PLACEHOLDER` and the "Representative" corner label)
     - `Manifesto.tsx` (the "Representative image" label and the secondary caption)
     - `TypologyLedger.tsx` (the inventory note under the residences gallery)
     - `StudioShowcase.tsx` (the before/after caption)
     - `WellnessBand.tsx` (the band note)
     - `src/app/wellness/page.tsx` (three captions)
     - `src/app/location/page.tsx` (hero caption)
     - `src/app/residences/page.tsx` (notes)
     - `BackdropCredit.tsx`
     - `SiteFooter.tsx` (the "Imagery … representative placeholder photography" line and the "Image credits" disclosure text)

---

## 2. Logo, crest and favicon

| Asset | Where it lives | Used by | Replace with |
|---|---|---|---|
| Gold crest | `public/assets/logo-placeholder-gold.png` → `logo.gold` in `src/lib/assets.ts` | Footer crest (`SiteFooter.tsx`); cover of the Studio PDF dossier (`src/components/studio/dossier.ts`, drawn via canvas) | Client's gold SVG master |
| Preloader crest (derived) | `public/assets/intro/crest-gold.webp`, `public/assets/intro/crest-draw.webp`, `src/components/shell/preloader-geometry.ts` → `introCrest` in `src/lib/assets.ts` | The first-visit overture (`Preloader.tsx` and its WebGL engine; the CSS reveal uses `crest-gold.webp` too) | Regenerate from the gold crest (see below). Do not edit these by hand |
| Navy logo | `public/assets/logo-placeholder.png` → `logo.navy` | Not rendered today. Kept for light grounds | Client's navy SVG master |
| Header and menu wordmark | `src/components/brand/Wordmark.tsx` | Typeset SUKOON / RES(I)DENCES in Montserrat (`SiteHeader.tsx`) | Optional: the drawn SVG lockup |
| Favicon | `src/app/favicon.ico` (16/32/48), `src/app/icon.svg`, `src/app/apple-icon.png` (180 × 180) | Browser tabs, bookmarks, home screens | Client's favicon mark, same file names |

Both logo PNGs are raster cuts from `Sukoon Branding.pdf`. The favicon set is a neutral placeholder: the site's pause-bracket device on deck navy.

**To swap in SVG logos:**

1. Add `public/assets/logo.svg` and `public/assets/logo-gold.svg`. Give each SVG explicit `width` and `height` attributes, not only a `viewBox`, so the PDF dossier's canvas can rasterise it.
2. In `src/lib/assets.ts`:
   - Point `logo.gold.src` and `logo.navy.src` at the new files.
   - Set each `width`/`height` to the SVG's proportions.
   - Set `placeholder: false` and update `note`.
3. `next/image` serves `.svg` files as they are (it skips optimisation for SVG automatically). No config change is needed.
4. **Brand rule:** the `#EDB752` gold crest appears only on navy grounds: in the footer, on the dossier cover and in the preloader (an approved exception). In the preloader the gold is limited to the crest and its hairlines. Never use it elsewhere on the site, and never as a fill for buttons or flat UI.

**Preloader crest:** the overture never reads the PNG directly. It uses three files derived from it: a 1024 × 1024 WebP of the crest, a draw-order map for the reveal, and the measured geometry of the type and medallions. When the gold crest changes, regenerate them (Python with Pillow, no other packages):

```bash
python scripts/build-intro-crest.py
```

The script reads `public/assets/logo-placeholder-gold.png`. If the client's master arrives as SVG, first export it to a transparent PNG at about 1200 px wide and point the script's `SRC` at that file. Then check the overture with `http://localhost:3000/?preloader=1`, which always replays it.

**Favicon:**

- Replace the three files in `src/app/`, keeping their names. Next.js writes the `<link>` tags.
- `favicon.ico` should contain 16, 32 and 48 px frames.
- `apple-icon.png` should be 180 × 180 with an opaque background.

---

## 3. 360° tour, valley backdrop and photoreal renders

### 3a. Valley panorama (the backdrop behind every 3D scene)

**Where it shows:** wrapped on a cylinder behind the procedural ridges (`src/components/three/HimalayanRidges.tsx` → `ValleyPanorama.tsx`). That covers the `/explore` exterior (Live 3D), the views out of the tour windows, and the `/studio` windows. Since Phase 7 the cutaway stands on a studio backdrop and no longer shows it.

**Current files:**

| File | Details |
|---|---|
| `public/assets/tours/valley-panorama.webp` | 4096 × 1190, sky keyed to transparency |
| `public/assets/tours/valley-panorama.jpg` | Fallback, no alpha |

Both show Ranikhet, not the plot.

**Brief for the replacement:** a survey-verified panorama shot from the plot at deck height. It should cover the outlook (about 200°) centred on the valley view, with the horizon kept level.

**Steps:**

1. **Stitch** a cylindrical panorama and crop it to the horizontal arc you will set in step 4.
2. **Key the sky to transparency.** Alpha should be 0 above the skyline, with a soft 2–4 px edge. Export as WebP with alpha, 4096 px wide (6144 px for high-DPI). Also export a JPEG fallback with the same framing.
3. **Overwrite the two files**, or point `valleyPanorama.src` / `.fallback` at new names. Then update `valleyPanorama.width` and `.height` in `src/lib/assets.ts`. They set the cylinder height, so a wrong value stretches the photo.
4. **Calibrate** in `src/components/three/ValleyPanorama.tsx`:

   | Constant | Now | Meaning |
   |---|---|---|
   | `PANORAMA_ARC_DEG` | `200` | The photo's true horizontal field of view in degrees, centred on plan north (the valley-facing side of the model) |
   | `RIDGE_V` | `0.64` | Vertical position of the forested ridge line in the photo (0 = bottom edge, 1 = top) |
   | `PANORAMA_RIDGE_DEG` | `5` | Elevation above the horizon where that ridge line should sit. `HimalayanRidges` also uses it to lower the procedural ring under the photo |
   | Fragment shader `smoothstep(0.66, 0.72, uv.y)` | — | JPEG-fallback sky cut (the fallback has no alpha). Move both values to just above the new skyline |
   | `PANORAMA_RADIUS` | `1380` | Leave as is |

5. **Check the four lighting moods** (dawn, day, golden hour, twilight) on the `/explore` exterior and through one tour window. The photo is colour-graded live by mood.
6. **Credits:**
   - Licensed image: update `valleyPanorama.credit`.
   - Client-owned image:
     - Delete `valleyPanorama.credit`.
     - Delete the `seen.set(valleyPanorama.credit.url, …)` line in `photoCredits()`.
     - Remove `<BackdropCredit/>` from `ExploreApp.tsx` (2 places), `TourHud.tsx` and `StudioApp.tsx`.

### 3b. Real 360° photography for the six tour rooms

Every scene sits in the Sky Villa show residence. Scenes are defined in [`src/data/tours.ts`](src/data/tours.ts).

Shoot each room from the scene's `eye` position. Plan space is in metres from the north-west corner of the plan, with +x east and +y south. `EYE` is 1.6 m standing height.

| Scene ID | Room | Plan level | Eye (x, y, height) |
|---|---|---|---|
| `living-pavilion` | Living Pavilion | `sky-villa-lower` (Main Level) | 4.4, 7.4, 1.6 m |
| `dining-atelier` | Dining & Culinary Atelier | `sky-villa-lower` | 11.4, 6.8, 1.6 m |
| `ridge-deck` | Ridge Deck | `sky-villa-lower` | 8.5, 1.8, 1.6 m |
| `master-sanctuary` | Master Sanctuary Suite | `sky-villa-upper` (Mezzanine Loft) | 11.2, 7.2, 1.6 m |
| `spa-bath` | Spa Bathroom | `sky-villa-upper` | 15.0, 9.6, 1.6 m |
| `meditation-alcove` | Meditation Alcove | `sky-villa-upper` | 2.2, 12.4, 1.15 m (seated) |

1. **Capture or render** a 2:1 equirectangular image: 4096 × 2048 (standard) or 6144 × 3072 (high-DPI). Use WebP at quality 80, ideally 1–3 MB, with the horizon level.
2. **Save** it as `public/assets/tours/<scene-id>.webp`.
3. **Add** `equirectangularUrl: "/assets/tours/<scene-id>.webp"` to that scene in `tours.ts`. While the photo loads, the volumetric room is shown.
4. **Calibrate `panoramaNorthYaw`.** The photo sphere is rotated by `270° − panoramaNorthYaw`, so set it to the bearing the photo's centre column faces (0 = north, 90 = east, clockwise).
   - Start with the bearing you shot toward and open `/explore?scene=<scene-id>`.
   - Adjust until the door portals and info pins sit on the real doors and objects. They are placed from the plan, not from the photo.
5. **Replace** the matching `tour-*` thumbnail (§1) with a still from the same capture.

The Decor Studio (`/studio`) keeps its volumetric rooms. Real photos do not affect it.

### 3c. Photoreal renders (Render View on `/explore`)

Offline renders (V-Ray, Corona, D5, Unreal and so on) go in `public/assets/renders/` and are registered in [`src/lib/renders.ts`](src/lib/renders.ts). Every slot ships as `src: undefined`. An empty slot changes nothing: its view runs on the Live 3D model as before.

**How a render switches on:**

1. Save the file in `public/assets/renders/` under the name in the table below.
2. In `src/lib/renders.ts`, set that slot's `src`, for example `dawnMist: { ...exterior("dawn, in valley mist"), src: "/assets/renders/exterior-dawn-mist.webp" }`. If the file is not exactly the documented size, also set `width` and `height` to its real pixel size.
3. Reload `/explore`. Views with a render now open on it by default. A hairline **Render / Live 3D** toggle appears beside the view tabs. The 360° tour is always Live 3D.

If a file fails to load, that view quietly falls back to Live 3D, so there is never a broken image.

**File specifications.** All files are WebP at quality 82–88, sRGB, with no baked-in text or logos.

| Slot (`renders.ts`) | File name | Aspect, pixels | Camera | Content |
|---|---|---|---|---|
| `exterior.dawnMist` | `exterior-dawn-mist.webp` | 16:9, 2560 × 1440 | Exterior camera | Sun low in the east (azimuth 95°, 6° up), valley mist, soft 2700 K light |
| `exterior.highSun` | `exterior-high-sun.webp` | 16:9, 2560 × 1440 | Exterior camera | Midday sun from the south (180°, 62° up), clear 4000 K light, crisp shadows, no interior glow |
| `exterior.goldenHour` | `exterior-golden-hour.webp` | 16:9, 2560 × 1440 | Exterior camera | Low western sun (282°, 7° up), warm 2400 K grazing light |
| `exterior.twilight` | `exterior-twilight.webp` | 16:9, 2560 × 1440 | Exterior camera | Blue hour after sunset (sun 8° below the horizon), warm-white interiors lit, pool and downlights on |
| `cutaway.lower` | `cutaway-sky-villa-lower.webp` | 4:3, 2400 × 1800 | Cutaway camera, main level | Sky Villa main level, with the mezzanine and roof lifted away |
| `cutaway.upper` | `cutaway-sky-villa-upper.webp` | 4:3, 2400 × 1800 | Cutaway camera, mezzanine | Mezzanine loft with the roof lifted away; the double-height Living Pavilion stays open below |
| `studioRooms.<room>.base` | `studio-<room>.webp` | 16:9, 2560 × 1440 | Studio "hero" view of the room | Show-residence finishes (optional, see below) |
| `studioRooms.<room>.moods.<time>` | `studio-<room>-<morning\|afternoon\|sunset\|night>.webp` | 16:9, 2560 × 1440 | Same camera as `base` | One file per Studio time of day (optional) |

`<room>` is one of `living-pavilion`, `master-suite`, `dining-kitchen` or `wellness-deck`.

**Exterior camera** (`EXTERIOR_RENDER_CAMERA`). All four moods must use exactly the same camera, so the crossfade between them only changes the light:

- 16:9 frame, vertical field of view 38°, horizontal 62.9°. That equals a 29.4 mm lens on a 36 mm-wide film back with horizontal fit.
- Aimed at the building centre: x 0, y 11 m, z −3 m. The model is centred on the floor-plate centre at B2 slab level; +x is east, +z is south, so the valley lies to −z.
- Positioned 92 m from that target, on bearing 330° (north-north-west, the valley side), 8° above the horizon. That puts the camera at about x −45.5, y 23.8, z −81.9 m.
- This is the Live 3D opening shot (`exteriorHomeShot` in `src/data/tours.ts`), so a frame grab of `/explore` is a usable composition reference.

**Cutaway camera** (`CUTAWAY_RENDER_CAMERA`):

- 4:3 frame, vertical field of view 28°, horizontal 36.8°. That equals a 54.1 mm lens on a 36 mm-wide film back with horizontal fit.
- Aimed at the centre of the cut floor: plan x 8.5 m, y 7 m, at that floor's level (main level 0 m, mezzanine 3.4 m).
- Positioned 46 m away, on bearing 160° (south-south-east), 50° above the horizon.
- Leave about 10% of the frame clear of the model on every side, on a soft slate-to-alabaster backdrop. Suggested colours: top #8E9BAA, horizon #EEEAE2, floor #E4DFD5, with a soft contact shadow. The page feathers the outer 7% into a matching gradient.

**Floor outlines and room markers.** The defaults in `renders.ts` were computed by projecting the Live 3D model through those two cameras:

- `exteriorFloorRegions`: one outline per level, B2 to F5.
- `cutawayRoomHotspots`: Living Pavilion, Dining & Culinary Atelier and Ridge Deck on the main level; Master Sanctuary, Spa Bathroom and Meditation Alcove on the mezzanine.

All points are `[x, y]` normalized to the image (0–1 from the top-left corner). A render shot from the documented camera lines up as is. To calibrate a render framed differently:

1. Run `npm run dev` and open `/explore?calibrate` (or `/explore?cutaway=sky-villa-lower&calibrate`). This works in development only.
2. Every outline is drawn, and the pointer's normalized coordinates show in the bottom-right corner.
3. Trace each slab's visible edge (or each room's centre) and paste the points into `renders.ts`.

**Behaviour once supplied:**

- **Exterior:** hovering or focusing a floor lights it in translucent bronze and shows a glass card, for example "Floor 05 · Sky Villas — Click to explore". Choosing a residence floor opens its floor plate and pushes the frame in on that floor. B1 and B2 open their hotspot card, as in the level rail. The four moods crossfade with the Light switcher. If a mood has no render, the nearest supplied mood is shown, with a small "Render shown at …" note.
- **Cutaway:** each room with a 360° scene gets a marker. Its card links to the Decor Studio where the plan maps the room. Choosing a marker pushes into the room and opens `/explore?scene=<room>`.
- **Both:** gentle pointer parallax and a very slow ambient zoom, both off under reduced motion. Keyboard: Tab walks the floors or rooms, Enter opens one, Escape lets go.
- **`studioRooms`** is registered for later use. The live `/studio` customizer does not show these renders yet: a still image cannot follow live finish changes. `studioRoomRender()` in `renders.ts` is the lookup for when they are wired in.

---

## 4. Placeholder data checklist

Every value below is demo data until the client supplies the real one. To list every placeholder flag, run `grep -rn "placeholder: true" src`.

### `src/data/project.ts`

| Key | Current placeholder | Needed from client |
|---|---|---|
| `editionMark` | `"1001"`, hidden (`display: false`). Not in the brand deck | Confirm what it means (plot, altitude, residence code) or delete it |
| `rera` | `status: "pending"`, `number: null`, label "RERA: Pending Official Registration" (footer, `/residences` notes) | Uttarakhand RERA registration number: set `status`, `number` and `label` |
| `elevation` | `≈ 1,020 m a.s.l.`, the Narendra Nagar **town average**, with the qualifier "plot survey pending" | The plot's surveyed elevation and a new qualifier. It also feeds the `/location` section drawing |
| `configuration` | `2B + 5F`, 7 levels including basements | Architect's confirmation |
| `siteFigures`, `siteFiguresNote` | Basements 2, Floors 5, Aspect "Panoramic", Open landscape ≈ 70 % | Figures from the approved site plan |
| `concierge` | `concierge@sukoon-residences.example` (reserved domain, never routes), `+91 00000 00000`, hours 10:00 – 19:00 IST, experience centre "address to be confirmed" | Real contact details. Then remove the "Placeholder" flags in `src/app/inquire/page.tsx` (`ConciergeDesk`) and the footer note, and turn the number and email into `tel:` / `mailto:` links. They are plain text until confirmed |
| `disclaimer` | Demo-data disclaimer (footer) | Legally approved disclaimer |
| `lines`, `locationLine`, `viewPromise` | Brand lines verbatim from the deck; locality copy | Client sign-off |

### `src/data/residences.ts`

| Key | Current placeholder | Needed from client |
|---|---|---|
| `building` | Indicative 2B+5F hillside section: level `elevationM`, `floorToFloorM`, plate 34.4 × 26.0 m. It drives the 3D massing too | Architect's sections and plate size |
| `skyVillaLower`, `skyVillaUpper`, `MEZZANINE_HEIGHT_M` | **Assumption:** each F5 Sky Villa is a Main Level plus a mezzanine loft 3.4 m up, inside a ≈ 6.8 m roof volume | Confirm the penthouse section. Keep the plan ids, which appear in shared URLs |
| `typologies` | Four typologies. Room rectangles in `plans` (carpet and deck areas are computed from them), `ceilingHeightM`, `highlights`, and `basePriceInr` of ₹1.48 Cr / ₹2.12 Cr / ₹2.86 Cr / ₹6.45 Cr | RERA-approved plans (room dimensions) and the price sheet |
| `LOADING_FACTOR` | `1.35` (super built-up = carpet × 1.35) | Client's loading factor |
| `residentialPlate`, `skyVillaPlate` | Per slot: `facing`, `view` and `viewPremium` (0–6 %) | Orientations from the site plan; premium policy |
| `FLOOR_PREMIUM_PER_LEVEL` | `0.015` (1.5 % per floor) | Price sheet |
| `STATUS_SEED` | Demo statuses per floor: F5 `PA`, F4 `APAR`, F3 `AASA`, F2 `RAAP`, F1 `SARA` (A available, R reserved, P private release, S sold) | Live inventory. Replace `units` (built by `buildInventory()`) with the client's feed. Keep unit ids such as `302` and `ph-502` stable: they appear in shared links, saved comparisons and Studio design codes |
| `inventoryNote` | Demo-inventory notice | Reword or remove once inventory is live |

### `src/data/customizer.ts` (Decor Studio pricing)

| Key | Current placeholder | Needed from client |
|---|---|---|
| `flooringOptions`, `wallOptions`, `ceilingOptions`, `seatingOptions`, `tableOptions`, `rugOptions` | Each option has a `costInr` delta over the Sukoon Standard. Its `basis` is per sq.ft. of floor, wall or ceiling, or flat | Vendor schedule rates |
| `accentOptions` | Flat `costInr`, e.g. ₹1,40,000 accent chair | Vendor quotes |
| `standardLayers` | The Sukoon Standard specification, included in the base price | Confirmed base specification |
| `studioRooms` | `floorAreaSqft`, `wallAreaSqft`, `ceilingAreaSqft` per room | Confirm against final plans |
| `pricingNote` | "Indicative Upgrade Estimate…" | Final wording |

**Never change an option's `code`.** Codes are baked into shared design links. Add new codes instead of reusing old ones.

### `src/data/wellness.ts`

| Key | Current placeholder | Needed from client |
|---|---|---|
| `wellnessPillars[].spec` | Hydrotherapy "34 °C · 18 m · cold plunge 12 °C"; Yoga deck "220 sq.m. · east facing"; Library "NC-20 target"; Forest dining "40 covers"; Ayurveda "4 treatment rooms"; Orchard "1.2 km loop · 140 trees" | Amenity schedule: sizes, temperatures, capacities, tree count |
| `wellnessPillars[].summary`, `.level` | Programme copy, e.g. "resident practitioners" and produce "from the orchard and nearby farms"; B1 or grounds | Confirmed operator, practitioners and locations |
| `dailyRhythm` | Sample day from 06:00 Breathwork to 21:00 Silent Rest | Club or practitioner schedule |
| `principles` | Water and acoustic principles; water targets flagged "indicative pending design" | Sustainability consultant's targets |
| `wellnessNote` | Indicative-amenity notice | Reword or remove once confirmed |

The B1 club description also lives in `building.levels` (`B1.summary`) in `residences.ts`.

### `src/data/location.ts`

| Key | Current placeholder | Needed from client |
|---|---|---|
| `siteNode.map`, `siteNode.note` | Schematic marker at (520, 150) on a 1000 × 700 map. Plot coordinates are not published | Plot coordinates, then move the marker on the schematic |
| `locationNodes[].distanceKm`, `.driveMinutes` | Indicative road estimates for 9 destinations | Measured road distances and typical drive times |
| `locationNodes[].map`, `gangaPath`, `ridgeLines` | Schematic map geometry (not to scale) | Adjust only if the site marker moves. Hover callouts reposition themselves to stay clear of labels |
| `locationNote` | "Schematic · Indicative estimates…" | Keep a qualifier even with real data |

The `/location` section drawing (`src/components/location/ValleySection.tsx`) is schematic. Its only figure is `project.elevation`.

### `src/data/tours.ts`

| Key | Current placeholder | Needed from client |
|---|---|---|
| Scene `description`, `pins[].specs` (e.g. "Flamed basalt, 3.2 m"), exterior hotspot copy | Show-residence design intent | Interior designer's specification |

---

## 5. Inquiry form: going live

[`src/lib/inquiry.ts`](src/lib/inquiry.ts) is the only place delivery plugs in. In demo mode, `deliver()` makes no request, stores nothing and logs nothing. It returns `delivered: false`, and the confirmation screen says plainly that nothing was sent.

**What the payload carries:**

- `intent`
- `contact`: name, email, phone (normalised to `+91 XXXXX XXXXX`) and preference
- `visit`: date and IST window, or `null`
- `notes`
- `attachments`: the unit id, and the Studio design code with its `SK-XXXXXXX` reference
- `source` and `createdAt`
- The `SKN-YYMMDD-XXXX` booking reference, added by `submitInquiry()`

**Steps:**

1. **Add server-side delivery:** a Server Action or a Route Handler, e.g. `src/app/api/inquiry/route.ts`.
   - Re-validate the payload there (reuse `validateInquiry` and `normalisePhone`).
   - Send it through Resend (concierge and visitor emails), the client's CRM API, or a signed webhook.
   - Keep keys in **server-only** environment variables. They must not use the `NEXT_PUBLIC_` prefix.
2. **Replace the body of `deliver()`** so it calls that endpoint. Return `delivered: true` only when delivery is confirmed.
3. **Set `INQUIRY_MODE = "live"`.**
4. **Rewrite the demo copy:**
   - `src/components/inquire/InquiryDesk.tsx`: the "Recording (demo)…" button, the "Your inquiry is recorded, in demo mode." heading, and the "Nothing has been sent." notice.
   - `src/app/inquire/page.tsx`: the navy "Demo mode" panel.
5. **Before collecting real data:**
   - Add spam protection (a honeypot and rate limiting).
   - Publish a privacy notice and link it from the consent checkbox.
   - Confirm data-protection obligations (India's DPDP Act, 2023) with the client's counsel.

---

## 6. SEO and launch checklist

Work through this list in order. Do **not** make routes indexable while they still show placeholder data, imagery or a pending RERA label.

- [ ] **Set `NEXT_PUBLIC_SITE_URL`** in the hosting environment, e.g. `https://www.example-domain.in`. It feeds `metadataBase`, the absolute Open Graph URLs, `robots.txt` and `sitemap.xml`. It currently falls back to `http://localhost:3000` (`siteUrl()` in `src/data/project.ts`).
- [ ] **Protect preview deployments.** `/` is already indexable. Until launch, put any public deployment behind password or deployment protection so search engines can't index the placeholder home page.
- [ ] **Replace `og-default.jpg`** with the final 1200 × 630 JPEG render and remove its `credit`.
- [ ] **Replace all imagery, logos, favicon and data** (§1–§4). Show the RERA number (`project.rera`): property advertising in India must carry it. Confirm the exact wording with counsel.
- [ ] **Make routes indexable** by deleting the `robots: { index: false, follow: true }` line from each page's `metadata`. The root layout sets no `robots`, so pages are indexable by default.

  | Route | File | Flip when |
  |---|---|---|
  | `/residences` | `src/app/residences/page.tsx` | Approved plans, price sheet and RERA number are in |
  | `/wellness` | `src/app/wellness/page.tsx` | Amenity schedule and real imagery are in |
  | `/location` | `src/app/location/page.tsx` | Plot coordinates and measured distances are in |
  | `/explore` | `src/app/explore/page.tsx` | 3D model is confirmed against the architect's drawings |
  | `/studio` | `src/app/studio/page.tsx` | Vendor pricing is confirmed |
  | `/inquire` | `src/app/inquire/page.tsx` | `INQUIRY_MODE` is `"live"` (§5). Many sites keep form pages `noindex`; this is the client's call |

- [ ] **Add each flipped route to `src/app/sitemap.ts`.** Keep `lastModified` out: under Cache Components it would make the sitemap render per request. For example:

  ```ts
  const indexable = ["/", "/residences", "/wellness", "/location", "/explore", "/studio"] as const;
  return indexable.map((path) => ({
    url: new URL(path, siteUrl()).toString(),
    changeFrequency: "weekly" as const,
    priority: path === "/" ? 1 : 0.8,
  }));
  ```

- [ ] **Reword or remove the demo notes:**
  - `project.disclaimer`
  - `inventoryNote`
  - `wellnessNote`
  - `locationNote`
  - `pricingNote`
  - the "representative" captions (§1)
- [ ] **Run the final QA pass:**
  - Verification commands (§7).
  - A browser pass on a phone, a tablet and a desktop.
  - A keyboard-only run through every route.
  - A Lighthouse check on `/`, `/residences` and `/explore`.

---

## 7. Verify after changes

Run these one at a time from the repository root:

```bash
npm run typecheck                        # next typegen + tsc --noEmit
node node_modules/eslint/bin/eslint.js . # lint (single process; on Windows: node node_modules\eslint\bin\eslint.js .)
node node_modules/next/dist/bin/next build
npm run start                            # then open the changed routes
```

The build must list every route as static (○). A route turning dynamic usually means a runtime value (`new Date()`, `Math.random()`, request headers) has crept into a server component.
