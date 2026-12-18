# Credits

**SCP Games · Hammer Down: Site-64 Breach** is a fan game built on SCP Foundation content. A thankdapro project.

## SCP content
- **SCP-096** ("The Shy Guy") was created by **Dr Dan** for the SCP Wiki — https://scp-wiki.wikidot.com/scp-096 — licensed **CC BY-SA 3.0**. The in-game briefing is a short paraphrase. This game, as a derivative, is shared under CC BY-SA 3.0 as well.
- MTF Nu-7 ("Hammer Down") is SCP Wiki canon (CC BY-SA 3.0).
- **SCP-173** (Moto42), **SCP-939**, **SCP-106** and **SCP-682**: SCP Wiki, CC BY-SA 3.0, authors as credited on each page — https://scp-wiki.wikidot.com/scp-173 · /scp-939 · /scp-106 · /scp-682. Briefings are short paraphrases; Site-64 and its breach are invented for this game.
- **SCP-2006** ("Too Spooky"): SCP Wiki, CC BY-SA 3.0, authors as credited on its page — https://scp-wiki.wikidot.com/scp-2006. The drive-in, the film *The Thing from Kettle Lake* and the rubber-suit monster are original to this game; the film, its theremin score and the stings are drawn and synthesised in code (no outside assets).

## 3D models (Sketchfab, CC BY 4.0)
| Model | Author | Link |
|---|---|---|
| SCP-096 | ThatJamGuy | https://sketchfab.com/3d-models/86f6620d460945ef9992ea19126c675e |
| SCP Foundation Guard (the Nu-7 operators) | ThatJamGuy | https://sketchfab.com/3d-models/11134bf497ba46eba645274511ff14f7 |
| Hazmat (SCP Containment Breach) | SCPGames | https://sketchfab.com/3d-models/6361b4474c9b4e65b88b23cda4640a7c |
| SCP-173 | ThatJamGuy | https://sketchfab.com/3d-models/e4ef798fb0284b31bf90bad0d3bc7fc8 |
| SCP-106 | ThatJamGuy | https://sketchfab.com/3d-models/21296abb0a224acea2bce6cdd6005289 |
| SCP-939 | ThatJamGuy | https://sketchfab.com/3d-models/1b99ae814fad47ebb558076e8b5beb49 |
| Scp 682 | cg097 | https://sketchfab.com/3d-models/effff1cd246542919a0aad70eaad8bc5 |
| US Army UH-60M Black Hawk low poly | Yi Tsung Lee (@WTigerTw) | https://sketchfab.com/3d-models/854bf0feee5b42dc92ac5329976f7942 |

Changes: re-materialed the UH-60 (its spec-gloss material is no longer supported by three.js), lowered the guards' arms from the T-pose, scaled everything to real size. Trees, the wrecked transport, the forward base and the terrain are generated in code.

## Textures and sky (Poly Haven, CC0)
forest_floor, rock_face_03, burned_ground_01, aerial_grass_rock, aerial_rocks_02, snow_field_aerial, kloofendal_28d_misty_puresky (HDRI) — https://polyhaven.com

## Sounds
| File | Source | Licence |
|---|---|---|
| rotor.m4a | "2 helicopters, start and takeoff #2", Joseph Sardin, BigSoundBank #2733 | CC0 |
| cabin.m4a | "Solomon Airlines A320 Landing in Honiara", skilled_methodz, via Wikimedia Commons | CC BY 3.0 |
| wind.mp3 | "Strong wind blowing", Flixberry Entertainment, OpenGameArt | CC BY 3.0 |
| switch-1.m4a | "Switch #5", DavidGreck, BigSoundBank #0321 | CC0 |
| lever.m4a | "Mechanical Sounds" (lightclunk1), CG Goldn, OpenGameArt | CC0 |
| thunder-far.m4a | "Thunder #7", Joseph Sardin & Axeline T., BigSoundBank #3180 | CC0 |
| gear-motor.m4a | "Little electric winch", Joseph Sardin, BigSoundBank #0708 | CC0 |

Radio squelch, warning tones and the distress drone are synthesised in code.

## Code
three.js r169 (MIT) — `vendor/three.LICENSE`.

## SCP-096 sounds and music — SCP – Containment Breach (CC BY-SA 3.0)
`assets/sounds/scpcb/`: Triggered, Scream, 096 (sobbing), 096Angered, 096Chase — from SCP – Containment Breach
by Joonas Rikkonen ("Regalis") and contributors (sound: Regalis, Omniary, Class401, FireFox, gmodfan11, Kevin MacLeod,
phlip45, revo794, ENDSHN, Slagar, Tim Morrison, Vane Brain, Walach). https://github.com/Regalis11/scpcb
Licensed CC BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/). Converted from Ogg Vorbis to AAC; otherwise unchanged.
These five files stay under CC BY-SA 3.0.

Also from SCP – Containment Breach, same authors and licence, converted to AAC and otherwise unchanged (`assets/sounds/scpcb/`, they stay CC BY-SA 3.0):
173_NeckSnap1, 173_NeckSnap3, 173_Rattle1–3, 173_StoneDrag · 106_Breathing, 106_Corrosion1–2, 106_Decay0–1, 106_Laugh ·
939_0Alert1–2, 939_0Attack1/3, 939_0Lure1–5, 939_1Lure1–3, 939_2Lure1–2 · 682_Roar.

## Music — original
`assets/music/hammer-down.flac` ("Hammer Down", flying), `assets/music/on-point.flac` ("On Point", on foot) and `assets/music/chase.flac` ("Run", the chase) were composed for this game and
rendered from code (`renderMusic` in src/main.js), with no samples. Turret servo sounds are synthesised too.

## Real models (round 2)
- Trees: **fir_tree_01** by Poly Haven (CC0), baked to an impostor atlas (`assets/textures/trees/`) with `_src/tools/bake-tree.html`.
- Poly Haven (CC0), simplified with gltf-transform: rock_moss_set_01, rock_moss_set_02, fern_02, dead_tree_trunk, tree_stump_01,
  dry_branches_medium_01, old_tyre, rusted_wheel_rim_01, metal_jerrycan_green, old_military_crate, wooden_military_crate, ammo_box,
  portable_generator, flood_lights, concrete_road_barrier_02, medical_box, Barrel_01 — https://polyhaven.com
- Forward base buildings: "GAME READY MILITARY BASE ASSET PACK" by Oxygen3D (@oxygen3d), CC BY 4.0 —
  https://sketchfab.com/3d-models/47c0a32b43bf42abbb743458fbd95114
