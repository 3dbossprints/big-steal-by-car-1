# Asset credits

All third-party assets in `public/assets/` are released under **CC0 1.0 Universal**
(public domain dedication, https://creativecommons.org/publicdomain/zero/1.0/).
They may be used, changed and redistributed in commercial projects. Attribution is not
required; this file records the sources anyway. Licence copies are kept in
`public/assets/licenses/`.

Total size of `public/assets/`: about 24 MB (well under the 60 MB target).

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

## Human characters — KayKit "Adventurers Character Pack" 1.0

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
