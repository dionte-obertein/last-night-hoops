# Last Night Hoops: daily video runbook

The daily scheduled task follows this sheet, 7 days a week. One run = one fact-checked recap of LAST NIGHT's NBA games, posted to @lastnight.hoops via Buffer. Dionte does not review videos: the fact-check and frame check below are the only safeguard. Read `VOICE.md` before writing. Also read `PLAYBOOK.md` (hooks, completion, search keywords, safe zone, first comment) and apply it to every video.

## 0. Setup
```
cd <repo>/last-night-hoops && bash pipeline/setup.sh
```

## 1. Already done today? Was there basketball last night?
- If `history.json` already has today's slug, or list_posts shows a lastnight.hoops post scheduled or sent today, stop and report "today's episode already exists".
- "Last night" = games that started yesterday, US Central time (the run's date minus one day).
- Get the slate: if the `fetch_sports_data` tool exists, call it with `data_type: "scores", league: "nba"` and keep games with status `closed` whose `local_start` is yesterday. Otherwise web search "NBA scores <Month Day, Year>" (mode: extended) and use NBA.com / ESPN / CBS / AP results.
- Pick the format from `VOICE.md`: **full slate** (5+ games), **light night** (1 to 4 games: fewer stories, more depth), **off day** (no games: news / leaders race / on this day / week ahead).
- **Offseason exception:** July 15 to Sept 30, post only if there's real news (trades, signings, draft, Summer League finals); otherwise report and stop. Never post filler.

## 2. Find the stories
- For each game, get the box score (`fetch_sports_data` `data_type: "game_stats"` with the game id) and the AP recap (web search "<Team> <Team> <score>" mode extended; AP copies run on ABC News, Yahoo, CBS, ESPN, local TV sites).
- Useful box-score fields: `biggest_lead` (blown leads), `scoring_by_period` (crazy quarters), `most_unanswered` (runs), `ejections`, `flagrant_fouls`, `player_tech_fouls`, player `points`/`rebounds`/`assists`/`three_points_made`, `double_double`, `triple_double`, team `total_turnovers`.
- Search the news too: "NBA ejection <date>", "career high <date> NBA", "NBA record <date>". Ejections and records often aren't obvious in the box score.
- **Dig for the signature moment** in every close game: search "<Team> <Team> game-winner", "buzzer-beater <date> NBA", and read the AP recap's last paragraphs + the final 2 minutes of play-by-play (CBS gametracker "playbyplay" page, NBA.com play-by-play). Get: who, the shot type and where on the floor, time left, score before/after, assist.
- **Player depth:** for the night's best performer get the full line (pts/reb/ast/FG/3PT), jersey number (2 sources: team roster page + NBA.com/ESPN), and context (career high? season high? streak?).
- **Off day:** search "NBA trade" / "NBA signing" / "NBA news today" (mode extended), NBA.com stat leaders, standings, and "<Month Day> NBA history". Confirm news with 2 major outlets (ESPN, The Athletic, AP, NBA.com, team release).
- Pick the 3 or 4 biggest per `VOICE.md` priority (2 or 3 deeper ones on a light night). Find the hook: the single most shocking fact, or a theme that ties 2+ stories together.

## 3. Fact-check (required, do not skip)
- Every number and claim in `say`, `cap`, card data and the post caption needs **2 independent sources**: the box score feed counts as one; the second must be a published recap or box score (AP, NBA.com, ESPN, CBS, team site, Bleacher Report, Yahoo, local paper).
- "Career high", "record", "first ever", "franchise history": only if a major outlet (AP, NBA.com, ESPN, team site) says it AND a second source agrees on the exact wording. If one says "career regular-season high", say that or drop the phrase.
- If sources disagree on a number (e.g. 7 vs 8 rebounds), don't use it.
- Ejections: say only who was ejected and when; give the reason only if reported ("after a second technical").
- Record every claim and its sources in `fact_check` in spec.json, and anything dropped in `cut_or_softened`.

## 3D scenes (REQUIRED, live since Dec 1, 2026)
Every video is an animated 3D arena video: faceless player figures in real loose jerseys and baggy knee-length shorts, made-up team badges, crowd, jumbotron. The old flat "jersey card + numbers" style is retired. `pipeline/render.py` refuses to build a spec whose hook is not a 3D scene or that has more than 1 flat card (cta not counted); if it fails, add scenes, never work around it.
- Copy `stories/test-upgrade/spec.json` for the shape. 3D segments are: `play`, `jersey`, and `hook` / `stat` / `number` / `score` cards with a `card.scene`.
- `scene` fields: `team`, `opp`, `home` (court colors), `number` (verified jersey #), `player`, `skin`, `final` {ABBR: pts} (jumbotron), `mode`:
  - `score` (scoring montage: shot after shot from `spots`), `blocks` (swat after swat), set per line with `beats` [{line, mode, value, label}] on stat cards;
  - `celebrate` (team jumping at center court, crowd roaring: wins, streaks, upsets), `walkoff` (losing team walking off, heads down: losing streaks, collapses).
  - hook extras: `freeze` (seconds before the freeze frame), `freeze_cam`. Hook `card.big_y` (default 520) moves the big number + kicker down; use ~640 so the cover headline sits inside the 3:4 grid crop (y 240 to 1680). A hook scene with a jump-shot spot (e.g. right-wing) frames empty court: use a drive spot (`paint`) for `score` freeze hooks.
  - countdown (Mon/Thu "Top 5"): put `"rank": 5` (..1) on each ranked segment (segment level, not card). The top-right counter becomes a volt "#5" badge and a giant "#5" slams in over a dark scrim for the first 0.8 s (skipped on `same_story` segments; optional `rank_label` text under it). Unranked "also last night" segments show no counter in a countdown video. Added Dec 3, 2026.
  - play card jump shots (`shot` jumper/three, any spot): the shot camera now sits behind the shooter on the shot line (shooter, ball and rim in frame). Before Dec 3 baseline/midrange jumpers framed only the crowd.
  - stat-card scenes: the big counter fades out just before the badge lands, so never put a `cap` on a line while the counter is showing (it collides with the counter label).
- **Skin tone (required on every featured player):** `skin` = "light" | "medium" | "tan" | "dark" | "deep", on the play card, the jersey card and every scene with a featured player. Check it against the player's photos/bios (e.g. Luka Doncic light, Wembanyama dark, Gui Santos tan). It is only a tone, never a likeness.
- Invent at least one fresh scene idea per video (e.g. a team celebrating at center court, a losing team walking off, a block montage), don't use the same template every day.
- At most ONE flat card per video (lead tracker for a collapse, quarter, trade, leaders). Everything else must move.

## REALITY CHECK (every video, before make_video.py)
Look at preview frames from every segment (start, middle, last second) and fix anything that looks like "AI slop": nobody floating or running in the air (feet on the floor unless jumping), nobody inside another player, the hoop or the stands, the ball visibly going through the rim on every make, uniforms not clipping, no text on top of text. If something looks wrong, change spots/mode/camera and re-preview.

## 4. Write `stories/<YYYY-MM-DD>/spec.json` (date = posting date, today)
Copy the shape of `stories/test-upgrade/spec.json` (the 3D style; older episode specs like 2026-11-28 are the retired flat style, never copy them). `examples/cards.json` (score, number) and `examples/more-cards.json` (play, jersey, trade, leaders) show the other cards with FAKE data: never copy their numbers.
- Top level: `slug`, `games_date`, `date_label` ("FRI NOV 27" = the GAMES date), `segments`, `post`, `fact_check`, `cut_or_softened`.
- Segment order: `hook`, then the stories (as many as the night needs for full coverage, each 1 or 2 segments; a 2nd segment about the same game gets `"same_story": true`), then `cta` (the ending from the day's rotation).
- Captions: put `cap` only on the 1 or 2 key lines per segment, 2 to 4 words each. Most lines have NO cap. See VOICE.md "Visuals first".
- Each segment: `type`, optional `team`/`home`/`accent` (background glow), `card` (data for the graphic), `lines` (`say`, `cap`, optional `do` = which part of the graphic each line triggers).

Card types:
| type | card fields | `do` phases |
|---|---|---|
| hook | `big` (1 to 4 chars), `kicker`, `punch` | punch |
| lead (blown or held lead) | `team` (team that had the lead), `opp`, `lead`, `final` {ABBR: pts, ABBR: pts}, optional `dip` (if they held on: how far they fell behind, negative, e.g. -1), `stat` {v, k} (shown instead of "LEAD GONE"), `tag` | up, collapse, final |
| stat (player line) | `first`, `last`, `team`, `stats` [{v, k, hi}] (2 or 3), `badge`, `sub` | stats, badge |
| quarter (crazy quarter / blowout) | `label`, `a` {t, s}, `b` {t, s}, `lead`, `note`, `intro`, `final` | quarter, lead, final |
| score (simple result, upsets) | `title`, `final`, `label`, `note` | score, note |
| number (one wild number) | `top`, `value`, `label`, `sub`, `team`, `color` ("red") | number, sub |
| cta | (empty) | ask, follow |
| play (3D recreation: game-winner, buzzer-beater, big shot) | `team` (shooting team), `opp`, `home` (home team, sets the court colors), `shot` (three, jumper, layup, floater, dunk), `number` (shooter's jersey number, ONLY if verified by 2 sources, else omit), `skin` (shooter's tone), `period` ("4TH", "OT"), `clock` ("0.4"), `clock_label`, `spot` (left-corner, right-corner, left-wing, right-wing, top, deep, halfcourt, paint, left-block, right-block, left-elbow, right-elbow, ft-line, left-baseline, right-baseline, left-midrange, right-midrange), `player`, `before` {ABBR: pts, ABBR: pts}, `after`, `label` ("GAME WINNER"), `sub` | setup, shot, result |
| jersey (3D player spotlight at center court, no photo) | `first`, `last`, `number` (verified by 2 sources), `team`, `skin`, `stats` [{v,k,hi}] (2 to 4), `badge` | jersey, stats, badge |
| trade (trade / signing / news) | `title` ("TRADE", "SIGNED", "WAIVED"), `a` {t, gets[], verb}, `b` {t, gets[]}, `note` | a, b, note |
| leaders (stat race, standings) | `title`, `unit`, `rows` [{name, team, v, label}] (up to 5), `hi` (row index to highlight), `note` | rows, note |
`examples/more-cards.json` shows play / jersey / trade / leaders with fake data.
Team codes: ATL BOS BKN CHA CHI CLE DAL DEN DET GSW HOU IND LAC LAL MEM MIA MIL MIN NOP NYK OKC ORL PHI PHX POR SAC SAS TOR UTA WAS.

- `post.caption`: 3 to 5 plain sentences with the real numbers. `post.hashtags`: EXACTLY 5 or fewer (Buffer rejects more). Always #nba.

## 5. Preview, then build
```
python3 -I pipeline/voice.py <slug>      # ElevenLabs "Winward": pushes a request, GitHub makes the clips, takes 1 to 3 min
python3 pipeline/render.py <slug> test 0:1.5 0:3.0 1:2.0 1:5.0 1:7.0 ...   (2 to 3 frames per segment, include each segment's last second)
```
For play and jersey cards include frames from the setup, the shot and the result. Look at every JPG in `stories/<slug>/build/test/`: players not hidden behind graphics, nobody huge in the foreground, ball visible at the rim. Check: no text overlapping other text, nothing cut off, the right team colors, numbers match the spec, captions max 2 rows. Fix the spec and re-run. Then:
```
python3 pipeline/make_video.py <slug>     # 3D render: about 60 to 70 minutes for a 70 s video
```
**Render time:** the 3D render runs at about 1.5 to 2 s per frame, so a full video takes about an hour. Run make_video.py in the background with the longest timeout allowed and check its log every few minutes. If it gets cut off, re-run with `--resume`: segments already rendered are kept and only the rest are rendered.
Output: `videos/<slug>.mp4` + `.jpg`. Check duration 65 to 80 s with ffprobe (under 62 s = add depth and re-render) and pull 6 frames from the mp4 to confirm.

Narration: `voice.py` uses ElevenLabs (voice "Winward", set in `config.json`) through the GitHub Actions workflow `ElevenLabs voiceover`, because this machine can't reach ElevenLabs directly. Clips are cached, so the second voice.py run (inside make_video.py) is instant unless you changed a line. If it prints `WARNING: ElevenLabs narration failed`, the video uses the Kokoro backup voice: still post it, and put the warning text in your report. Write numbers the way they should be spoken ("forty-one points", "one-twelve to one-oh-nine") only if ElevenLabs misreads them in the preview; it normally reads digits fine.

## 6. Publish the file
- Add the episode to `history.json` (`slug`, `games_date`, `stories`: short list, plus `structure`, `hook_type`, `ending`, cover headline).
- Delete files in `videos/` older than 14 days, and `stories/<slug>/eleven/` folders older than 14 days.
- `git pull --rebase` first (another account's task shares this repo), then `git add` the new video, cover, spec, timing and history, commit, push.
- Video link: `https://raw.githubusercontent.com/<owner>/<repo>/main/<path-to>/videos/<slug>.mp4`. Confirm HTTP 200 before posting.

## 7. Send to Buffer
- Read `config.json`. If `buffer_channel_id` is null: call list_channels for `buffer_org_id` and look for an Instagram channel whose name is `lastnight.hoops`. If found, save its id into `config.json` (commit + push) and continue. If not found: **do not post**. Report "Buffer channel not connected yet" with the video link and stop.
- Otherwise: organization `buffer_org_id`; confirm the channel with list_channels (service instagram, name lastnight.hoops). Never guess an id.
- Post the SAME video to BOTH channels: Instagram lastnight.hoops (`6b0a93f58541f09ecbd084b8`) and TikTok lastnight.hoops (`6b0cb1c78541f09ecbec2f38`). Never the disaster.rewind channel.
- `create_post`: video asset = raw link with `metadata.thumbnailOffset` = the cover moment time in ms (see VOICE.md, no fixed value), Instagram gets `metadata.instagram = {type: "reel", shouldShareToFeed: true}`, `schedulingType: "automatic"`, text = caption + blank line + hashtags (max 5). If TikTok fails, keep Instagram and report the exact error.
- `review_mode` true → `saveToDraft: true`. false → `mode: "customScheduled"`, `dueAt` = today `post_time_ct` (America/Chicago). If that time has passed, schedule 15 minutes from now. Check list_posts on both channels first so the same day is never posted twice on a channel. Never `shareNow` (Game of the Night is the only exception, see its task). Sunday power ranking: 4:00 PM America/Chicago.

## 8. Report
Short summary: the stories picked and why the hook, the video link, Buffer status and time, and anything cut or softened in fact-checking.
