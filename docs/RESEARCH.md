# Pass 11 research notes — what makes a big open-world game feel big

Internal design notes for Great Vehicle Heist (GVH). This file is not part of the game site and is not
shown to players. It records what was studied, where it came from, and the concrete targets chosen for
GVH. All findings are from public pages, guides, hands-on previews and technical analyses listed at the
end. Numbers marked *(est.)* are our own estimates. No assets, code, audio, names or logos were copied.

Date: 25 December 2026.

---

## 1. Method

1. **Bayday (bayday.io, Era54)** — a browser-only open-world game set in a Tel Aviv-inspired city.
   We could not run the canvas from this build machine (it needs a GPU/browser WebGL2 session), so we
   studied its official site HTML/CSS, the official wiki (getting started, settings, screenshots,
   wanted levels, banking, phone), the Era54 media kit, and four third-party hands-on articles. We
   also opened eight official in-game screenshots and read them: coast promenade, Dizengoff crossing,
   Carmel Market, Jaffa corner, Azrieli towers, map, phone home, radio subtitles.
2. **The benchmark: Rockstar's open-world crime games** — the newest one shown in its 2025–2026
   trailers, retail footage and technical reviews, plus its 2013 predecessor (with the Enhanced
   update) and the western game from 2018. Sources: Digital Foundry technical analyses, SIGGRAPH
   talks, the GTA V graphics study, the `gta5-under-the-hood` data documentation, and mainstream
   reviews/guides.
3. From both we extracted **only what a WebGL/TypeScript browser game can copy cheaply**, ranked by
   how much it changes how the game looks and feels per unit of work.

---

## 2. Bayday teardown (browser game that feels like a real game)

### First minute
- The page has a styled **loading-first-paint** screen with artwork, a "**Streaming the City**"
  status label, a spinner, and a loader that boots a launcher script. If WebGL2 is missing it shows a
  plain instruction to turn on hardware acceleration ([bayday.io](https://bayday.io/), [Era54 media kit](https://era54.com/publishers/bayday)).
- The current game **opens directly in the city** on the beach promenade — no long menu. A "**Click to
  play**" prompt grabs focus. A white sedan sits on the kerb, a pink GPS line is already on the
  minimap, and the car shows the contextual prompt "**F Enter vehicle**" ([Getting started](https://wiki.bayday.io/guides/getting-started/), [Browser Game Hub](https://browsergamehub.net/games/bayday-io)).
- Pressing F plays a **door animation**; the camera **swings behind the trunk** before W does much.
  Driving down the coast, the minimap reads "430 m". Pressing M opens the full map with a left sidebar
  naming the destination and an E marker ([Browser Game Hub](https://browsergamehub.net/games/bayday-io)).
- Story: the first job is a bank heist (**FED Up**, $25,000) that teaches cover, vault interaction,
  getaway driving and then guided flight controls. The city opens at your own pace; a phone app
  ("Jobs") also starts missions ([FED Up walkthrough](https://wiki.bayday.io/missions/fed-up/)).

### HUD and interface
- **Minimap bottom-left**; it can be Tilted (3D), Flat (2D) or Off. It shows the pink GPS route,
  shops, mission icons and remaining distance. During a police pursuit it **flashes red and blue**;
  during a search it shows a **dashed search area and sight cones** ([City map guide](https://wiki.bayday.io/guides/city-map/), [Wanted levels](https://wiki.bayday.io/mechanics/wanted-levels/)).
- **Cash top-right in green** whenever it changes, counting up or down, with a white +$ or red −$
  under it for about 4 seconds; it slides below the stars when wanted ([Banking](https://wiki.bayday.io/mechanics/banking)).
- **Wanted: six star slots** with small red "pursuit clue" icons under them (weapon, face, clothes,
  accomplice, camera, vehicle) ([Wanted levels](https://wiki.bayday.io/mechanics/wanted-levels/)).
- Health is communicated **sensorially** first: red hit flash, screen-edge colour at low health,
  desaturation and heartbeat; armour absorbs part of each hit ([Player health](https://wiki.bayday.io/mechanics/player-health/)).
- Contextual prompts are **device-aware** ("F Enter vehicle", "E" to start a mission, "Sit down",
  "Drive tram"). The pause menu holds **How to Play**, **Settings**, **Online**, **Missions** and the
  map. Settings expose **Colour Grading**, light effects (night glows, pools of light, headlight
  beams), Shadows (Off / Simple / Full / Realistic sun shadows) ([Settings](https://wiki.bayday.io/guides/settings/)).
- **Phone** (P): jobs, maps, contacts, bank, taxi ($9 + $18/km), mechanic delivery, used cars, homes,
  stocks, and more ([Phone](https://wiki.bayday.io/guides/phone/)).

### Driving, world and look
- Cars: W/S throttle/brake, A/D steer, Space handbrake, H horn, R radio/radio wheel, F exit (fast exit
  becomes a bail-out). Bikes get a hop/lean. Mission advice for a fast car: "light — brake before the
  corners rather than in them" ([Driving](https://wiki.bayday.io/mechanics/driving/)).
- World look from the official in-game screenshots: bright, sun-led daylight; saturated azure sky
  with big soft cumulus clouds; **strong real-time sun shadows** (palm and tree shadows across
  pavement and road); pale concrete pavements with **blue-and-white painted kerbs**; dark asphalt
  with double-yellow lines, white dashes and crisp zebra crossings; leafy street trees at regular
  spacing; **shopfronts with named fascias** ("Cafe Landlord") and warm, detailed window displays;
  apartment blocks with balconies and varied window grids; distant glass towers; many detailed cars
  (modern hatchbacks, saloons, taxis, SUVs) in a mix of colours; pedestrians walking the promenade
  and waiting at crossings; street lamps, traffic lights, blue direction signs. Screenshots:
  [coast](https://wiki.bayday.io/_astro/tel-aviv-coast.Cy50f_hx.webp),
  [Dizengoff](https://wiki.bayday.io/_astro/dizengoff-square.CEgwg8TR.webp),
  [Carmel Market](https://wiki.bayday.io/_astro/carmel-market-district.BA2cYJar.webp),
  [Jaffa](https://wiki.bayday.io/_astro/jaffa-clock-district.p-Rj06dA.webp) ([Screenshots](https://wiki.bayday.io/community/screenshots/)).
- Day/night is real: a city clock, bank deposits at 00:00, tram resumes at 05:30, "night-time glows,
  pools of light and headlight beams" ([Settings](https://wiki.bayday.io/guides/settings/)).

### Systems
- Wanted ladder: 1★ patrol may react, 2★ more units and longer search, 3★ more units + helicopter,
  4★ tactical teams, 5★ military police, 6★ maximum; red stars above 6. Clue icons cut search time
  to 85% each ([Wanted levels](https://wiki.bayday.io/mechanics/wanted-levels/)).
- Economy: cash vs bank (deposits survive death fees), gun shops, dealerships, used-car listings,
  **properties that pay daily takings at midnight**, taxi, valet/mechanic delivery
  ([Banking](https://wiki.bayday.io/mechanics/banking/), [Properties](https://wiki.bayday.io/mechanics/properties/)).
- Repeatable jobs: taxi fares, paramedic rounds ($150/$300/$550), races; story payouts
  $12k–$50k; 5 taxi fares in a row pay a $500 bonus ([Earning money](https://wiki.bayday.io/guides/earning-money/)).

### How it stays light in a browser
- **Seven quality presets** (Performance → Ultra): resolution scale 67%–100%, draw distance 30%–100%,
  texture quality Eighth → Full, 1×–16× filtering, anti-aliasing off by default, shadows
  Off/Simple/Full/Realistic, "Baked map shade", separate car detail and people detail distances,
  light effects reduced/off, particle budget, people density, traffic density, vehicle model limit,
  "Far City" simplified distant districts, **map loading budget**, "Far People Distance" (crowd
  switches to a shared GPU animation path), memory profiles, and a 20-second built-in performance
  test that suggests a preset ([Settings](https://wiki.bayday.io/guides/settings/)).
- Renderer choice WebGL2 or WebGPU; switching reloads and resumes the mission from the last
  checkpoint ([Settings](https://wiki.bayday.io/guides/settings/)).
- Engine is unconfirmed (CrazyGames lists "externally hosted iframe"; one low-quality portal claims
  Unity WebGL — treat as unverified) ([CrazyGames](https://www.crazygames.com/game/bayday-io)).

---

## 3. Benchmark teardown (what makes the big games read as "big game")

### Lighting and exposure
- Lighting is a **single coherent system**: sun + sky light + fog + clouds are coupled, not layered
  effects. The 2013 game stored and placed every light by hand (about four years of tuning) with
  precomputed global illumination ([BuzzFeed feature](https://www.buzzfeednews.com/article/josephbernstein/way-beyond-anything-weve-done-before-building-the-world-of-g), [GTA V graphics study](http://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study/)).
- Sun shadows: cascaded shadow maps with soft filtering; the 2014 remaster added **volumetric light
  shafts**; the 2018 western game added **contact-hardening shadows** (sharp at the caster, diffuse
  far away) and overcast weather that softens the whole scene ([Digital Foundry RDR2](https://www.digitalfoundry.net/articles/digitalfoundry-2018-red-dead-redemption-2-tech-analysis), [Eurogamer remaster analysis](https://www.eurogamer.net/digitalfoundry-2014-grand-theft-auto-5-the-remaster-deconstructed)).
- The newest game (Nov 2026) uses ray-traced GI/reflections, physically based sky and **procedural
  volumetric clouds**; local storms cast dark shadows, small lights illuminate fog, city light
  pollution uplights the cloud base ([Digital Foundry review](https://www.digitalfoundry.net/reviews/grand-theft-auto-6-a-landmark-achievement-that-redefines-a-console-generation), [DF trailer 2 breakdown](https://www.digitalfoundry.net/articles/digitalfoundry-2025-gta-6-trailer-2-tech-breakdown-incredible-realism-impressive-rt-astonishing-detail)).
- **Time of day is event-driven**: street lamps warm up and flicker on at dusk, windows switch on at
  dusk and off late at night, the world darkens before dawn. Day length: 48 real minutes (2013 and
  2018 games), about 144 real minutes in the newest one (measured, not official) ([Final Weapon interview](https://finalweapon.net/2026/11/25/gta-6-interview-rockstar-games-world-design-music-combat/), [Polygon](https://www.polygon.com/gta-6-change-time-how-to-how-long-day)).
- Camera-style finish: filmic tone curve, adaptive exposure, bloom, lens flare, depth of field, local
  fog, aerial perspective, and a deliberate vignette ([GTA V graphics study](http://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study/), [Creative Bloq](https://www.creativebloq.com/news/gta-6-is-so-cinematic-i-had-to-ask-a-vfx-expert-how-rockstar-does-it)).

### Colour grade and palette
- The 2013 game is **warm, bright, sun-bleached and hazy**; night is carried by sodium/neon light and
  light pollution — there is no global teal/orange wash ([IGN](https://www.ign.com/articles/grand-theft-auto-v-the-legacy-review), [Eurogamer](https://www.eurogamer.net/digitalfoundry-2014-grand-theft-auto-5-the-remaster-deconstructed)).
- The 2018 western game is **restrained**: middle values, warm/cool alternation, and distance shifts
  **less saturated and bluer** ([Polygon](https://www.polygon.com/red-dead-redemption/2018/10/26/18024982/red-dead-redemption-2-art-inspiration-landscape-paintings)).
- The newest game scripts colour by place and hour: saturated turquoise, pink, orange and gold,
  sun-bleached daytime, wet neon nights, backlit sunset silhouettes, humid haze ([Creative Bloq](https://www.creativebloq.com/news/the-new-gta-vi-trailer-looks-too-good-to-be-real-but-graphics-arent-its-biggest-achievement)).
- Takeaway for London: **cool grey-blue base, warm low sun, green parks, red buses and phone boxes
  as accents, haze that turns bluer with distance.**

### Atmosphere
- Haze/aerial perspective is shared by sky, fog and terrain so distance reads as depth. The 2018 game
  uses one aerial-perspective function for terrain, fog and clouds, with morning mist that burns off
  ([SIGGRAPH 2019](https://advances.realtimerendering.com/s2019/index.htm), [RDR2 atmosphere notes](https://github.com/pmndrs/clouds/blob/main/docs/research/rdr2-atmosphere.md)).
- Wet streets, puddles with real reflections, headlight streaks on wet tarmac, road spray and drying
  after rain ([DF screenshots](https://www.digitalfoundry.net/news/2026/06/rockstar-just-released-63-new-gta-6-screenshots-heres-what-we-spotted)).
- Distance: the 2014 remaster added reflective puddles, rain droplets, airborne particles, smoke and
  wind on awnings ([Eurogamer](https://www.eurogamer.net/digitalfoundry-2014-grand-theft-auto-5-the-remaster-deconstructed)).

### Materials
- Surface age sells realism more than polygon count: roughness variation, grime, scuffed glass,
  worn tarmac, wet sheen, readable signs and tiny prop text ([IGN details](https://www.ign.com/articles/99-incredible-little-details-in-grand-theft-auto-6), [Wccftech](https://wccftech.com/grand-theft-auto-vi-amd-fsr-4-xbox-series-s-ray-tracing/)).
- Facades and signage: dedicated brand/sign teams; closing notices, posters, pawn signs, named venues
  in every district ([GamesRadar](https://www.gamesradar.com/edge/gtavi-cover/)).

### Street life, traffic and pedestrians
- Population is scheduled: area schedules per two-hour slot with median **85 moving cars** (range 20–100
  in busy areas), up to 40 parked, 10–60 scenario pedestrians ([population docs](https://github.com/Goodvibes74/gta5-under-the-hood/blob/main/docs/entities/spawning/population.md)). At 5 stars civilian traffic almost disappears and police flood the streets ([gta-zone](https://gta-zone.com/news/gta-5-how-to-lose-cops)).
- Drivers use distinct personalities (law-abiding, rushed) and handling styles (`AVERAGE`, `CRAP`,
  `SPORTS_CAR`, `TRUCK`) ([driving doc](https://github.com/Goodvibes74/gta5-under-the-hood/blob/main/docs/ai/driving.md)).
- NPCs notice events: 73 event types (gunfire, crashes, aimed-at) mapped to 219 response tasks
  (cower, flee, hands up, investigate, fight); perception about **60 m sight in a 180° arc and 60 m
  hearing** ([combat & perception](https://github.com/Goodvibes74/gta5-under-the-hood/blob/main/docs/ai/combat-and-perception.md)).
- Carrying a long gun changes how crowds behave; some bystanders cheer or join in; traffic jams form
  ([GameBeat](https://gamesbeat.com/rockstars-rob-nelson-explains-how-gta-vi-became-a-living-world), [IGN](https://www.ign.com/articles/how-rockstar-made-every-npc-feel-alive-in-gta-6)).

### Vehicle handling and camera
- Handling is data-driven: mass, brake force, steering lock (median 38°), peak and sliding grip,
  separate acceleration/braking/handbrake traction curves, suspension compression/rebound
  ([handling doc](https://github.com/Goodvibes74/gta5-under-the-hood/blob/main/docs/physics/vehicle-handling.md)).
  Braking is traction-limited: more brake force cannot beat available grip.
- Reviews of the newest game: "heft without exaggerated wallow", cars slide properly, full throttle
  can spin you out, road conditions and tyre damage matter ([IGN review](https://www.ign.com/articles/grand-theft-auto-vi-review), [Independent](http://www.independent.co.uk/extras/indybest/gadgets-tech/video-games-consoles/gta-6-driving-physics-cars-b3092021.html)).
- Camera: 73 follow-vehicle cameras, separate vertical/horizontal follow speeds and follow delay
  sliders, three chase distances, mild default motion blur; surveys find camera **lag and look-ahead**
  are what make speed feel heavy ([cameras doc](https://github.com/Goodvibes74/gta5-under-the-hood/blob/main/docs/rendering/cameras.md), [GTA6 Performance](https://gta6performance.com/settings/best-driving-settings)).

### Weapons
- Damage is batch hitscan rays (8 pellets for a shotgun), spread + bloom, recoil error that recovers
  over time, and a short **camera shake per shot** ([weapons doc](https://github.com/Goodvibes74/gta5-under-the-hood/blob/main/docs/gameplay/weapons/weapons.md), [FiveM weapons meta](https://fivem-weapons.com/guides/fivem-weapons-meta-explained)).
- Hit feedback is colour-coded: white hit, yellow incap, red kill; the newest game uses bloom/spread
  and rewards controlled bursts ([GTAForums HUD](https://gtaforums.com/topic/564730-gta-v-hud), [Mobalytics](https://mobalytics.gg/gamebase/reviews/grand-theft-auto-6-review)).
- Sound design layers per gun: transient crack, body, mechanical action, tail (standard practice, not
  a published Rockstar spec) ([violetrecording](https://violetrecording.com/how-to-design-weapon-sounds)).

### Wanted system
- The 2013 data: crime points 50 / 180 / 550 / 1200 / 3800; hidden timers to lose a star
  **30 / 37.5 / 45 / 56.25 / 82.5 s**; response 4, 6, 8 cars + helicopter + roadblocks at 3★; 6 police
  + 6 tactical units at 4–5★; units spawn 250–300 m away, preferably ahead of a fleeing player and
  out of view; detection inside 25 m (45 m on screen); gunfire heard at 50 m
  ([police doc](https://github.com/Goodvibes74/gta5-under-the-hood/blob/main/docs/ai/police-and-services.md), [GTAForums](https://gtaforums.com/topic/993227-wanted-levels)).
- Radar flashes red/blue in pursuit; cones appear when contact is lost; no fixed search circle, each
  officer has an FOV cone ([Grand Theft Wiki](https://www.grandtheftwiki.com/Wanted_Level_in_GTA_V)).
- The newest game adds **police knowledge icons** (face, clothes, vehicle, weapon, accomplice, CCTV)
  and star states (reported → responding → pursuit → lost sight → searching) plus blue→red search
  circles ([GamesRadar](https://www.gamesradar.com/games/grand-theft-auto/gta-6-wanted-levels-heat), [IGN](https://www.ign.com/articles/gta-6-new-gameplay-details)).

### Missions, economy, HUD, audio
- Mission payouts grow from hundreds to millions; properties pay weekly and pay back over 22–570
  weeks; the newest game removes property income and makes **pocket cash** (cap $20,000) lost on
  death/bust while bank money is safe; loop = steal → escape → fence → cash → deposit
  ([MegaGames](https://megagames.com/news/grand-theft-auto-v-how-to-money), [GTABase](https://www.gtabase.com/articles/grand-theft-auto-6/how-to-make-money-in-gta-6-full-money-making-guide)).
- HUD: rectangular radar bottom-left (rotates with facing; slanted in vehicles), health/armour bars
  under the radar, stars top-right, ammo = big clip number + muted reserve; transient info (vehicle
  name, area name, cash change) appears only on change to avoid clutter ([Grand Theft Wiki Radar](https://grandtheftwiki.com/Radar), [Gamepressure](https://www.gamepressure.com/gtav/user-interface/z35707)).
- The western game's HUD designer: meters "fade away during quieter moments"; minimal radar
  ([redlamp](https://redlamp.org/work/rdr2)). The newest game uses four corners: top-left health /
  stamina / focus, top-right weapon/ammo/cash/stars, bottom-left minimap with pink route,
  bottom-centre objective with the keyword in pink ([gtavivicecityhub HUD](https://gtavivicecityhub.com/hud.html)).
- Audio: radio stations with their own identity and subtitles while a song plays; separate
  effects/radio/vehicle volume sliders; radio ducking on phone calls is standard in the genre
  (Bayday exposes separate sliders and radio subtitles; see [Settings](https://wiki.bayday.io/guides/settings/)).

---

## 4. What GVH can copy, ranked by look-and-feel impact

| # | Target | Measurable check in GVH | Effort |
|---|--------|--------------------------|--------|
| T1 | **Urban ground + continuous terraces**: no pale-green flats; houses line both sides of residential and tertiary streets; 4–6 facade materials mixed per 90 m chunk; shopfront rows in town centres | screenshot review; % of street frontage with wall within 15 m; material meshes per chunk ≥ 3 | high |
| T2 | **Film camera grade + coupled atmosphere**: ACES exposure ≈1.02–1.08, contrast 1.10+, +6–10% saturation, vignette; sun intensity 2.0–2.3 with warm colour, cool blue hemisphere fill, horizon-matched fog (density 0.0006–0.0009 day, 0.0012 night); sky gradient top `#1a6fd8` → horizon haze | compare day/sunset/night shots; no blown whites on pale stone | medium |
| T3 | **Golden hour + lit night**: distinct dawn/golden/dusk/night keys; windows light up at dusk (emissive facade mask), shop windows glow, lamp pools and headlight beams read against a darker ambient | night screenshot: lit windows + lamp pools visible; sky still readable | medium |
| T4 | **Street set dressing**: bus stops, A-boards, phone boxes, post boxes, bins, bollards, benches, lamps, planters, posters/graffiti, union flags; ~1 prop per 12–18 m of kerb in busy streets | prop count per view (target 25–45 high, 15–25 low); nothing floating | medium |
| T5 | **Shopfront and facade richness**: 6+ original shop fascia variants with readable names, warm display windows, awnings; upper floors with varied window grids and depths | shop names readable in daylight screenshot; no identical fascia repeats along one street | medium |
| T6 | **Road surface readability**: less yellow-line noise at junctions, cleaner worn tarmac, kerbs, crossings at big junctions, subtle wet sheen | junction screenshot review | medium |
| T7 | **Vehicle weight and camera**: per-class handling (mass/grip/top speed/brake/steer), throttle/brake dive and squat, speed-sensitive steering, corner body roll, engine tone per class, tyre squeal, camera follows with lag + speed-based FOV/distance pull and slight roll | drive test at low/high; compare cab vs sports car lap feel | medium |
| T8 | **Traffic and crowd mix**: black cabs, red double-deckers, vans, courier vans, sports cars, parked rows; more pedestrians on pavements, varied outfits, groups, crossing behaviour | active cars ≥ 45 low / 90 high; ped mix visible | medium |
| T9 | **Weapon feel and per-gun sound**: distinct report per gun (pistol crack, SMG rattle, rifle boom, shotgun blast), muzzle flash, tracer, shells, recoil + bloom, hit tick, kill confirm | fire each gun; sounds differ; recoil visible | low–medium |
| T10 | **Clear wanted ladder**: 1 patrol → 2 pursuit (box-in, spike strip) → 3 armed response (roadblocks, armed officers) → 4 air support (helicopter) → 5 lockdown; HUD shows step name, stars and cooling meter; no cooling while seen | raise wanted step by step; confirm units and HUD label | low |
| T11 | **Economy and phone loop**: jobs → cash → cars, upgrades, properties with rent; home respawn; cab fast travel; everything saved | buy upgrade, fast travel, reload page, state survives | medium |
| T12 | **Map that shows drivable London**: coverage stats (road km, streets, % of inner London within 60 m of a road) and a road-cell overlay on the full map | open map; numbers match street graph | low–medium |

---

## 5. Pass 11 build list (top items only)

1. Look: T1, T2, T3, T4, T5, T6.
2. Feel: T7, T8, T9.
3. Systems: T10, T11, T12.

Not attempted this pass (no browser-friendly path without paid services or assets): ray tracing,
volumetric clouds, strand hair, online multiplayer, interiors, working car radios with licensed
music (radio stays original synth stations).

---

## 6. Sources

Bayday / Era54
- https://bayday.io/ (loading-first-paint, "Streaming the City", WebGL2 fallback text)
- https://era54.com/publishers/bayday (media kit, loading screen assets)
- https://wiki.bayday.io/guides/getting-started/
- https://wiki.bayday.io/about
- https://wiki.bayday.io/guides/settings/
- https://wiki.bayday.io/community/screenshots/
- https://wiki.bayday.io/mechanics/wanted-levels/
- https://wiki.bayday.io/mechanics/banking
- https://wiki.bayday.io/mechanics/driving/
- https://wiki.bayday.io/guides/phone/
- https://wiki.bayday.io/missions/fed-up/
- https://wiki.bayday.io/guides/earning-money/
- https://browsergamehub.net/games/bayday-io
- https://www.crazygames.com/game/bayday-io
- https://www.play-games.com/game/41180/baydayio.html
- https://run3dgame.io/baydayio

Benchmark games
- https://www.digitalfoundry.net/reviews/grand-theft-auto-6-a-landmark-achievement-that-redefines-a-console-generation
- https://www.digitalfoundry.net/articles/digitalfoundry-2025-gta-6-trailer-2-tech-breakdown-incredible-realism-impressive-rt-astonishing-detail
- https://www.digitalfoundry.net/articles/digitalfoundry-2018-red-dead-redemption-2-tech-analysis
- https://www.digitalfoundry.net/news/2026/06/rockstar-just-released-63-new-gta-6-screenshots-heres-what-we-spotted
- http://www.adriancourreges.com/blog/2015/11/02/gta-v-graphics-study/
- https://www.eurogamer.net/digitalfoundry-2014-grand-theft-auto-5-the-remaster-deconstructed
- https://advances.realtimerendering.com/s2019/index.htm
- https://github.com/pmndrs/clouds/blob/main/docs/research/rdr2-atmosphere.md
- https://github.com/Goodvibes74/gta5-under-the-hood (vehicle-handling, cameras, population, combat-and-perception, police-and-services, weapons docs)
- https://www.buzzfeednews.com/article/josephbernstein/way-beyond-anything-weve-done-before-building-the-world-of-g
- https://www.polygon.com/red-dead-redemption/2018/10/26/18024982/red-dead-redemption-2-art-inspiration-landscape-paintings
- https://www.polygon.com/gta-6-change-time-how-to-how-long-day
- https://www.creativebloq.com/news/the-new-gta-vi-trailer-looks-too-good-to-be-real-but-graphics-arent-its-biggest-achievement
- https://www.creativebloq.com/news/gta-6-is-so-cinematic-i-had-to-ask-a-vfx-expert-how-rockstar-does-it
- https://www.ign.com/articles/grand-theft-auto-vi-review
- https://www.ign.com/articles/99-incredible-little-details-in-grand-theft-auto-6
- https://www.gamesradar.com/edge/gtavi-cover/
- https://finalweapon.net/2026/11/25/gta-6-interview-rockstar-games-world-design-music-combat/
- https://www.gamesradar.com/games/grand-theft-auto/gta-6-wanted-levels-heat
- https://grandtheftwiki.com/Radar
- https://gtavivicecityhub.com/hud.html
- https://www.gamespot.com/articles/red-dead-2-core-guide-how-the-health-stamina-and-d/1100-6462802/
- https://redlamp.org/work/rdr2
- https://www.gtabase.com/articles/grand-theft-auto-6/how-to-make-money-in-gta-6-full-money-making-guide
- https://gamestats.appbrain.com/games/bayday-io
