# Changelog

## Unreleased

### Fixed

- **`getTournamentStatus` no longer reports `finished` for a group whose end date is before its start** (an SSF typo, e.g. group 19828). Such an end is replaced by the group's latest round date, else the tournament's end if it isn't before the group's start, else ignored.

## 0.33.0

### Added

- **`getTournamentPlayDays(tournament)`**: the days a tournament is played, with the groups on each, plus `starts` / `ends` markers. Pure, so a calendar can lay out the coming list for any day by the same rule as `getTournamentsToday`. Also exports `TournamentPlayDay` and `LONG_TOURNAMENT_DAYS` (7). `GroupToday` now lives with it (same export).

### Changed

- **`getTournamentsToday` is the coming list filtered by `getTournamentPlayDays` for today**, and returns `marker: 'starts' | 'ends'` when today is only a tournament's start or end. Differences from 0.32.0:
  - Every day of an event of at most 7 days counts, not just its start and end. Organizers often date only some rounds, so e.g. the Saturday of a weekend event with no round dated that day was missing.
  - A long tournament's start or end day without a round is still returned, now with `marker`.
  - A Grand Prix series is returned only on its start and end days, as a marker with no groups; its round dates don't reflect play.
  - A group range entirely outside the tournament's falls back to the tournament's, so that group is listed on the tournament's days.

## 0.32.0

### Added

- **`estimateMonthlyRatingChange(memberId, { month })`**: for fun, how many FIDE rating points a player's games in a month are worth, per time control, from the games reported to SSF ("your rated games in November ≈ +60 rapid"). Counts FIDE-rated, played games in rounds dated in the month, individual and team, against rated opponents, and follows FIDE's rules: ratings from the month's list, stored K capped at K × games ≤ 700, the 400-point rule, rounded once for the month. Returns the games behind each estimate. It values the month's games and doesn't predict the next list: FIDE rates a tournament when the organizer reports it, sometimes a list or two later. When FIDE rates the same games it matches exactly. Only games reported to SSF are counted.

## 0.31.4

### Fixed

- **`getKFactorForRating` uses the stored K for rapid and blitz.** It read only the standard `k` and computed rapid/blitz K from the rating (20, or 10 from 2400), ignoring `rapidk`/`blitzK`. A junior or new player got K=20 instead of 40 unless a birthdate was passed, which halves an estimated rating change: e.g. a junior rated only in rapid. The stored K for the matching time control now comes first, for standard too, ahead of the junior rule, so it also covers new players (K=40 until 30 games) and K=10 staying after reaching 2400. Without a stored K the junior / 20 / 10 rules apply as before.

## 0.31.3

### Changed

- **`getTournamentsToday` uses the coming list only.** SSF's `/tournament/group/coming` now includes tournaments ending today, so the extra search of results updated in the last 3 days is gone. One request instead of two, and a one-day or last-day tournament is found even before any results are entered (that gap was a documented limit). The filtering (dates, rounds today, `groupsToday`) is unchanged. `searchComingTournaments` docs updated to match.

## 0.31.2

### Fixed

- **Standings playback: no cut with a single value (SSF Buchholz).** After round 1 a walkover winner now has 1 quality point, the fictive opponent at their own score, and ranks above the winners over the board, as on SSF's own tables. Cut-1 used to drop the only value, leaving 0. Losers over the board now have their opponent's point too. Only round-1 snapshots change; final tables always have more than one value.

## 0.31.1

### Removed

- **Live tests for the deprecated ChessTools `FideService`.** They timed out on most runs against a service we no longer recommend. `FideService` itself is unchanged but untested: use it at your own risk, or switch to `MfideService`. The live FIDE suite now covers mfide only.

### Fixed

- **Standings playback: quality points for unplayed rounds in SSF Buchholz groups** (`tiebreakSystem` 3), from new rules fitted to live data. A bye or walkover win counts as an opponent with the player's own score, and the lowest value is then cut as usual. Before, a bye meant no cut at all. A walkover loss, postponed or no-result game counts as 0. An opponent who had no pairing in some rounds (withdrawn, absent) is worth ½ more per such round. A walkover, postponed or no-result game between two real players is no longer counted as a game. It's left out of W/D/L, `gamesPlayed` and games with black, but a walkover win still counts in the packed wins field, as in SSF's `secPoints`. Over 188 finished groups (~4,300 players) the value now matches the official one for 86% of players (was 69%), and every player in 99 groups (was 29). The final-round order self-verifies in 101 groups (was 64). Farsta SK JGP 2026 Klass C (19418) now matches for all 70 players. Other tie-break systems are unchanged: round-robin tables match the official order better when walkovers count as games. The rules aren't confirmed by SSF, and the playback stays an estimate.

## 0.31.0

### Added

- **`isGrandPrix(type)`**: true for Grand Prix series (type 7), so callers don't have to hardcode `type === 7`. A series is a season-long umbrella over stages that are played and reported as tournaments of their own. On all live series its standings and round results are empty, its round dates don't reflect play (some are generated), and nothing in the API links a series group to its stage tournament. The SDK still returns series everywhere.

### Docs

- Grand Prix series documented in the README, on `isGrandPrix`, `TournamentType`, `getTournamentsToday` (a series shows up on its round dates, with empty groups) and `searchComingTournaments`. `searchComingTournaments` also documents that it leaves out tournaments ending today.

## 0.30.0

### Added

- **`groupsToday` on each tournament from `getTournamentsToday`** (types `TournamentToday`, `GroupToday`), so apps don't have to re-derive which groups play today. It lists the groups with a round dated today within the group's range, each with those rounds; if there are none, the groups whose own range covers today, with `rounds: []` (short events often have no round dates); if none either, an empty list. A league thus lists only the divisions with a round today. Which tournaments are returned is unchanged, and the result is still a list of tournaments, so merging by id keeps working.

## 0.29.2

### Changed

- **`getTournamentsToday` also checks the group's range for round dates.** A round dated today now counts only if today is within its group's `start`–`end` as well as the tournament's, so a one-day group whose rounds were spread over weeks by mistake no longer shows as played on those days. A group whose range ends before it starts (seen in a few live groups) is checked against the tournament range only.

## 0.29.1

### Changed

- **`getTournamentsToday` looks back 3 days in the results list instead of 14.** SSF's results-updated search took about 2 s for 14 days and about 0.5 s for 3, and the window is only needed for tournaments ending today (everything else comes from the coming list). Three days still covers a Friday–Sunday event with no results yet on Sunday; a tournament ending today with no results in the last 3 days is now missed.

## 0.29.0

### Added

- **`getTournamentsToday({ districtId?, service? })`**: tournaments played today, meaning they start or end today or have a round dated today within their date range (a season-long KM appears only on its round days). SSF's coming list only returns tournaments that end after today, so a tournament disappears on its last day and a one-day tournament is never listed on the day it's played. The helper searches both the coming list and tournaments with results updated in the last 14 days; merge by id to add the ones ending today to a calendar. A tournament ending today with no results yet is in neither list and can't be found. Type: `TournamentsTodayOptions`.

## 0.28.1

### Deprecated

- **`FideService`** (ChessTools), its types (`FidePlayer`, `FidePlayerInfo`, `FideActivePlayer`, `FideRatingPeriod`) and **`CHESSTOOLS_API_URL`**. Use `MfideService` and the `Mfide*` types, which are built on FIDE's official monthly rating lists. ChessTools' rating-list endpoints lag behind FIDE's releases, and its live-scrape endpoints are often unavailable. They still work and will be removed in a future release.

## 0.28.0

### Added

- **`MfideService`**: FIDE ratings from [mfide](https://github.com/msvens/mfide), built on FIDE's official monthly rating lists, as an alternative to the ChessTools-based `FideService`. ChessTools' rating-list endpoints currently serve the July 2026 list, and its profile and top-active endpoints are often down. Methods: `getPlayer`, `searchPlayers` (prefix or whole-word matching, country filter), `getPlayerHistory` (optionally one rating type), `getTop` (open/women/juniors/girls, world or one federation), `getHealth`, `getKey`. Types: `MfidePlayer`, `MfideRating`, `MfideTopEntry`, `MfideHistoryEntry`, `MfideHealth`, `MfideKeyInfo`. The API key is an optional constructor argument for server-side callers; browser apps use a proxy that adds it.
- **`MFIDE_API_URL`** (`https://mfide.mellowtech.org/api`), the default base URL for `MfideService`.

### Changed

- For HTTP errors, every service now also reads an error message nested as `{ error: { message } }` (mfide's shape) instead of falling back to the status text.

## 0.27.0

### Added

- **`{ fallback }` option** on `getPlayerRatingForRound` and `formatPlayerRatingForRound` (type `RoundRatingOptions`). By default these stay strict: a player without a rating of the round's type gets null / "-", which Elo calculations depend on. For display, `{ fallback: true }` uses the group's ranking chain (`getPlayerRatingByAlgorithm`) instead, flagged `isFallback: true`, so pairings show the same rating as the results table and schack.se (e.g. a standard 1447 in a rapid round). Unrated or unknown rounds then use the ranking chain too, instead of the strict primary type.

## 0.26.0

### Fixed

- **`searchGroups` accepts "/" (and "\\", ";").** The server can't take them in the URL path: an encoded "/" got a 404 before reaching the API, "\\" a 400, and everything after ";" was dropped. Each is now sent as the server's "_" single-character wildcard, so "Allsvenskan 2026/27" or "Stockholmsserien 2025/2026" finds that season's groups (it also matches e.g. "2026-27"). The word is trimmed, and an empty or dot-only word returns an empty list without a request (it used to 404).

### Added

- **`SEARCH_GROUPS_MAX_RESULTS` (100).** The group search returns at most 100 groups, oldest tournaments first, with no way to raise the cap or change the order. A result of exactly this length was most likely cut off, so the caller should ask the user to narrow the search.

### Docs

- `searchGroups` documents the observed server behaviour: it matches the start of the tournament name, group name or city; it is case-insensitive but accent-sensitive; `%` and `_` are wildcards; the cap and order above; `latestUpdatedGame` is currently always null.

## 0.25.0

### Changed

- **`calculateExpectedScore` and `calculateRatingChange` use FIDE's expected-score table** (Rating Regulations §8.1.2: rating difference → expected score) instead of the logistic formula `1 / (1 + 10^(D/400))`. FIDE's regulations define the rating change as K × Σ(score − PD) with PD from that table (§8.3.2); the formula is the common approximation. Values move by up to about half a percentage point (≈ 0.2 Elo per game at K=40), and are exact hundredths (e.g. 0.64 / 0.36). With the 400-point rule the extremes are now 0.08 / 0.92 (were ≈ 0.091 / 0.909). This complements `calculatePerformanceRating`, which has used FIDE's §8.1.1 table since 0.20.1.

### Added

- **`{ capped }` option** on `calculateExpectedScore` and `calculateRatingChange` (type `ExpectedScoreOptions`). The 400-point rule stays the default; `{ capped: false }` uses the actual difference across the whole table (0.00 – 1.00; above a difference of 735 the table gives 1.0 / 0.0), e.g. for a "what if there were no cap" calculator.

## 0.24.0

### Added

- **`onItem(result, index)` progress callback on all batch methods** (`getPlayerInfoBatch`, `getTournamentBatch`, `getTournamentFromGroupBatch`), via `BatchOptions`. It fires once per input as that input resolves, with the same result object the returned array holds at `index` — so a caller can count progress or fill a cache progressively instead of waiting for the whole batch. It fires in completion order (a successful bulk POST fires its items as one burst; ids ≤ 0 fire before any request), every index fires before the promise resolves, and errors thrown by the callback are caught so the batch always completes. `BatchOptions` is now generic with a default (`BatchOptions<T = unknown>`), so `result.data` is typed inside the callback; existing `BatchOptions` annotations keep working. Optional and non-breaking.

## 0.23.0

### Changed

- **BREAKING: `getIndividualPerformance` returns one row per player across the tournament's groups** (was one per player and group), and `IndividualPerformanceRow.groupId` is replaced by **`groupIds`**: the player's groups, most games first (ties in encounter order), so `groupIds[0]` is the natural link target. SP, W/D/L, points and the PERF (with its 3-game minimum) are pooled over all the player's games. In team leagues players move between a club's teams in different divisions, and the official list pools them: in Stockholmsserien 2025/2026, Benjamin Lang Sohl played 2 games in division 5 and 3 in division 6 — the SDK gave two rows below the minimum and no PERF; it now gives one row with PERF 2355, as the official list does. Migration: `row.groupId` → `row.groupIds[0]`; a player now has a single row, so `playerId` is a unique key.

### Added

- **`hasIndividualPerformance(tournament)`** — whether the performance list is meaningful: true when at least one group without Schackfyran scoring is rated (`getGroupTimeControl(group).primary !== 'unknown'`). False for unrated tournaments (e.g. Minior-Lag-DM 2025: no rating algorithm, every round unrated), LASK-only and all-Schackfyran ones.

### Fixed

- **A game against a walkover placeholder with an ordinary result now counts in W/D/L and points**, as on the official list (Stockholmsserien 2025/2026: "W.O - Lo Strimling 0 - 1" is a win; "0 - 1 w.o", a walkover result code, still isn't). Such placeholders are never rated or looked up.

### Tests

- The end-to-end fixture adds Stockholmsserien 2025/2026 (3 divisions, 193 compared players, 29 across divisions). Every official row in all 8 events matches on SP, W/D/L, P and PERF. Official rows the API can't reproduce are recorded and asserted absent: registered players with no games (`noGames`) and players in no API game (`notInApi`).

## 0.22.0

### Changed

- **`getPlayerInfoBatch` is bulk-first and takes per-item dates.** It now sends all unique pairs as one `POST /player/list/` (`getPlayerList`) — a single request for clean data, where it used to send one GET per id. That POST fails as a whole (HTTP 500) when any id is unknown to the member register, which is common in junior and school events, so on failure it re-posts in chunks of 25 (4 POSTs in parallel) and fetches the pairs of any chunk that still fails with single GETs (`concurrency` at a time); a network failure on a POST is reported for its pairs without fanning out. New overload `getPlayerInfoBatch(requests: { id, date }[], options?)` looks each player up at its own date; the `(playerIds, date?, options?)` form still works. Pairs are deduplicated, ids ≤ 0 (byes, walkovers) are answered without a request, a single pair is fetched with its GET directly (no POST), and the result always has one item per input, in input order — so the batch is also the way to fetch one player. Verified live: Torsdagskampen HT26 (68 pairs) in 1 request; Skollags-SM 2026 groups with 20–30% school-only ids return every record that exists and report the rest as missing. No size limit was found on the POST (4000 pairs in 1.15 s); chunks are capped at 1000.
- **`BatchItemResult` has a required `status`**, so a caller can tell **found** (`data`, status 200) from **missing** (`data: null`, `error: null`, status 204/404 — no such record) from **error** (`error` set, status 0 / 408 / 5xx — worth retrying). Set by all three batch methods (`getPlayerInfoBatch`, `getTournamentBatch`, `getTournamentFromGroupBatch`).

### Fixed

- **HTTP 204 was reported as a failure.** An empty 204 response (e.g. `getPlayerInfo` for a school-only id) came back as `status: 0` with "Unexpected end of JSON input" — indistinguishable from a network error. It is now `{ status: 204 }` with no data and no error.
- **Batch methods could drop items.** A response with neither data nor error added no item, so results stopped lining up with the input. Every input now yields exactly one item.

## 0.21.0

### Added

- **`getIndividualPerformance(tournament, roundResultsByGroup, playerAt)`** — resultat.schack.se's "Individuella resultat": one row per player and group (`games`, `won`/`drawn`/`lost`, `points`, `ratedGames`, `performance`) across the whole tournament, sorted by performance. Pure — ratings come from the caller's `playerAt(playerId, roundDate)`, so fetching and caching stay with the caller; **`getIndividualPerformanceLookups`** lists the `(playerId, roundDate)` pairs it will ask for, for prefetching. Rules, each verified exactly against the official list:
  - groups with Schackfyran (3/2/1) scoring are left out;
  - SP counts walkovers and byes; W/D/L and points (1/½/0) count only games actually played;
  - performance uses games in rated rounds against rated opponents, each at its round's rating type, pooled for mixed groups, and doesn't need the player's own rating;
  - **no performance below 3 rated games** (`MIN_RATED_GAMES_FOR_PERFORMANCE`) — every official PERF in the reference data rests on ≥ 3 such games and every player with 1–2 has none, on the per-player page too.

  Verified end to end against 7 ordinary events (LASS Snabb-LM, Manhems JKM, LASK Open, Visby KM Blixt, SmSF Snabbschack DM-lag, Hemse ASK, Torsdagskampen HT26 — rapid, standard, blitz, team, mixed): every official row matches on SP, W/D/L, P and PERF, and the order matches. Torsdagskampen's 7 "Grupp 2" players are on the official list but in no API game (the group is missing from the API tournament), so they can't be reproduced.
- **`pnpm perf:fixture --individual-results`** writes the raw inputs and official rows for that test to `__tests__/fixtures/individual-results.json`, leaving the default run's fixture untouched.

## 0.20.1

### Changed

- **`calculatePerformanceRating` now matches member.schack.se exactly.** It looks the rating difference up in FIDE's dp table (Rating Regulations §8.1.1) instead of the log formula, rounds the score percentage half-up to whole percent, and truncates the average opponent rating. The table is FIDE's; the rounding and truncation are what the official site does. Verified against its published PERF for 461 players across 8 events (Skol-SM 2026, LASS Snabb-LM, LASK Open, Manhems JKM, Visby KM Blixt, SmSF Snabbschack DM-lag, Hemse ASK, West Coast Chess Open): the new formula matches all 461 exactly, the old one 64 of the 327 single-type entries. Values move by a few points typically and up to ~60 near 0% / 100% scores (e.g. 10.5/11). Signature, the empty-input `0`, and ±800 at 100% / 0% are unchanged.

### Added

- **`pnpm perf:fixture`** (`scripts/perf-fixture.mjs`) — dev-only, not in CI. Scrapes the official PERF column and derives the matching inputs from the JSON API, writing the frozen fixture `__tests__/fixtures/official-performance.json` that the new offline test checks against, alongside a guard that no value the old formula got right regresses.

## 0.20.0

### Added

- **`getGroupTimeControl(group)`** — the time control a group is rated at, as `{ primary, roundTypes }`. `roundTypes` lists every rated type among the group's rounds, slowest first (more than one means a mixed group, e.g. `['standard', 'rapid']`); `primary` is the single answer: the slowest type present (standard over rapid over blitz, matching how schack.se rates mixed events' final tables), else the group's `rankingAlgorithm` (with `roundTypes` empty), else `'unknown'` (unrated groups, LASK-only algorithms). It never reads `thinkingTime`.
- **`getPlayerRatingForRound(elo, rankingAlgorithm, roundRated?)`** and **`formatPlayerRatingForRound(..., language?)`** — a player's rating for a round: the round's own rated type where it has one, otherwise the group algorithm, strict (no substitute rating). This is the rule the chess app already applies by hand.

### Deprecated

- **`parseTimeControl`**, **`getPlayerRatingForTournament`** and **`formatPlayerRating`** — they decide the rating type by parsing the free-text `thinkingTime`, which is wrong for roughly a third of real groups. A survey of 323 groups active Aug–Oct 2026 found the parser disagreeing with how the rounds are actually rated in 103 of them: empty or terse strings (`''`, `'3+2'`, `'25/5'`) fall back to standard, and increments are ignored (`'60min+30s'` reads as rapid, `'7 min + 5 sek'` as blitz). Skol-SM, for one, has an empty `thinkingTime` and rapid-rated rounds. Use `getGroupTimeControl`, `getPlayerRatingForRound` and `formatPlayerRatingForRound` instead. Behaviour is unchanged; removal comes in a later minor.

## 0.19.0

### Added

- **Loose-team names (`TeamDTO`).** "Loosely-coupled" team tournaments (`teamtournamentPlayerListType === TEAM_TEAMS`, e.g. real team Skol-SM) had no human-readable label: standings rows carried `club: null` and nothing else to render, which the SDK documented as an upstream gap with a "link out to `resultat.schack.se`" stopgap. SSF closed it — `TeamTournamentEndResultDto.team` now carries a `TeamDTO` (`{ id, name }`).

  Verified live on tournament 6649 (Skollags-SM 2026): all four groups, every row has `team` populated with `team.id === contenderId`, `club: null`, and `teamNumber: -1`. `club` and `team` are mutually exclusive — club events (3958, 3190) and older school events that registered schools *as* clubs (3730, 4120, 4123, 3733) all have `club` set and `team: null`. Both halves of that contract are now pinned by live tests.

  This does **not** cover Schackfyran: those tournaments are also `TEAM_TEAMS` but individually paired, and their team-standings endpoint still returns HTTP 500 (verified on group 18056).

- **`getTeamRowName(row)`** — the display name off a standings row, reading whichever of `club` / `team` is set, so callers don't branch.

- **`createStandingsTeamNameFormatter(rows)`** — a team-name formatter built from the standings rows themselves. Unlike `createTeamNameFormatter` it needs no external club-name lookup, since the names now travel on the rows, and it applies the same Roman-numeral rule. It also solves naming for **team round results**, which carry only `homeId`/`awayId` and no names — those ids are the rows' `contenderId`. Unknown ids return `null`, covering the `-100` bye sentinel. Loose teams need no special handling: `teamNumber: -1` with one team per `contenderId` renders bare.

  `createTeamNameFormatter` and `createRoundResultsTeamNameFormatter` are unchanged and remain correct for club events where the caller already has a club-name source.

### Changed

- **API spec refreshed** (`api-specs/ssf-api.json`). Adds `TeamDTO` and `TeamTournamentEndResultDto.team`, removes `TournamentDto.state`, adds the `info` block, and picks up three upstream `operationId` renames (`getTeamRoundResults_1` → `getMemberRoundResults`, `getMemberTeamResults` → `getMemberGames`) plus reworded Swedish summaries. The renamed ids are spec-internal; no SDK method is named after them. `chesstools-api.json` is unchanged.

### Deprecated

- **`TournamentDto.state`** is now `state?: number` and marked `@deprecated`. SSF stopped returning it, so on freshly fetched payloads it is always `undefined` — the previous required `state: number` typing was a lie at runtime. It was unreliable long before that (organizers routinely left it stale), which is why `getTournamentStatus()` has always been date-first and already tolerated its absence; no behaviour changes. The `TournamentState` constants stay exported for consumers decoding older cached payloads.

## 0.18.0

### Added

- **`NO_PLACE`, `isUnplaced()`, `hasStandings()`** — SSF returns `place: 1000` (with `points: 0`) for every player in a group that has not produced results yet. It is a placeholder, not a ranking, so sorting by `place` before play starts just yields the API's arbitrary row order — which is why a not-yet-started group renders unsorted. `hasStandings(results)` says whether placement order is meaningful; `isUnplaced(row)` covers the per-row case (e.g. rendering `-` instead of `1000`).

  Verified all-or-nothing against live SSF: four upcoming groups carried `1000` for every row, while in-progress and finished groups carried real places `1..n` with no `1000` mixed in.

  When `hasStandings()` is `false`, schack.se itself falls back to seeding order — descending by the rating matching the tournament's time control, which `getPlayerRatingForTournament(playerInfo.elo, tournament.thinkingTime)` already returns. Sorting that way reproduces the official start list exactly, unrated players last.

## 0.17.2

### Fixed

- **`TournamentService` date-search docstrings.** `searchUpdatedGroups` documented its date range as matching tournaments that *started* within it; both it and the endpoint it wraps actually filter on when results were last **updated** (SSF: *"grupper med resultat som uppdaterats mellan datum"*). Its `@example` also demonstrated `searchUpdatedTournaments` rather than itself. Separately, both methods pointed at `searchUpdatedTournamentsByTournament()` — a method that has never existed — from `@deprecated` and `@example`, so the documented call would have thrown. Docs only; no behaviour change.
- Documented on `searchUpdatedTournaments` that the window tracks result updates rather than play dates (long-running events surface in any window they are touched) and that the endpoint can return a tournament more than once, so callers should dedupe by id.
- **Dev install on pnpm 11.** `pnpm install` aborted asking for an interactive `pnpm approve-builds`, because pnpm 11 gates esbuild's postinstall and replaced `onlyBuiltDependencies` with `allowBuilds`. `pnpm-workspace.yaml` now declares both keys, so contributors on either pnpm major install without prompting. Affects this repo's own development only — consumers still run no build scripts.

## 0.17.1

### Changed

- **Consumers no longer run build scripts when installing this package.** `dist/` is now committed and the `prepare` script is gone, so a git-tag install unpacks prebuilt output instead of building on the consumer's machine. Installing repos can drop their `onlyBuiltDependencies` entry for `@msvens/schack-se-sdk` and any pnpm version pin that entry forced.

  Background: since pnpm 10.26, building a git-hosted dependency requires an explicit allowlist entry, and the matching rule changed again in 10.34.2 — a bare package name works on ≤ 10.34.1 and fails on ≥ 10.34.2, while a sha-qualified key does the reverse (and would need updating on every release). On pnpm 11 no working configuration exists at all. This is deliberate upstream behaviour (pnpm/pnpm#12856: name-only rules are registry-only and do not approve git artifacts), so it will not be fixed by waiting.

  `prepare` had to go, not just `dist/` get committed: pnpm decides a git package needs to run build scripts purely from whether `prepare` exists, regardless of whether `dist/` is present.

  For contributors: local `pnpm install` no longer builds — run `pnpm build` once after cloning (`pnpm check` also builds). `dist/` is refreshed and staged by `scripts/release.sh` at release time only; feature PRs should not rebuild or commit it. CI smoke-tests the committed `dist/` on tag pushes. See RELEASE.md.

## 0.17.0

### Added

- **`birthYearOf(birthdate)`** — extracts the birth year from an SSF birthdate string (`"2014"` or `"2014-05-01"`), taken from the first four characters (never via `new Date()`, which slips a year for year-only strings in negative-UTC timezones). Returns `number | null`. `chessAge` now derives its birth year from this helper, so the pair shares one implementation.

## 0.16.0

### Added

- **Test-data corpus (`@msvens/schack-se-sdk/corpus`).** A curated, shipped catalogue of real SSF tournaments/groups that illustrate specific data shapes and anomalies (rating chains, `0 - 0` double forfeits, `sex = 2` unrecorded, the senior 59-year-old boundary, …) — a shared resource for the SDK's tests and its consumers. Exposed on a new `./corpus` subpath (not the root, to keep it out of production bundles): `findCorpusEntries(filter)` (by `tags` ANY / `allTags` ALL / `anomaly` / `hasGroupId` / `hasTournamentId`), `getCorpusEntry(id)`, `corpusEntries`, `CORPUS_TAGS`, and the `CorpusEntry` type. It's a catalogue, not a fixture folder — every entry carries an `observed` date since SSF data drifts.
- **`pnpm corpus:verify`** — checks each corpus entry's ids still resolve against live SSF and flags stale `observed` dates (not part of `pnpm check`). See the README "Test-data corpus" section for the query API and how to contribute an entry.

## 0.15.0

### Added

- **Prize categories (interpretation + matching).** New helpers turn a tournament group's raw `prizeCategories` into described rules and match players to them, so consumers no longer re-derive the federation's own encoding (which `type` means ages vs Elo vs age≥60):
  - `PrizeCategoryType` constants (AGE / WOMEN / SENIOR / RATING / SMCLASS), confirmed by schack.se.
  - `isPrizeCategory(c)` — a prize (`usagetype 1`) vs an entry restriction from `registrationCategories`.
  - `parsePrizeCategory(c): PrizeRule` — interpret a raw category (`rating` / `age` / `senior` / `women` / `smclass` / `unknown`).
  - `resolvePrizeMembers(category, results, opts): number[]` — pure matcher over individual standings (no network). Rating bands (fallback ratings count, matching the standings table; unrated eligible only in a 0-start catch-all band), age bands (`chessAge`), senior (age ≥ 60), women (any female — bounds not applied). Verified against resultat.schack.se across the rating/age/women categories of five reference tournaments.
  - `chessAge(birthdate, tournamentYear)` — `tournamentYear − birthYear`, the SSF age convention.
- Known open questions (documented, pending schack.se): the exact senior reference-year rule (the official site can include a player turning 60 the following year), and whether a women's prize with rating bounds ever restricts by rating (no live example exists).

## 0.14.1

### Added

- **`Sex` constants + `SexType`.** Named constants for the `PlayerInfoDto.sex` codes — `Sex.MALE` (0), `Sex.FEMALE` (1), `Sex.UNRECORDED` (2), `Sex.NON_MEMBER` (-1) — so consumers stop scattering magic numbers (e.g. in test fixtures). `MALE`/`FEMALE` are verified against live data; `UNRECORDED`/`NON_MEMBER` are inferred pending confirmation from schack.se — if that confirmation renames them, it will be a deliberate breaking change (surfacing at consumers' call sites, which is intended).

### Removed

- **`SEX_FEMALE`** (introduced in 0.14.0) — redundant with `Sex.FEMALE`. Use `Sex.FEMALE`, or `isFemale(player)` for the check.

## 0.14.0

### Added

- **`isFemale(player)` + `SEX_FEMALE`.** A strict, null-safe helper (`sex === 1`) so consumers stop re-deriving gender from the `sex` field. Deliberately no `isMale`: `0` doubles as the placeholder default consumers use when fabricating a player, so `sex === 0` does not prove male.

### Fixed

- **`PlayerInfoDto.sex` doc corrected and completed.** The JSDoc claimed `1=Male, 2=Female, etc.`; verified against live data the SSF encoding is **`0`=male, `1`=female, `2`=unrecorded (never filled in — common in bulk school-club registrations, a gender mix, **not** female), `-1`=synthetic walkover/"Frirond" row (not a real member)**. Doc-only for the type; the field type is unchanged and the upstream spec only types it as `integer` (no enum), so `api:check` is unaffected. `2` must not be treated as female — use `isFemale`.

## 0.13.1

### Added

- **`GameDisplay.resultCode`.** `gamesToDisplayFormat` now returns the raw result code alongside the pre-formatted `result` string, so consumers can localize the label (e.g. "bye"/"adj") via `parseResultDisplay` instead of being stuck with the baked-in English. Additive — existing fields are unchanged.
- **`gamesToDisplayFormat` `includeWalkovers` option.** A trailing `includeWalkovers` argument (default `false`, so existing behaviour is unchanged) opts walkover games into the display list, rendered as e.g. `"1 - 0 w.o"`. Other non-countable results (postponed, not-set, adjudicated-no-result) are still excluded, and the stats helpers (`calculatePlayerResult`, etc.) remain countable-only — so a consumer can show walkovers in a game-history table while keeping them out of win/draw/loss stats.

## 0.13.0

### Added

- **Structured result parsing.** New `parseResultDisplay(code)` returns a `ParsedResultDisplay` (`{ home, away, kind, pointSystem, informative }`) instead of a display string — scores as numbers (`½` vs `0.5` is the consumer's call), the result's nature as a `ResultKind` (`normal` / `walkover` / `tourist_bye` / `adjudicated` / `postponed` / `none`), and an `informative` flag that is `false` only for `NOT_SET` and unknown codes. `postponed` / `none` carry `null` scores (they are not a result).
- **Row-level resolvers that own the `NOT_SET` rule.** `resolveIndividualResult(row)` prefers the game's code and falls back to the row's `homeResult`/`awayResult` when the code is `NOT_SET`/unknown (treating `0 - 0` there as "not played"), so a legitimately-zero result (e.g. a `NO_WIN_WO` double forfeit) is no longer swallowed. `resolveTeamMatchResult(row)` uses the match score and never reads `games[]` (those are boards). Dispatch by tournament type; a multi-board row passed to the individual resolver returns `kind: 'none'` rather than board 1's result.
- **New predicates** filling gaps that get reinvented by hand: `isAdjudicatedResult`, `isPostponed`, `isResultCodeInformative`. (Reminder: `isWalkoverResultCode` and `isTouristBye` already exist — prefer them over `Math.abs(result) === 2`.)

### Fixed

- **`formatTeamName` no longer drops a lone team's Roman numeral.** A team whose own number is > 1 (e.g. "Helsingborg SA III") kept its numeral only when the club fielded *another* team in the same group; a club's single team in a division was rendered as the bare club name, diverging from resultat.schack.se. The numeral is now shown whenever `teamNumber > 1` **or** the club has multiple teams in the group — a strict superset of the previous rule, so multi-team group separation is unchanged.

## 0.12.0

### Added

- **Request timeouts.** Every service request now aborts if it takes too long, instead of hanging indefinitely on a wedged upstream (e.g. a stalled ChessTools/FIDE scrape). On timeout the call resolves with `{ status: 408, error: "Request timed out after Nms" }` — surfaced through the existing `status` channel (`0` = other transport failure, real codes = HTTP), so a timeout is distinguishable without a try/catch and `error` stays a plain `string` (non-breaking). Configurable at three levels, high→low precedence: per-call (`fide.getPlayer(id, { timeoutMs })`), per-service (`new FideService(baseUrl, timeoutMs)`), and global (`configure({ timeoutMs })`), defaulting to `DEFAULT_TIMEOUT` (10 s). A new `RequestOptions` type is exported and accepted as an optional trailing argument by every service method; batch methods accept it via `BatchOptions`, applying the timeout to each item's request.

## 0.11.2

### Added

- **Team standings now reproduce the full board-by-board tie-break (TB §11.3).** Teams tied on both match points and total board points are no longer left in stable order — `getRoundStandings` now applies the official chain: **inbördes möte (direct encounter) → board points on the first half of the boards → each remaining board individually** (the last board is decided by lots and not reproducible). The head-to-head mini-table is recomputed over each still-tied sub-pool, so multi-way ties (e.g. a three-way head-to-head cycle) resolve correctly. Per-board points are attributed from each match's individual games and validated against the match's board totals as a checksum; the colour convention (home plays White on odd boards) is derived once per group from its decisive matches. Validated against a live corpus of 90 team groups: every modern Allsvenskan event reproduces the official order position-for-position, so groups that were previously downgraded to `estimated` for an unbreakable match+board tie now stay `secondaryBasis: 'exact'`. Legacy events the chain can't reproduce (externally-managed pairing / incomplete board data) are still honestly downgraded by self-verification.

## 0.11.1

### Changed

- **Team standings now self-verify too.** They were always labelled `secondaryBasis: 'exact'` / `estimated: false` on the assumption that match points → board points are structurally the official numbers. That holds for clean modern events, but not for legacy ones with incomplete round data or an older match-point system (e.g. Stockholmsserien 2011/12 scored a win as 1, not 2). `getRoundStandings` now checks the team order against the official table and, when it doesn't match, honestly downgrades the group to `estimated: true` (`secondaryBasis: 'indicative'`) instead of over-claiming `exact`. Clean team events are unaffected (still `exact`). Known limitation: teams tied on *both* match points and board points are ordered by our stable order, not the official board-by-board tie-break (TB §11.3) — those rare cases are flagged `estimated`.

## 0.11.0

### Added

- **Round-robin (Berger) groups now reproduce the official tie-break order**, instead of an indicative Sonneborn-Berger. `getRoundStandings` ranks them by the full SSF order (TB §7.2.1): **inbördes resultat (direct encounter) → Sonneborn-Berger → most wins → most games with black**. Because that leads with a *pairwise* head-to-head rule (not a single number), it uses a dedicated comparator. Validated against six live round-robin groups — all match the official place order position-for-position (vs Sonneborn-Berger alone, which mis-ordered the head-to-head ties). So round-robins now **self-verify to `estimated: false`** where before they stayed `estimated: true`. (`qualityPoints` still reports Sonneborn-Berger as the displayed value.)

### Changed

- Self-verification now flips **only the final/current round** to `verified` / `estimated: false`, not every snapshot. Intermediate rounds are reconstructions with no official table to check against, so they honestly keep `estimated: true` (the QP cut-1 and bye weighting differ round-to-round). Team standings are unaffected — they're `exact` at every round by construction.

## 0.10.0

### BREAKING

- `getRoundStandings(groupId, round)` (the single-round overload) is removed; `getRoundStandings(groupId)` always returns every round's snapshot. For a single round use `result.data?.find(s => s.round === n)`. The method already computed all rounds (and now always fetches the official table to self-verify), so the overload saved nothing.

### Added

- `getRoundStandings` now **self-verifies**: it fetches the official table once and checks whether our reconstructed final-round ordering matches the official `place` order. When it does, the snapshots flip from an estimate to `secondaryBasis: 'verified'` / `estimated: false` — so the flag reflects whether we *actually* matched reality, not a hardcoded assumption, and it adapts automatically if SSF changes a tie-break method over time. Pure upgrade (never downgrades); best-effort (a missing official table leaves the static basis); the extra fetch is skipped when nothing is flagged as an estimate (e.g. team standings, already `exact`). New `SecondaryBasis` value `'verified'`. Note: today this rarely upgrades individual SSF Buchholz, because most groups have players tied on every criterion we compute (cut-1, wins, games-with-black) whom the official table separates only by **drawing of lots** (per the SSF tie-break rules — see README) — i.e. there is genuinely nothing left to reproduce, so we honestly keep `estimated: true`.

### Docs

- README links the official SSF tie-break rules (Tävlingsbestämmelser 2025/26). Those rules confirm the implemented individual formula: `kvalitetspoäng` = Buchholz **Cut-1**, then most wins, then most games with black, then **lots**. (We tried the rulebook's exact fictive-opponent bye rule from §7.2.2; it matched the *stored* tables worse than the simpler approximation, since stored tables vary by era — so byes keep the simpler rule, with self-verification flagging any mismatch.)

## 0.9.1

### Added

- `RoundStandings` now carries `estimated: boolean` and `secondaryBasis: 'exact' | 'official' | 'reproduced' | 'indicative'`. The SDK owns the "is this exact or an estimate?" decision so consumers never reason about tie-break systems: read `snapshot.estimated` to decide whether to show an "estimated standings" note/badge. Derived per group from the system and the data (not from team-vs-individual): team standings are `exact` (`estimated: false`); individual SSF Buchholz is `reproduced` (`estimated: true`, reverse-engineered / pending SSF confirmation); other individual systems are `indicative` (`estimated: true`). A clean round-robin of a confirmed system would become `official` (`estimated: false`) — the round-robin advantage falls out of an unplayed-rounds check, and the "confirmed" set is empty until SSF blesses a system. New exported type `SecondaryBasis`.

## 0.9.0

### Added

- `getRoundStandings` now reproduces the **official `secPoints`** for individual groups using **SSF Buchholz** (`tiebreakSystem === 3`, the common Swiss tie-break): `qualityPoints` becomes `base + wins·0.01 + gamesWithBlack·0.0001`, where `base` is Buchholz-Cut-1, or plain Buchholz when the player has a bye/walkover (the FIDE Art 16.5.1 virtual-opponent rule — the cut is spent on the dummy). Reverse-engineered from live data and validated against two groups: 15816 (2025, 64 players) to within 9.8e-6 with 62/64 ordering, and group 6072 (Linköpingsmästerskapen 2016, SSF's reference torture set with byes) where all 37 players — including all 6 with byes — match the official `secPoints` (that older event returns it rounded to ~0.1). The only residual is a not-yet-decoded sub-1e-5 packed field that separates the very deepest ties. For all other systems the secondary stays the indicative Buchholz/Sonneborn-Berger as before. No public API change.
- Internal `src/utils/tiebreaks.ts`: FIDE base methods (`buchholz`, `buchholzCut1`, `medianBuchholz`, `sonnebornBerger`, each cited to its handbook article) as a clean layer, plus the reverse-engineered SSF decimal-packing layer (`computeSsfSecPoints`) on top — kept separable so a pure-FIDE implementation remains a drop-in alternative.

### Notes

- The SSF packing is reverse-engineered (SSF/Lotta output, not the FIDE spec) and **pending confirmation from SSF**. Once the formula stabilizes across more systems, hand it to SSF to confirm/refute and request the Linköping 2016 autotest dataset.

## 0.8.0

### Added

- `ResultsService.getRoundStandings(groupId)` / `getRoundStandings(groupId, round)` — a best-effort "playback" of how a tournament's standings evolved, returning one snapshot per round (or a single round's). Give it a group ID and nothing else: it derives team-vs-individual from the tournament (`isTeamPairing(type)`, which selects the round-results endpoint) and, for individual events, the secondary metric from the group's `pairingSystemMember` — Sonneborn-Berger for Berger/round-robin (Buchholz is FIDE-invalid there), Buchholz otherwise. No options, no caller-supplied mode. Cumulative primary values reproduce the official column exactly; **team** standings match the official table exactly (match points → board points, verified against live data), while **individual** quality points are *indicative* (see caveat). Each `RoundStandingRow` has `rank`, `points`, `wins`/`draws`/`losses`, `gamesPlayed`; individual rows add `qualityPoints`, team rows add `matchPoints` and `teamNumber`.
- `RoundStandings`, `RoundStandingRow` types.
- `TiebreakSystem` constants (`UNSET` -1, `SSF_BERGER` 1, `BUCHHOLZ` 2, `SSF_BUCHHOLZ` 3, `MEDIAN_BUCHHOLZ` 4, `PROGRESSIVE` 5, `ALLSVENSKAN` 6, `FIDE_BUCHHOLZ_2024` 7) and `getTiebreakSystemName()` for decoding `TournamentClassGroupDto.tiebreakSystem`. `UNSET` (-1) marks imported legacy records whose pairing/ranking was handled outside the SSF member system. Reference/labeling only — the SDK intentionally does not implement the tie-break algorithms (per SSF guidance); the individual `qualityPoints` from `getRoundStandings` are plain Buchholz/Sonneborn-Berger and authoritative only when the group actually uses that metric.
- Caveats: **team** standings reproduce the official table exactly (match points then board points — both keys verified against live data). **Individual** primary points are exact, but the secondary (quality points) is *indicative*: the official per-group method is selected by `TournamentClassGroupDto.tiebreakSystem` (see `TiebreakSystem`), and the SDK does not implement the variants (SSF Buchholz, Median, FIDE Buchholz 2024, …), so a group using one may order point-ties differently than Buchholz/Sonneborn-Berger. Byes/walkovers credit points but add no secondary contribution and are excluded from W/D/L.

## 0.7.0

### Added

- `getTournamentStatus(source, now?)` — derives a trustworthy lifecycle status (`'upcoming' | 'ongoing' | 'finished' | 'unknown'`) for a tournament or group, working around the unreliable `TournamentDto.state` field (organizers frequently leave it stale). Pass a bare `TournamentDto` or a `{ tournament?, group?, roundResults? }` bag; derivation is date-first, group dates take precedence over tournament dates, and a non-empty `roundResults` array proves the event has started. `now` is injectable for tests/SSR.
- `isUpcoming` / `isOngoing` / `isFinished` — convenience predicates over `getTournamentStatus`.
- `TournamentStatus` and `TournamentStatusSource` types.

## 0.6.1

Republish from a non-merge commit to work around pnpm/pacote falling back to git-clone instead of the codeload tarball when the tag points at a merge commit. No code changes vs 0.6.0.

## 0.6.0

### BREAKING

- `isTeamTournament(type)` now returns `true` for Schackfyran (`type === 9`) in addition to Allsvenskan / Svenska Cupen / Yes2Chess. The predicate now answers the *identity* question ("is this fundamentally a team tournament?") rather than the previous *pairing-level* question. If you were using it specifically to detect team-vs-team pairings, switch to the new `isTeamPairing(type)` — that preserves the previous `{2, 6, 8}` set.

### Added

- `isTeamPairing(type)` — returns `true` for `{ALLSVENSKAN, SVENSKA_CUPEN, YES2CHESS}`. The lottning predicate; Schackfyran returns `false` here because pairings are individual.
- `isSchackfyran(type)` — convenience predicate for `type === 9`. Carries the privacy-commitment guidance in its JSDoc so it surfaces at every call site.
- `isSchackfyranLike(type, groupPointSystem)` — pragmatic fallback that also returns `true` when a group uses Schack4an scoring even if the tournament type is something other than `SCHACKFYRAN`. Useful for catching misclassified tournaments.
- `PairingSystem` constants (`BERGER`, `MONRAD`, `NORDIC`, `FIDE_SWISS`, `ARENA`) for decoding `TournamentClassGroupDto.pairingSystemMember`.
- `Schack4anTeamPointSystem` constants (`S4_NORMALIZED`, `NORMAL`, `LEGACY_DEFAULT`). The underlying field is not yet exposed by the public API — these constants are defined in anticipation so consumers have stable names when upstream lands it.

### Docs

- New "Team Tournaments and Schackfyran" section in README covering the identity-vs-pairing distinction, TEAM-TEAM (loose) tournaments, the Schackfyran privacy commitment, and the deferred upstream-blocked items.
- JSDoc clarifications on `TournamentType.SCHACKFYRAN` (privacy commitment) and `TournamentType.SCHOOL_SM` (empirical caveat — `type === 5` is used for individual school championships in practice, not team Skol-SM events).
- JSDoc on `TournamentClassGroupDto.pointSystem` now links to the `PointSystem` constants and calls out the `SCHACK4AN` case.

## 0.5.0

- See git tag `v0.5.0` for prior release notes.
