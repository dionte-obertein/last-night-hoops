# Visual upgrade: status + Dionte's notes (Nov 30, 2026)

Branch `visual-upgrade` holds the new 3D engine (engine/players.js rigged players, court.js scoring montages /
live celebrate+walkoff scenes / jumbotron / crowd / haze, main.js 3D card variants, sfx crowd sounds) and the
pronunciation list (pipeline/pronunciations.json + pronounce.py, wired into voice.py). Test: stories/test-upgrade.
NOT live yet: daily runs still use main. Turn on only after Dionte approves the fixed version.

## Dionte's feedback on test v2 (fix these before turning on)
- Uniforms look like bathing suits. Make real basketball uniforms: looser tank jersey with proper arm holes and
  neckline, longer baggy shorts to the knee, nothing skin-tight.
- Skin tone should match the real player (light, medium, dark). Not a likeness, just the right tone
  (e.g. Luka is white, not dark). Put a skin tone field per player in the spec, checked from photos/bios.
- Use the name fans use: "Wemby", "LeBron", "Luka", "Giannis", "Steph", "KD", "SGA", "Ant". Full name once at most,
  only for less-known players.
- Movement still a bit robotic; smoother, more natural motion where possible.
- He loved: the Hawks celebrating at center court, "7 straight" walk-off, Barnes "41 again" line, quieter make sound
  (big-moment-only roar). Keep inventing fresh scenes like these every video, not the same template daily.
- REALITY CHECK every video: watch preview frames for anything physically wrong (floating, feet off the floor,
  ball missing the rim, people inside objects). Fix before rendering.
