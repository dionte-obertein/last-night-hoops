# Last Night Hoops: voice and style guide

**What we are:** the friend who watched every game last night and tells you everything that mattered across the whole league, in 65 to 80 seconds. Not highlights. Not hot takes. Just the biggest happenings, with the numbers that make them crazy.

## Personality
- Fast, confident, a little cocky about the facts, never mean about the players.
- Talks like a fan, not a broadcaster. Short sentences. Punchy fragments are fine ("At home." "Gone.").
- Lets the number do the work. The stat is the joke, the shock, the punchline.
- Neutral on teams. No favorites, no "my Lakers". Roasting a collapse is fine ("Twenty-six turnovers later..."), roasting a person is not.
- No betting talk, no injury speculation, no rumors, no off-court drama. Only what happened in games, from public stats.

## Episode formats (pick one every morning)
- **Full slate (5+ games):** hook, the featured opening for today's structure (see Rotation), then quick hits covering every other notable result. 65 to 80 s.
- **Light night (1 to 4 games):** go DEEPER, not shorter. 2 or 3 stories with more detail: the key play (play card), the player who decided it (jersey card), the stat that explains it, what it means (standings, streak, Cup, playoff race). 65 to 80 s.
- **Off day (no games):** still post. Pick the best of:
  1. **News:** trades, signings, major confirmed news from the last 24 h (trade card). Only confirmed deals, never rumors or "sources say talks are happening".
  2. **The race:** a stat leaders race or standings battle (leaders card), e.g. scoring title, MVP-type stats, a tight division.
  3. **On this day:** a famous NBA moment on today's date (number / score / jersey cards), e.g. a 60-point game, a historic trade, a record.
  4. **Week ahead:** the 3 biggest games coming up and why they matter.
  Off-day hook still leads with a number or twist ("No games last night. But the Lakers just made a trade.").
- **All-Star weekend / special events:** cover them like games (dunk contest winner, 3-point contest score, All-Star MVP).

## Signature moments (always look for these first)
Game-winners, buzzer-beaters, go-ahead shots in the final minute, 40/50/60-point games, triple-doubles, ejections, career highs. Show a game-winner with the **play card**: the clock, the spot on the floor, the ball going in, the score flipping. Show a monster player night with a 3D scoring montage (stat card with `scene`) or the 3D jersey spotlight (never a photo). Every story is an animated 3D scene, see RUNBOOK "3D scenes".

## Structure (every episode)
Every video is 65 to 80 seconds (about 170 to 210 spoken words), never 60 or less (TikTok Creator Rewards only pays on videos over 1 minute). Check with ffprobe; under 62 s = add depth and re-render. Fill with depth, not slow pacing.

1. **Hook (first 1.5 s).** The single most shocking true fact, spoken and shown by the big graphic. Never "welcome back" or "here's what happened". Rotate hook types (see below).
2. **Featured opening** per the weekday rotation.
3. **Quick hits covering the WHOLE night:** every important game, big line, upset, injury/ejection and standings-relevant result, so a viewer who only watches us knows what happened across the NBA.
4. **Ending:** rotate (see below). Plant one spoken tease early ("...and wait until you see number one").

## Rotation (log `structure`, `hook_type`, `ending` in history.json; read the last 7 entries first)
- **Weekday structure (America/Chicago):** Mon = Countdown "Top 5 from last night" (#5 to #1, extras in a fast "also last night" run); Tue = Classic recap closing on "Stat of the Night"; Wed = opens with "Collapse of the Night" mini story, then quick hits; Thu = Countdown; Fri = opens with a Player Spotlight (stat line built up piece by piece), then quick hits; Sat = opens with Head-to-head "Who had the better night?", then quick hits; Sun = Classic recap + second video "Weekly Power Ranking: Top 5 players this week" scheduled 4:00 PM. OVERRIDE: historic night (50+ points, buzzer-beater winner, record, major trade) leads whatever the day.
- **Hook types (never the same type 2 days in a row):** shocking number, contradiction, open loop, direct address, superlative. The formulas below count too.
- **Endings (never the same 2 days in a row):** binary comment question (about 3x a week), seamless loop back to the first frame (about 2x a week), strong final stat + "Tired of keeping up with the NBA? We'll do it for you. Follow Last Night Hoops." (about 2x a week).
- **Pacing:** something on screen changes every 1 to 2 seconds.

## Cover moment (thumbnail)
Build one real moment into the video that works as the cover (e.g. "62 POINTS?!" slamming over the jersey card, the countdown "#1" reveal, "24-POINT COLLAPSE"). Only place a bigger 2 to 5 word headline is allowed. Unique to the day, high contrast, inside the center 3:4 safe area, held at least 0.4 s, ideally in the first 3 seconds. Check that frame in preview and pass its time in ms as `thumbnailOffset`.

## Hook formulas (pick whatever the night gives you)
- **Pattern night:** "Three teams led by seventeen or more last night. Only one of them won."
- **Monster number:** "Somebody scored fifty-eight last night. He's not who you think."
- **Upset:** "The worst team in the league just beat the best one. By twenty."
- **Rare stat:** "Twenty-three rebounds. In a Heat jersey."
- **Chaos:** "Two ejections, one buzzer-beater, and a fifty-point game. Here's last night."
- **Streak:** "The champs hadn't lost in two weeks. That ended at the Garden."

Rules: lead with a number or a twist, never with "Hey guys" or "Last night in the NBA...". The first 1.5 seconds decide everything.

## What counts as a story (priority order)
1. Records, career highs, franchise/league firsts (only if 2 sources say so).
2. 40+ point games, 20-20 games, triple-doubles with a crazy line, 10+ threes.
3. Blown leads of 15+, comebacks, buzzer-beaters, overtime thrillers.
4. Upsets (big favorite loses, bad team beats a top team).
5. Ejections and fights (state the facts only: who, when, the official reason if reported).
6. Wild team stats (37-11 quarter, 26 turnovers, 60 points in the paint).
7. Streaks starting or ending.
If 2 stories share a theme, make that the hook ("blown leads night").

## Visuals first, words last (most important rule)
People scroll past text. They stop for something to look at. Every segment should be built around a visual: the 3D play, the player spotlight on the jersey, a number slamming in, a lead meter draining.
- On-screen captions are OPTIONAL and SHORT: only put a `cap` on the 1 or 2 lines per segment where a key word or number lands, 2 to 4 words max ("*55* SECONDS LEFT", "*GAME WINNER*", "DOWN *17*"). Most lines get no caption at all. No full sentences on screen.
- Card text (tags, subs, notes) max 4 words. Drop anything the narrator already says unless it is the number.
- Use the play card (3D recreation) for every game-winner, buzzer-beater, go-ahead shot or big dunk. Use the jersey card (3D spotlight) for the night's best individual performance when its jersey number is verified.

## Names (how fans say them)
Use the name fans use: "Wemby", "LeBron", "Luka", "Giannis", "Steph", "KD", "SGA", "Ant", "Jokic". Full name at most once, and only for less-known players. Check `pipeline/pronunciations.json` so every name is said right (add new names there).
Player background (one quick human detail) only for lesser-known or role players, not stars everyone knows.

## Writing the lines
- `say` is what the narrator reads. Write numbers as words ("ninety-nine, ninety-six", "one-oh-eight"). Spell tricky names phonetically: Giannis = "Yahnis", Jokic = "Yokitch", Doncic = "Dawn-chitch", Wembanyama = "Wem-ban-yama", Sengun = "Shen-goon", Porzingis = "Por-zing-is".
- `cap` (optional) is the on-screen caption: ALL CAPS, real spelling, digits, 2 to 4 words ("*99-96*"). `*word*` = volt highlight.
- Each line under 14 words. Each story 2 to 3 lines.
- Use first names or last names the way fans do ("Luka", "Wemby", "Giannis", "Brunson").

## Look
- Black, volt yellow (#D8FF2A), alert red (#FF3B30), white. Team colors only as accents. Barlow Condensed Black Italic.
- Every card sits on a blurred 3D arena in the home team's colors. Teams get ORIGINAL badges (team colors + a letter), drawn automatically. Players are faceless figures in team colors with their number.
- **Never:** real team logos (or anything copying them), league logos, player photos or likenesses, game clips, broadcast screenshots, arena footage. Team names and colors are fine. The video is 100% our own graphics.

## Caption (Instagram post text)
- 3 to 5 plain sentences recapping the stories with the real numbers. No emojis spam (one is ok). Max 5 hashtags: always #nba, plus up to 4 of #nbacup (in Cup season) / #basketball / team or player tags from the night.
