# SCP GAMES · HAMMER DOWN: SITE-64 BREACH

Site-64 has breached. You fly the UH-60M **"HAMMER 2"** for MTF Nu-7 and recontain all six anomalies loose in the valley, in any order:

| | How it's contained |
|---|---|
| **SCP-096** | Never see its face (eyes or camera). Ridges, tree crowns and teammates hide it. Land behind it, walk in with beta SCRAMBLE goggles, hood it, fly it to base. If it sees you: climb above 150 ft and bait it into the open cell at the base. |
| **SCP-173** | It moves when nobody looks. Keep it in sight while two officers carry the crate over it; blink (Space) early, never when they're close. |
| **SCP-939** | Blind, hunts by sound, calls out in stolen voices. Crouch (C), set the lure in the cage, get clear, drop the door when it's inside. |
| **SCP-106** | Rises up behind you; don't let it touch you. Start the generator, arm the lure, seal the chamber once it walks in. Rounds drive it under for a while. |
| **SCP-682** | Caught from the air: get it chasing you at 100–450 ft, lead it into the acid tank. Too low and it tears your tail off; ignore it and it walks into the base. |
| **SCP-2006** | (new in v2.1) At the old drive-in. It wants to scare you and borrows the other escapees' shapes. Each time it shows up, look at it and hold F to act scared (three times; never shoot it, never ignore it). Then run the monster film in the projection booth and scream (F) when the monster jumps: it copies the harmless rubber-suit monster and walks into the trailer. Hold F at the door. |

Each site has a marked landing pad with orange smoke, and the flight HUD puts a diamond on your next target. Land on the base pad to refuel and replace losses. Progress is saved after each containment (RESUME on the title screen). Difficulty (Easy / Normal / Hard) and sound (master / music / effects / which score) are on the title screen and in the pause menu. The title screen keeps your best breach time per difficulty (reset for v2.1's six-anomaly breach).

**Solo missions:** click any SCP card on the title screen to take on just that one. The others stay in their cells, you start in the air about 1.4 km out with height hold on, and each anomaly keeps its own best time. Solo runs don't touch the full-breach checkpoint. Link straight to one with `?autostart&solo=173` (or 096, 939, 106, 682, 2006).

## Play
**Online:** https://bnaunidh.github.io/96game/

**Offline:** double-click **`play.command`** (or run `python3 serve.py` in this folder and open http://localhost:8871). It has to be served, not opened as a file.

**Graphics:** pick High / Medium / Low on the title screen (or add `?q=low` to the URL). Resolution also adjusts itself to hold the frame rate.

## Controls
| Keys | |
|---|---|
| W S A D | cyclic (nose down/up, bank) |
| Q E | pedals (yaw) |
| Shift / Ctrl (or R / F) | collective up / down |
| H | hover hold (auto-level and stop drifting) |
| V | height hold: keeps your radar altitude, looks ahead over ridges; Shift/Ctrl move the held height, take it to 0 to land |
| **On foot** | WASD walk, Shift run, C crouch, mouse look (click first), 1/2/3 your slots (2 is always the M4, R reload), hold F to use, Space blink (173), E at the door to get back in, G eyes down |
| Arrows, Z X, wheel | slew / zoom the nose camera |
| C | cue the camera to your nearest target |
| T | camera full screen |
| G (hold) | look away. Crew eyes down, camera off |
| 1 / 2 | chase / nose view (drag the mouse to look around) |
| Tab | big map (red wedge = where its face points) |
| Esc | pause |

## Tips
- It turns every minute or so, and sometimes toward the sound of your rotor. Listen to the radio, watch the red wedge, and hold **G** if it swings your way.
- Land 150–400 m out. Closer than that, even your naked eye can resolve its face.
- Keep the camera wide (above about 8°) unless it's facing away.

## Files
`index.html` (title screen, HUD shell), `src/main.js` (flight, SCP-096, HUD, audio), `src/breach.js` (SCP-173, 939, 106, 682, 2006 and their sites), `assets/` (models, textures, sounds), `vendor/` (three.js). Credits and licences: **CREDITS.md**.

Testing hooks: `index.html?autostart&mute` starts muted (`&resume=1` from the checkpoint); `window.__game.step(seconds)` advances the sim headless; `__game.BR` is the breach (ops, entities); `__game.startFootOp('173')` drops you on foot. Full scripted regression: load `_src/tools/regress.js` in the page and `await __regress.run('173' | '939' | '106' | '682' | '2006' | '096' | 'bait')`.
