# Asset credits

All third-party assets in `public/assets/` are released under **CC0 1.0 Universal**
(public domain dedication, https://creativecommons.org/publicdomain/zero/1.0/).
They may be used, changed and redistributed in commercial projects. Attribution is not
required; this file records the sources anyway. Licence copies are kept in
`public/assets/licenses/`.

Total size of `public/assets/`: about 23 MB (well under the 60 MB target).

## Vehicle models — Kenney "Car Kit" 3.1

- Author / site: Kenney (www.kenney.nl)
- Source page: https://kenney.nl/assets/car-kit
- Download used: https://opengameart.org/sites/default/files/kenney_car-kit_3.1.zip
  (the Kenney page's own download link is protected by a donation prompt)
- Licence: CC0 1.0 — `public/assets/licenses/kenney-car-kit-LICENSE.txt`
- Format: binary glTF 2.0 (`.glb`), model forward = +Z, up = +Y, no animation clips.
  Meshes: `body`, `wheel-front-left/right`, `wheel-back-left/right` (plus `spoiler` or `grill` on some).

| File in `public/assets/` | Pack file | Size |
| --- | --- | --- |
| `models/cars/sedan.glb` | `sedan.glb` | 172,216 B |
| `models/cars/sports.glb` | `sedan-sports.glb` | 177,676 B |
| `models/cars/suv.glb` | `suv-luxury.glb` | 175,908 B |
| `models/cars/van.glb` | `van.glb` | 175,664 B |
| `models/cars/police.glb` | `police.glb` | 195,336 B |
| `models/cars/exotic.glb` | `race-future.glb` | 173,164 B |
| `models/cars/taxi.glb` | `taxi.glb` | 175,608 B |
| `models/cars/Textures/colormap.png` | `Models/GLB format/Textures/colormap.png` | 12,371 B |

`models/cars/Textures/colormap.png` is the shared colour palette texture referenced by the GLB files (external URI `Textures/colormap.png`), copied from the same CC0 Kenney Car Kit zip.

## Human characters (pass 1, removed in pass 2) — KayKit "Adventurers Character Pack" 1.0

> These fantasy characters are no longer shipped: the four `models/humans/*.glb` files were deleted in pass 2
> and replaced by the modern Quaternius people below. The licence record stays for provenance.

- Author: Kay Lousberg (www.kaylousberg.com), KayKit
- Source: https://github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0
- Download used: `https://codeload.github.com/KayKit-Game-Assets/KayKit-Character-Pack-Adventures-1.0/zip/refs/heads/main`
- Licence: CC0 1.0 — `public/assets/licenses/kaykit-adventurers-LICENSE.txt`
- Format: binary glTF 2.0 (`.glb`), rigged, 76 animation clips per file. Clips include
  `Idle`, `Walking_A`, `Running_A`, `Running_B`, `1H_Ranged_Aiming`, `1H_Ranged_Shoot`,
  `1H_Ranged_Reload`, `Unarmed_Melee_Attack_Punch_A`, `Jump_Start`, `Hit_A`, `Death_A`.
- Forward axis: +Z (three.js convention). Root node `root`. Bind-pose bounds include
  equipment, so scale to about 1.8 m tall in game.

| File in `public/assets/` | Pack file | Size |
| --- | --- | --- |
| `models/humans/human_knight.glb` | `Knight.glb` | 3,659,532 B |
| `models/humans/human_rogue.glb` | `Rogue.glb` | 3,616,284 B |
| `models/humans/human_mage.glb` | `Mage.glb` | 3,589,240 B |
| `models/humans/human_barbarian.glb` | `Barbarian.glb` | 3,613,268 B |

## PBR textures — Poly Haven

- Site: https://polyhaven.com — licence: CC0 1.0 (https://polyhaven.com/license)
- Downloaded through the public API https://api.polyhaven.com/files/<id> at 1K JPG.
- Each material has a 1024×1024 `high/` set (diffuse, OpenGL normal, roughness) and a
  512×512 `low/` set made by downscaling the same images. All files sit under
  `public/assets/textures/<material>/<high|low>/{diff,nor,rough}.jpg`.

| Material folder | Poly Haven asset | Source URL | High total | Low total |
| --- | --- | --- | --- | --- |
| `textures/asphalt/` | Asphalt 02 (`asphalt_02`) | https://polyhaven.com/a/asphalt_02 | 2,515,861 B | 152,832 B |
| `textures/pavement/` | Concrete Pavement (`concrete_pavement`) | https://polyhaven.com/a/concrete_pavement | 2,586,341 B | 77,922 B |
| `textures/brick/` | Red Brick 03 (`red_brick_03`) | https://polyhaven.com/a/red_brick_03 | 1,936,553 B | 113,366 B |
| `textures/concrete/` | Concrete Floor 02 (`concrete_floor_02`) | https://polyhaven.com/a/concrete_floor_02 | 1,287,404 B | 108,103 B |

Direct file URLs follow the pattern
`https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<id>/<id>_{diff,nor_gl,rough}_1k.jpg`.

## Glass

No tiled glass texture was taken from Poly Haven or ambientCG (neither had a CC0 glass
material in the queried catalogues). Glass is drawn with a plain PBR glass material in
code; no third-party file is used for it.

## Machine-readable map

`public/assets/manifest.json` lists every model and texture path, mesh and animation
names, bounding boxes, forward axes, scale hints and licence fields.

## Urban characters (pass 2)

Modern urban pedestrians and player rigs replace the fantasy KayKit characters as visible in-game people.

- Author / site: Quaternius (https://quaternius.com)
- Source pages: https://quaternius.com/packs/animatedmen.html (Animated Men Pack) and https://quaternius.com/packs/animatedwomen.html (Animated Women Pack)
- Download mirror used: https://huggingface.co/datasets/codepawl/quaternius-glb (engine GLB files: `Smooth_Male_*`, `Smooth_Female_*` for high, `Male_*`, `Female_*` for low)
- Licence: CC0 1.0 — `public/assets/licenses/quaternius-animated-people-CC0.txt`
- Files: `public/assets/models/people/*.glb` (high, about 8k triangles each) and `public/assets/models/people/low/*.glb` (low, about 2k triangles each). Total 13.2 MB (8.7 MB high + 4.5 MB low).
- Modification: root `HumanArmature` has a Y translation baked in so bind-pose feet sit at y = 0. Forward = +Z, up = +Y. Flat-colour materials (no textures), meant to be tinted per character: `Skin`, `Eyes`, `Hair`, `HairBase`, `Hair2`, `Eyebrows`, `Shirt`, `Shirt2`, `Jacket`, `LightJacket`, `Dress`, `Details`, `TieTexture`, `Pants`, `Socks`, `Shoes`.
- Clips (12 per file): `Man_Idle`/`Female_Idle`, `Man_Walk`/`Female_Walk`, `Man_Run`/`Female_Run`, `Man_Jump`/`Female_Jump`, `Man_Punch`/`Female_Punch`, `Man_Death`/`Female_Death`, plus Roll, RunningJump, Sitting, Standing, SwordSlash and Clapping. There are no dedicated aim or hit-reaction clips; the game re-skins each model per look (skin, hair, top, pants, shoes) and uses a procedural bone overlay for aiming, fighting and flinching (idle/walk/run clips keep playing underneath), plus `*_Death` for knockdowns.
- Game use: 8 models on high quality (`models/people/*.glb`) and 4 on low (`models/people/low/*.glb`), used for the player, 14 pedestrian/cop/thug looks with per-variant heights (about 1.65–1.88 m) and colours, and 8 player outfit variants cycled with `V`.
- Scale: grounded model height is about 4.65–4.84 units; scale about 0.385 for a 1.8 m person (exact per-file `scaleFor178m` is in `public/assets/manifest.json`).
- Tint parts: skin = `Skin`; hair = `Hair`, `HairBase`, `Hair2`, `Eyebrows`; top = `Shirt`, `Shirt2`, `Jacket`, `LightJacket`, `Dress`, `Details`, `TieTexture`; pants = `Pants`; shoes = `Shoes`, `Socks`.

| File in `public/assets/` | Pack file | Animation clips |
| --- | --- | --- |
| `models/people/male_casual.glb` (high, 1,105,764 B) / `low/male_casual.glb` (549,632 B) | Smooth_Male_Casual | Man_Clapping, Man_Death, Man_Idle, Man_Jump, Man_Punch, Man_Roll, Man_Run, Man_RunningJump, Man_Sitting, Man_Standing, Man_SwordSlash, Man_Walk |
| `models/people/male_shirt.glb` (high, 1,111,156 B) / `low/male_shirt.glb` (553,020 B) | Smooth_Male_Shirt | Man_Clapping, Man_Death, Man_Idle, Man_Jump, Man_Punch, Man_Roll, Man_Run, Man_RunningJump, Man_Sitting, Man_Standing, Man_SwordSlash, Man_Walk |
| `models/people/male_suit.glb` (high, 1,189,992 B) / `low/male_suit.glb` (574,780 B) | Smooth_Male_Suit | Man_Clapping, Man_Death, Man_Idle, Man_Jump, Man_Punch, Man_Roll, Man_Run, Man_RunningJump, Man_Sitting, Man_Standing, Man_SwordSlash, Man_Walk |
| `models/people/male_longsleeve.glb` (high, 1,149,220 B) / `low/male_longsleeve.glb` (559,644 B) | Smooth_Male_LongSleeve | Man_Clapping, Man_Death, Man_Idle, Man_Jump, Man_Punch, Man_Roll, Man_Run, Man_RunningJump, Man_Sitting, Man_Standing, Man_SwordSlash, Man_Walk |
| `models/people/female_casual.glb` (high, 1,050,308 B) / `low/female_casual.glb` (634,020 B) | Smooth_Female_Casual | Female_Clapping, Female_Death, Female_Idle, Female_Jump, Female_Punch, Female_Roll, Female_Run, Female_RunningJump, Female_Sitting, Female_Standing, Female_SwordSlash, Female_Walk |
| `models/people/female_alternative.glb` (high, 1,033,524 B) / `low/female_alternative.glb` (563,456 B) | Smooth_Female_Alternative | Female_Clapping, Female_Death, Female_Idle, Female_Jump, Female_Punch, Female_Roll, Female_Run, Female_RunningJump, Female_Sitting, Female_Standing, Female_SwordSlash, Female_Walk |
| `models/people/female_dress.glb` (high, 1,080,316 B) / `low/female_dress.glb` (539,312 B) | Smooth_Female_Dress | Female_Clapping, Female_Death, Female_Idle, Female_Jump, Female_Punch, Female_Roll, Female_Run, Female_RunningJump, Female_Sitting, Female_Standing, Female_SwordSlash, Female_Walk |
| `models/people/female_tanktop.glb` (high, 970,240 B) / `low/female_tanktop.glb` (559,972 B) | Smooth_Female_TankTop | Female_Clapping, Female_Death, Female_Idle, Female_Jump, Female_Punch, Female_Roll, Female_Run, Female_RunningJump, Female_Sitting, Female_Standing, Female_SwordSlash, Female_Walk |


## Pass 3 audio

All sound in pass 3 is generated at runtime with the browser Web Audio API in `src/game/audio.ts`.
No audio files, samples, music tracks or external services are used. Engine loop (two oscillators through a low-pass with gear bands), tyre squeal (triangle oscillator through a bandpass), road noise, city ambience hum, distant horns, siren, crash thud and metal clank, gunfire, impacts, pickups and the small synth radio loop are all synthesised from oscillators, filtered noise buffers and gain envelopes created in code. No third-party licence is needed for this audio.


## Pass 4 local AI NPC layer (models and speech)

The AI mode is optional and off by default. Nothing below is fetched while AI mode is off.

### Runtime library

| Component | Version | Licence | Source / host |
| --- | --- | --- | --- |
| transformers.js (`@huggingface/transformers`) | 3.7.6 | Apache-2.0 | https://github.com/huggingface/transformers.js, https://www.npmjs.com/package/@huggingface/transformers. Loaded at runtime only when AI mode is turned on, from the free public CDN https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6/dist/transformers.min.js. The ONNX runtime WASM files and ONNX Runtime Web come from the same package/CDN (MIT). |

### Models (free Hugging Face Hub, Apache-2.0)

| Use in game | Model | Licence | Source | Files downloaded once |
| --- | --- | --- | --- | --- |
| NPC replies (`text-generation`) | SmolLM2-360M-Instruct (`HuggingFaceTB/SmolLM2-360M-Instruct`), ONNX conversion `onnx-community/SmolLM2-360M-Instruct-ONNX` | Apache-2.0 | https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct and https://huggingface.co/onnx-community/SmolLM2-360M-Instruct-ONNX | WebGPU: `onnx/model_q4f16.onnx` (about 272 MB) + tokenizer/config. CPU: `onnx/model_q8`/quantised weights (about 363 MB) + tokenizer/config. |
| Matching what the player said (`feature-extraction`) | all-MiniLM-L6-v2, ONNX build `Xenova/all-MiniLM-L6-v2` | Apache-2.0 | https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2 and https://huggingface.co/Xenova/all-MiniLM-L6-v2 | `onnx/model_quantized.onnx` (q8, about 23 MB) + tokenizer/config. |

- No API keys, accounts, paid services or game-owned servers are used. Downloads come from the free public Hugging Face Hub (`huggingface.co`) and jsDelivr CDN, and only after the player presses **Download and turn on**. Files are cached in the browser with the Cache API by transformers.js.
- Model outputs are generated text and can be wrong or odd. The game sends game facts in the prompt, guards the character, and falls back to the hand-written scripted lines in `src/game/aiNpc.ts` when the model is off, loading, slow, rate limited, fails, or breaks character. Scripted lines and prompt text are original to this project.

### Browser speech APIs

- Spoken replies use the browser's built-in **Speech Synthesis API** (`window.speechSynthesis`, `SpeechSynthesisUtterance`). It uses voices installed on the device or provided by the browser; no audio files are added.
- Player voice input uses the browser's built-in **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`) where available. The game never receives or stores microphone audio itself; in some browsers (for example Chrome) that built-in API may send audio to the browser vendor's speech recognition service. Typed text is always available and does not use the microphone or network.

## Pass 5 improvements (no new third-party assets)

Pass 5 adds no new third-party models, textures, fonts, audio files or runtime libraries. All credits above remain unchanged. Pass 5 changes are original code and tuning: merged skinned character meshes (vertex-coloured `SkinnedMesh`), merged static road/junction/sidewalk meshes, shadow-only car bodies, distance culling/LOD for pedestrians, traffic, wheels, shadows and traffic-light bulbs, fixes to tyre smoke and damage smoke emission/visibility, and README/CREDITS updates. Measured performance and the real-model AI notes are in [README.md](README.md).

## Pass 7 — London map data (OpenStreetMap, ODbL 1.0)

- **Source:** OpenStreetMap, https://www.openstreetmap.org — data (c) OpenStreetMap contributors.
- **Licence:** Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/. Attribution: "© OpenStreetMap contributors". Any public use of the map data must keep this attribution; the game shows it on the London map screen.
- **How it was fetched:** Overpass API extracts written to `.tools/osm/*.json` by `.tools/fetch-osm.mjs` (roads by class: motorway M25, trunk, primary, secondary, tertiary, residential; River Thames waterway; stations; building footprints).
- **Derived file shipped in the build:** `public/assets/map/london.json` (about 2.2 MB), produced by `scripts/build-london.mjs`: projected to game coordinates (condensed, `K = 4200`), simplified, with road class widths, 35,355 road nodes / 30,087 road ways with names, 175 Thames ways, 150 stations and 4,200 building footprints. This derived database is likewise offered under ODbL 1.0.
- **Original work (no third-party assets):** all landmark models, street kit (phone boxes, post boxes, roundels, signs, lamps, traffic lights, bus stops, crossings), procedural double-decker bus, black cab paint, box lorry, river boats, landmark facade textures and plaques, the opening cinematic, the two extra radio programmes and the London UI copy are generated by code in this repository.
- **Replaced:** `public/assets/map/sunset-city.json` (pass 6 fictional map) is no longer used by the game.

## Pass 8 — realism, detail and 8 GB high-quality target (no new third-party assets)

- **No new third-party models, textures, fonts, audio files or libraries were added.** All pass 8 work is original code in this repository: canvas-drawn road, facade and shopfront textures (`src/game/londonTextures.ts`), restyled roads, shopfront bands, roof clutter, Underground station totems, Big Ben / Palace of Westminster rebuild, black-cab routing, bus destination blinds and adverts, extra character looks and dialogue lines, two extra synthesised radio programmes (Camden Rock 98.6, Thames Jazz 91.2) and quality budgets.
- **Map data rebuilt:** `scripts/build-london.mjs` now widens major roads, drops short stubs and dead-end service alleys, and writes `public/assets/map/london.json` (about 1.79 MB): 31,687 road nodes and 21,513 road ways (was 35,355 / 30,087), 175 Thames ways, 150 stations and 4,200 building footprints. The data is (c) OpenStreetMap contributors, ODbL 1.0 (see the pass 7 section above); the derived file stays under ODbL 1.0.

## Pass 9 — full inner London street network (OpenStreetMap, ODbL 1.0)

- **New fetch:** `.tools/fetch-streets.mjs` pulls 41 more Overpass tiles (fetch only, not shipped): 35 tiles for secondary, tertiary, residential, unclassified, living_street and service ways over the 582 km² inner London zone (51.41..51.59 N, 0.30 W..0.12 E), and 6 tiles for paths and pedestrian streets over central London (51.487..51.545 N, 0.20..0.03 W).
- **Derived file shipped in the build:** `public/assets/map/london.json` (9.92 MB), rebuilt by `scripts/build-london.mjs`: 150,358 OSM ways (148,428 drivable: motorway 762, trunk 12,188, primary 28,210, secondary 4,612, tertiary 7,421, residential 53,844, service 41,391; plus 1,930 pedestrian streets and paths), 191,373 road nodes, 25,686 street names, 175 Thames ways, 190 stations, 4,200 building footprints. Short ways, stubs and alleys are kept; geometry is simplified at 0.18 game units (about 5 m) and chained where class and width agree. Service driveways and car-park aisles are skipped; service lanes, mews and alleys stay.
- **Licence:** data (c) OpenStreetMap contributors, ODbL 1.0 (https://opendatacommons.org/licenses/odbl/1-0/), same as the pass 7 section. The derived `london.json` is offered under ODbL 1.0; attribution "© OpenStreetMap contributors" stays on the map screen.
- **Kenney taxi model** (`models/cars/taxi.glb`) is no longer drawn: the in-game black cab uses the procedural body. The file stays in the repository under its CC0 licence for provenance only.
- **High quality** draws the facade and shopfront canvases at double resolution (512 px and 1024×256) and keeps larger GPU budgets; no assets are downloaded for it.

## Pass 11 — research-led look, feel and systems pass (no new third-party assets)

- **No new third-party models, textures, fonts, audio files, libraries, paid services or keys were added.** All pass 11 work is original code in this repository, and every new visual is drawn procedurally on a canvas at runtime: the tiled sett/paving ground texture, facade night-lit window masks, eight original shop fascia textures with invented names, the bus-stop / A-board / planter / union-flag prop swatches (`src/game/londonTextures.ts`, `src/game/londonCity.ts`, `src/game/cityAssembly.ts`).
- **Vehicles:** the Rush Courier Van is a procedural body in `src/game/car.ts` (same origin as the procedural black cab and bus); the wide-body exotic car reuses the existing CC0 Kenney `models/cars/exotic.glb` (`race-future.glb`) already listed at the top of this file, with procedural paint and a wider rear wing.
- **Audio:** all weapon reports, engine tones, the hit tick, kill confirm and ducking are synthesised at runtime with WebAudio in `src/game/audio.ts`; no samples were added.
- **Research notes:** `docs/RESEARCH.md` cites public pages, guides, screenshots, reviews and technical analyses about other open-world games as references only. No assets, audio, code, logos or names from those games are shipped, and no such name appears in the game or the site. The research notes file is not part of the game build.
- **Map data unchanged in origin:** `public/assets/map/london.json` is the pass 9 OpenStreetMap-derived file, (c) OpenStreetMap contributors, ODbL 1.0; see the pass 9 section above.
- **Local AI text:** the optional AI wording list in `src/game/aiNpc.ts` is unchanged (it already lists the London traffic kinds); no new model is downloaded for pass 11.

## Pass 10 — Unity-style agent layer, crowd LOD, street furniture and style lock (no new third-party assets)

- **No new third-party models, textures, fonts, audio files or libraries were added.** All pass 10 work is original code in this repository: the data-oriented agent layer (`src/game/ecs.ts`), the navigation grid and A* (`src/game/nav.ts`), instanced billboard LOD (`src/game/agentLod.ts`), the three named leads and their lines (`src/game/leads.ts`), street-furniture assembly rules and the prop atlas (`src/game/cityAssembly.ts`, canvas-generated in `src/game/londonCity.ts`), the style-lock palette and roughness table (`src/game/styleLock.ts`), the ECS wiring (`src/game/gameExtras6.ts`) and the automated test loop (`scripts/autotest.mjs`).
- **Map data unchanged in origin:** `public/assets/map/london.json` is the pass 9 OpenStreetMap-derived file, (c) OpenStreetMap contributors, ODbL 1.0; see the pass 9 section above.
- **People:** the rigged pedestrians and their face, hair, glasses and outfit meshes are the pass 2 Quaternius models already listed above; the leads only pick fixed colours, styles and builds from the same code (`src/game/skins.ts`, `src/game/humanModels.ts`). The billboard silhouettes are drawn at runtime on a canvas (original).
- **AI wording:** the bounded-dialogue guard works with the existing optional local AI pipeline (pass 4/6 credits above); no new model is downloaded for pass 10.

## Pass 6 additions

### Local AI voice model (optional, loaded only when AI mode is on)

| Item | Source | Licence | Notes |
| --- | --- | --- | --- |
| Phonon 31M English (`onnx-community/phonon-31m-en-ONNX`) | Hugging Face Hub (`onnx-community/phonon-31m-en-ONNX`) | Apache-2.0 | 31M-parameter text-to-speech model, 24 kHz mono. ONNX weights `q4f16` (WebGPU) or `q4` (CPU), Mimi decoder, tokenizer/config files and the voice embeddings used: Zoey, Harper, Everly, Juniper, Easton, Miles, Trevor, Preston (`voices/*.bin`). |
| transformers.js 4.3.2 | jsDelivr (`@huggingface/transformers@4.3.2`) | Apache-2.0 | Loaded at runtime only when the local voice is used; separate from AI mode's 3.7.6 so the existing pipeline is unchanged. |

The voice files are downloaded into the browser Cache API bucket `transformers-cache`; nothing is re-hosted. AI mode's speech fallback still uses the browser's own Speech Synthesis voices.

### Original audio files (pass 6)

All generated by `scripts/gen-audio.mjs` in this repository (pure synthesis, no samples, no third-party audio):

- `public/audio/loading-music.wav` — 20 s seamless loop for the loading screen.
- `public/audio/radio-neon.wav`, `radio-sunset.wav`, `radio-static.wav` — short station idents for the three original stations (Neon FM 103.9, Sunset Radio 87.6, Static 98.1). The music itself is synthesised in the browser by `src/game/audio.ts`.
- `public/audio/ui-click.wav` — UI click.

### Original data and art (pass 6)

- `public/assets/map/sunset-city.json` — map districts and landmarks (original).
- Loading screen art (sky, sun, skyline, sea) — original CSS gradient art in `src/styles.css` / `src/App.tsx`.
- City map drawing (`src/ui/CityMap.tsx`), minimap restyle (`src/game/minimap.ts`), icons and route chevrons — original code and shapes.

### Reference analysis

Bayday (bayday.io) was inspected only for layout and feature patterns (loading screen structure, HUD layout, feature list, settings). No Bayday code, models, textures, audio, names, logo or map data were copied, downloaded into the build or re-hosted.
