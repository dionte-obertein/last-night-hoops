# Last Night Hoops

Automated pipeline for @lastnight.hoops: one fast, stat-driven recap of last night's NBA every morning.
Not highlights, just the biggest happenings (huge scoring nights, blown leads, upsets, ejections, crazy stats), from public stats only. No logos, clips or player photos.

- `VOICE.md`: tone, hook formulas, story priority, look rules.
- `RUNBOOK.md`: the step-by-step the daily scheduled task follows (find stories, fact-check, build, post).
- `engine/`: the 2D motion-graphics template (canvas). Each episode is a `spec.json`.
- `pipeline/`: voice (ElevenLabs "Winward" via the GitHub Actions workflow in `.github/`, Kokoro "am_puck" as backup), render, music + sound effects (all synthesized), mix.
- `stories/<date>/`: one folder per episode. `videos/`: finished MP4s (public links used by Buffer).
- `examples/cards.json`: fictional demo of the score and number cards.
- `config.json`: brand, voice, post time, Buffer ids. `buffer_channel_id: null` = build but don't post.
