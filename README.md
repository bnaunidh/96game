# HAMMER DOWN — an SCP-096 recovery game

You fly the UH-60M **"HAMMER 2"** for MTF Nu-7. SCP-096 broke out of a crashed transport and is sitting in a valley clearing. Fly the blindfolded team in, put them down **behind** it, keep watch while they hood it, then bring it home.

**The one rule:** nobody sees its face. That includes your eyes *and* the nose camera. Zooming the camera onto its face, or hovering in front of it, fills the FACE EXPOSURE bar. At 100% it screams, and then it comes for you.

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
| **On foot** | WASD walk, Shift run, mouse look (click first), 1 SCRAMBLE goggles, 2 M4 (R reload), 3 hood, hold F to hood it, G eyes down |
| Arrows, Z X, wheel | slew / zoom the nose camera |
| C | cue the camera to the IR strobe |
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
`index.html` (briefing, HUD shell), `src/main.js` (everything else), `assets/` (models, textures, sounds), `vendor/` (three.js). Credits and licences: **CREDITS.md**.

Testing hooks: `index.html?autostart&mute` starts muted; `window.__game.step(seconds)` advances the sim headless.
