# Last Night Hoops team: how work moves down the line

Since Dec 3, 2026 the account runs as a team. Every agent is a Claude scheduled task. They never talk
to each other directly; they pass work through files in this repo.

| Agent | Job | When (Central) |
|---|---|---|
| Tipoff | Researcher. Box scores, recaps, 2-source facts for every game, picks the Game of the Night. Writes `research/<games date>.json`. | 4:53 AM daily |
| Buzzer | Writer/producer of the daily recap (and Sunday power ranking). Script, voice, 3D render. Writes a handoff. Never posts. | 6:13 AM daily |
| Clutch | Writer/producer of Game of the Night. Same as Buzzer for one game. Never posts. | 8:23 AM daily |
| Whistle | Checker. A fresh pair of eyes that never saw the work: re-checks every fact and watches the frames. Approves or rejects each handoff. | :13 past, 7 AM to 3 PM |
| Coach | Manager and publisher. Posts approved handoffs to Instagram + TikTok at the right time, fixes misses, daily report. The only Hoops agent that posts. | :43 past, 7 AM to 4 PM |
| Replay | Analyst. Per-post scorecard: views, watch time, shares, follower change, and why. Writes `SCORECARD.md`. | Wednesdays 3:37 PM |
| Chalk | Lab. Researches what's working for NBA pages, proposes experiments. Small ones go live in `EXPERIMENTS.md`; big ones go to Dionte's approvals inbox in Orbit. | Tue + Fri 2:17 PM |
| Scoreboard | Opens both profiles on Dionte's MacBook and records followers, likes and views. Writes `stats/followers.json`. | 9:07 PM daily |

Sage (Head of Media) still writes LEARNINGS.md every Sunday. Coach reports to Sage.

## research/<games date>.json (Tipoff)
```
{ "games_date": "YYYY-MM-DD", "made_at": "<ISO>", "slate": "full|light|off",
  "games": [ { "away": "MIN", "home": "LAC", "final": {"MIN":124,"LAC":122}, "quarters": {...},
      "headline": "<one line>", "facts": [ { "claim": "...", "sources": ["...", "..."] } ],
      "top_lines": ["Hyland 32 pts, 8 threes (career best)"], "notes": "..." } ],
  "news": [ { "claim": "...", "sources": [...] } ],
  "signature_moments": ["..."],
  "game_of_the_night": { "game": "MIN @ LAC", "why": "...", "final_minutes": [ { "clock": "1:38", "score": "117-117", "play": "...", "sources": [...] } ] },
  "cut": ["claims with only one source, left out"] }
```
Only claims with 2 sources go in `facts`. Writers may use these without re-checking. Anything else they add
needs its own 2 sources.

## handoff/<slug>.json (Buzzer, Clutch -> Whistle -> Coach)
```
{ "slug": "2026-12-04", "type": "recap|game_of_the_night|power_ranking",
  "made_by": "buzzer", "made_at": "<ISO>",
  "video": "https://raw.githubusercontent.com/dionte-obertein/last-night-hoops/main/videos/<slug>.mp4",
  "length_s": 74.2, "thumbnailOffset": 1300, "cover": "<cover headline>",
  "caption": "<full caption with max 5 hashtags>",
  "post": { "mode": "customScheduled", "due": "<ISO with offset>" }   or   { "mode": "shareNow", "after": "<ISO>" },
  "status": "ready | approved | rejected | posted | failed",
  "check": { "by": "whistle", "at": "<ISO>", "verdict": "approved|rejected", "notes": ["..."], "fixed": ["..."] },
  "posted": { "instagram": { "id": "...", "at": "..." }, "tiktok": { "id": "...", "at": "..." } },
  "history": [ "<ISO> <agent>: <what happened>" ] }
```
Post times: recap 9:00 AM (customScheduled), Sunday power ranking 4:00 PM (customScheduled),
Game of the Night shareNow at or after 12:00 PM (shareNow never uses one of Buffer's 10 queue slots).

Rules:
- Only the agent named for a step changes `status`: writers set `ready`, Whistle sets `approved` or `rejected`,
  Coach sets `posted` or `failed`. Everyone appends one line to `history`.
- Always `git pull --rebase` right before editing a handoff and push right after. Commit as
  "Dionte Obertein" <dionte-obertein@users.noreply.github.com>.
- Never post a handoff that isn't `approved`. Never post the same video twice on a channel: check Buffer first.
- If Whistle hasn't checked a `ready` handoff 2 hours after it was made, Coach does the check himself
  (same checklist) so posts are never missed.
