# Sukoon Res(i)dences

Marketing site for **Sukoon Res(i)dences · Wellness Living**, a hillside residence in Narendra Nagar, on the ridge above Rishikesh (Tehri Garhwal, Uttarakhand).

The building is **2B + 5F**:

| Level | Holds |
|---|---|
| B2 | Parking and services |
| B1 | Arrival lobby and the Wellness & Spa Club, with a cantilevered hydrotherapy terrace |
| F1–F4 | Four residences each |
| F5 | Two Sky Villa penthouses with mezzanine lofts |

That makes 18 homes.

> **Preview build.** All imagery, areas, prices, availability, distances, amenity specs and contact details are placeholders pending client inputs and RERA registration. The inquiry form runs in demo mode and sends nothing, and six of the seven routes are `noindex`. See [`ASSET_REPLACEMENT_GUIDE.md`](ASSET_REPLACEMENT_GUIDE.md) before launch.

## Stack

| Area | Tools |
|---|---|
| Framework | Next.js 16.5 (App Router, Turbopack, Cache Components, typed routes), React 19.3, TypeScript 5 |
| Styling | Tailwind CSS 4.3 (`@theme inline` tokens in `src/app/globals.css`) |
| 3D | three.js 0.188, @react-three/fiber 9, drei 10; local CC0 PBR textures and HDRIs (Poly Haven, `public/assets/3d/`), with procedural Web Worker textures as fallback; optional photoreal Render View from `src/lib/renders.ts` |
| Motion | framer-motion 15, Lenis smooth scroll |
| State | zustand 5 (persisted preferences, saved designs, comparison list) |
| Other | jsPDF 4 (Studio dossier, loaded on demand), lucide-react icons |

Requires Node.js ≥ 20.9.

## Routes

| Route | What it is | Shareable state | Indexed |
|---|---|---|---|
| `/` | Landing page: hero, ticker, interactive 24-hour view, manifesto, exploded-massing 360° portal, pause, residences gallery, Decor Studio before/after with sample boards, wellness, corridor map, closing | — | yes |
| `/residences` | Typologies, filters, drafting bay (key plan and dimensioned unit plans), residence ledger, compare up to 3 | `?type=` `?level=` `?status=` `?unit=` | no |
| `/explore` | 3D exterior, floor plates, Sky Villa cutaway, six-room 360° tour | `?level=` `?unit=` `?cutaway=` `?scene=` | no |
| `/studio` | Live 3D decor customiser, indicative upgrade estimate, PDF dossier | `?room=` `?d=` (design code) | no |
| `/wellness` | B1 club section, six pillars, daily rhythm, principles | — | no |
| `/location` | Schematic corridor map with indicative drive times; the setting | — | no |
| `/inquire` | Private-viewing form, demo adapter | `?intent=` `?unit=` `?design=` / `?d=` | no |

Also served: `/robots.txt`, `/sitemap.xml` (lists `/` only until launch) and a custom 404.

Unit ids (`302`, `ph-502`) and Studio design codes appear in shared links and saved state. Keep them stable.

## Scripts

```bash
npm install
npm run dev         # http://localhost:3000
npm run typecheck   # next typegen && tsc --noEmit
npm run build       # production build; every route should be static (○)
npm run start       # serve the production build
```

**Lint** by running ESLint directly with Node. It is a single process that's easy to time-box (on Windows, antivirus scanning has occasionally stalled wrapped runs):

```bash
node node_modules/eslint/bin/eslint.js .
# Windows: node node_modules\eslint\bin\eslint.js .
```

## Environment

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | In production | Canonical origin for `metadataBase`, Open Graph URLs, `robots.txt` and `sitemap.xml`. Falls back to `http://localhost:3000` |

Inquiry delivery (Resend, CRM or webhook) will add server-only secrets when it goes live; see the guide, §5. No `.env` file is committed.

## Project layout

```
src/
  app/          routes, root layout, metadata, robots, sitemap, 404, icons
  components/   by area: home, residences, explore, studio, wellness, location, inquire, shell, motion, three, ui
  data/         project, residences, customizer, wellness, location, tours (all placeholder datasets)
  lib/          assets (image slots), routes, inquiry adapter, design codes, formatting, hooks
  store/        persisted zustand store
  workers/      texture-synthesis worker
public/assets/  photos, logo placeholders, valley panorama
```

## Brand rules in code

- **Palette:**
  - Deck navy `#071224` for drafting bays and dark grounds.
  - Warm alabaster `#F4F1EA` and travertine `#E8E2D6` for light grounds.
  - Pine `#2F3E35` for wellness.
  - Bronze `#A88B5D` for indicators, hairlines and focus rings.
- **Gold:** the `#EDB752` crest appears only in the site footer and on the Studio dossier cover.
- **Shapes and type:** 0px corners and 1px hairlines.
  - Cormorant Garamond for headlines.
  - Montserrat for the SUKOON / RES(I)DENCES and RECLA(I)M lockups.
  - Inter for the interface.
  - JetBrains Mono for specs and prices.
- **Copy:** headings use the deck spelling RECLA(I)M. The empty `( )` brackets are a motion device only.
- **Indicative figures:** distances, the ≈ 1,020 m elevation (the town average, not the plot) and all inventory are labelled approximate or indicative on the page.

## Documentation

- [`ASSET_REPLACEMENT_GUIDE.md`](ASSET_REPLACEMENT_GUIDE.md): every placeholder (27 image slots, logos, favicon, panorama, 360° rooms, datasets, inquiry delivery) and the SEO / launch checklist.
- [`ASSET_CREDITS.md`](ASSET_CREDITS.md): licences and sources for the placeholder photography.
- [`AGENTS.md`](AGENTS.md): notes for coding agents on this Next.js version. Read `node_modules/next/dist/docs/` before changing framework code.
