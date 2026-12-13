import {
  PlayerService,
  ResultsService,
  TournamentService,
  findTournamentGroup,
  getOpponentKind
} from "./chunk-RTAMAEQL.mjs";
import {
  PointSystem,
  RatingAlgorithm,
  TournamentState,
  getPlayerOutcome,
  getPlayerPoints,
  getResultDisplayString,
  isCountableResult,
  isGrandPrix,
  isTouristBye,
  isWalkoverResultCode
} from "./chunk-L5CACHWV.mjs";

// src/utils/ratingHistory.ts
function decimateRatingData(data, maxPoints) {
  if (data.length <= maxPoints || maxPoints < 2) return data;
  const result = [data[0]];
  const step = (data.length - 1) / (maxPoints - 1);
  for (let i = 1; i < maxPoints - 1; i++) {
    result.push(data[Math.round(i * step)]);
  }
  result.push(data[data.length - 1]);
  return result;
}
async function getPlayerRatingHistory(playerId, startMonth, endMonth, maxPoints) {
  const playerService = new PlayerService();
  try {
    const response = await playerService.getPlayerEloHistory(playerId, startMonth, endMonth);
    if (response.status !== 200 || !response.data) {
      return {
        status: response.status,
        error: response.error || "Failed to fetch rating history"
      };
    }
    const dataPoints = response.data.map((history) => ({
      date: formatDateForChart(history.elo.date),
      standard: history.elo.rating || void 0,
      rapid: history.elo.rapidRating || void 0,
      blitz: history.elo.blitzRating || void 0,
      lask: history.lask?.rating || void 0
    }));
    dataPoints.reverse();
    const finalData = maxPoints && maxPoints > 0 && dataPoints.length > maxPoints ? decimateRatingData(dataPoints, maxPoints) : dataPoints;
    return {
      status: 200,
      data: finalData
    };
  } catch (error) {
    return {
      status: 500,
      error: error instanceof Error ? error.message : "Failed to fetch rating history"
    };
  }
}
function formatDateForChart(dateString) {
  return dateString.substring(0, 7);
}

// src/utils/sortingUtils.ts
function sortTournamentEndResultsByPlace(results) {
  return [...results].sort((a, b) => {
    return a.place - b.place;
  });
}
function sortTournamentsByDate(tournaments) {
  return [...tournaments].sort((a, b) => {
    const dateA = new Date(a.end);
    const dateB = new Date(b.end);
    return dateB.getTime() - dateA.getTime();
  });
}

// src/utils/ratingUtils.ts
var RoundRatedType = {
  UNRATED: 0,
  STANDARD: 1,
  RAPID: 2,
  BLITZ: 3
};
function parseTimeControl(thinkingTime) {
  if (!thinkingTime) {
    return "standard";
  }
  const minutesMatch = thinkingTime.match(/(\d+)(?:\+(\d+))?\s*min/i);
  if (!minutesMatch) {
    return "standard";
  }
  const baseMinutes = parseInt(minutesMatch[1], 10);
  const additionalMinutes = minutesMatch[2] ? parseInt(minutesMatch[2], 10) : 0;
  const totalMinutes = baseMinutes + additionalMinutes;
  if (totalMinutes < 10) {
    return "blitz";
  } else if (totalMinutes <= 60) {
    return "rapid";
  } else {
    return "standard";
  }
}
function getPlayerRatingForTournament(elo, thinkingTime) {
  if (!elo) {
    return { rating: null, isFallback: false, ratingType: null };
  }
  const timeControl = parseTimeControl(thinkingTime);
  switch (timeControl) {
    case "standard":
      return {
        rating: elo.rating || null,
        isFallback: false,
        ratingType: elo.rating ? "standard" : null
      };
    case "rapid":
      if (elo.rapidRating) {
        return { rating: elo.rapidRating, isFallback: false, ratingType: "rapid" };
      } else if (elo.rating) {
        return { rating: elo.rating, isFallback: true, ratingType: "standard" };
      }
      return { rating: null, isFallback: false, ratingType: null };
    case "blitz":
      if (elo.blitzRating) {
        return { rating: elo.blitzRating, isFallback: false, ratingType: "blitz" };
      } else if (elo.rating) {
        return { rating: elo.rating, isFallback: true, ratingType: "standard" };
      }
      return { rating: null, isFallback: false, ratingType: null };
  }
}
function formatPlayerRating(elo, thinkingTime) {
  const { rating, isFallback } = getPlayerRatingForTournament(elo, thinkingTime);
  if (rating === null) {
    return "-";
  }
  return `${rating}${isFallback ? " S" : ""}`;
}
function formatRatingWithType(rating, ratingType, language = "sv") {
  if (rating === null) {
    return "-";
  }
  let suffix = "";
  if (ratingType) {
    switch (ratingType) {
      case "standard":
        suffix = "";
        break;
      case "rapid":
        suffix = language === "sv" ? " S" : " R";
        break;
      case "blitz":
        suffix = " B";
        break;
      case "lask":
        suffix = " L";
        break;
    }
  }
  return `${rating}${suffix}`;
}
function isJuniorPlayer(birthdate, gameDate) {
  if (!birthdate) return false;
  try {
    const birth = new Date(birthdate);
    if (isNaN(birth.getTime())) return false;
    const gameYear = gameDate ? typeof gameDate === "number" ? new Date(gameDate).getFullYear() : gameDate.getFullYear() : (/* @__PURE__ */ new Date()).getFullYear();
    const ageAtEndOfYear = gameYear - birth.getFullYear();
    return ageAtEndOfYear <= 18;
  } catch {
    return false;
  }
}
function birthYearOf(birthdate) {
  if (!birthdate) return null;
  const year = Number.parseInt(String(birthdate).slice(0, 4), 10);
  return Number.isFinite(year) ? year : null;
}
function chessAge(birthdate, tournamentYear) {
  const birthYear = birthYearOf(birthdate);
  return birthYear === null ? null : tournamentYear - birthYear;
}
function getKFactorForRating(ratingType, playerRating, playerElo, birthdate, gameDate) {
  if (!ratingType || !playerRating) {
    return 20;
  }
  const storedK = ratingType === "rapid" ? playerElo?.rapidk : ratingType === "blitz" ? playerElo?.blitzK : playerElo?.k;
  if (storedK) {
    return storedK;
  }
  if (birthdate && playerRating < 2300 && isJuniorPlayer(birthdate, gameDate)) {
    return 40;
  }
  return playerRating >= 2400 ? 10 : 20;
}
function getPlayerRatingByAlgorithm(elo, rankingAlgorithm) {
  if (!elo) {
    return { rating: null, isFallback: false, ratingType: null };
  }
  if (!rankingAlgorithm) {
    return { rating: elo.rating || null, isFallback: false, ratingType: elo.rating ? "standard" : null };
  }
  switch (rankingAlgorithm) {
    case RatingAlgorithm.STANDARD_ELO:
      return { rating: elo.rating || null, isFallback: false, ratingType: elo.rating ? "standard" : null };
    case RatingAlgorithm.RAPID_ELO:
      return { rating: elo.rapidRating || null, isFallback: false, ratingType: elo.rapidRating ? "rapid" : null };
    case RatingAlgorithm.BLITZ_ELO:
      return { rating: elo.blitzRating || null, isFallback: false, ratingType: elo.blitzRating ? "blitz" : null };
    case RatingAlgorithm.IF_ELO_THEN_ELO_OTHERWISE_LASK:
      if (elo.rating) {
        return { rating: elo.rating, isFallback: false, ratingType: "standard" };
      }
      return { rating: null, isFallback: false, ratingType: null };
    case RatingAlgorithm.LASK:
      return { rating: null, isFallback: false, ratingType: null };
    case RatingAlgorithm.MAX_ELO_LASK:
      return { rating: elo.rating || null, isFallback: false, ratingType: elo.rating ? "standard" : null };
    case RatingAlgorithm.BLITZ_STANDARD_RAPID_ELO:
      if (elo.blitzRating) {
        return { rating: elo.blitzRating, isFallback: false, ratingType: "blitz" };
      } else if (elo.rating) {
        return { rating: elo.rating, isFallback: true, ratingType: "standard" };
      } else if (elo.rapidRating) {
        return { rating: elo.rapidRating, isFallback: true, ratingType: "rapid" };
      }
      return { rating: null, isFallback: false, ratingType: null };
    case RatingAlgorithm.STANDARD_RAPID_BLITZ_ELO:
      if (elo.rating) {
        return { rating: elo.rating, isFallback: false, ratingType: "standard" };
      } else if (elo.rapidRating) {
        return { rating: elo.rapidRating, isFallback: true, ratingType: "rapid" };
      } else if (elo.blitzRating) {
        return { rating: elo.blitzRating, isFallback: true, ratingType: "blitz" };
      }
      return { rating: null, isFallback: false, ratingType: null };
    case RatingAlgorithm.RAPID_STANDARD_BLITZ_ELO:
      if (elo.rapidRating) {
        return { rating: elo.rapidRating, isFallback: false, ratingType: "rapid" };
      } else if (elo.rating) {
        return { rating: elo.rating, isFallback: true, ratingType: "standard" };
      } else if (elo.blitzRating) {
        return { rating: elo.blitzRating, isFallback: true, ratingType: "blitz" };
      }
      return { rating: null, isFallback: false, ratingType: null };
    case RatingAlgorithm.NO_RATING:
      return { rating: null, isFallback: false, ratingType: null };
    default:
      return { rating: elo.rating || null, isFallback: false, ratingType: elo.rating ? "standard" : null };
  }
}
function getRatingTypeFromRoundRated(rated) {
  switch (rated) {
    case RoundRatedType.STANDARD:
      return "standard";
    case RoundRatedType.RAPID:
      return "rapid";
    case RoundRatedType.BLITZ:
      return "blitz";
    case RoundRatedType.UNRATED:
    default:
      return null;
  }
}
function getPlayerRatingByRoundType(elo, roundRatedType) {
  const ratingType = getRatingTypeFromRoundRated(roundRatedType);
  if (!elo || !ratingType) {
    return { rating: null, isFallback: false, ratingType: null };
  }
  switch (ratingType) {
    case "standard":
      return { rating: elo.rating || null, isFallback: false, ratingType: elo.rating ? "standard" : null };
    case "rapid":
      return { rating: elo.rapidRating || null, isFallback: false, ratingType: elo.rapidRating ? "rapid" : null };
    case "blitz":
      return { rating: elo.blitzRating || null, isFallback: false, ratingType: elo.blitzRating ? "blitz" : null };
    default:
      return { rating: null, isFallback: false, ratingType: null };
  }
}
function getPrimaryRatingType(rankingAlgorithm) {
  switch (rankingAlgorithm) {
    case RatingAlgorithm.STANDARD_ELO:
    case RatingAlgorithm.IF_ELO_THEN_ELO_OTHERWISE_LASK:
    case RatingAlgorithm.MAX_ELO_LASK:
    case RatingAlgorithm.STANDARD_RAPID_BLITZ_ELO:
      return "standard";
    case RatingAlgorithm.RAPID_ELO:
    case RatingAlgorithm.RAPID_STANDARD_BLITZ_ELO:
      return "rapid";
    case RatingAlgorithm.BLITZ_ELO:
    case RatingAlgorithm.BLITZ_STANDARD_RAPID_ELO:
      return "blitz";
    case RatingAlgorithm.LASK:
      return "lask";
    case RatingAlgorithm.NO_RATING:
    default:
      return null;
  }
}
function getPlayerRatingStrict(elo, rankingAlgorithm) {
  if (!elo) return { rating: null, isFallback: false, ratingType: null };
  const ratingType = getPrimaryRatingType(rankingAlgorithm);
  if (!ratingType) return { rating: null, isFallback: false, ratingType: null };
  switch (ratingType) {
    case "standard":
      return { rating: elo.rating || null, isFallback: false, ratingType: elo.rating ? "standard" : null };
    case "rapid":
      return { rating: elo.rapidRating || null, isFallback: false, ratingType: elo.rapidRating ? "rapid" : null };
    case "blitz":
      return { rating: elo.blitzRating || null, isFallback: false, ratingType: elo.blitzRating ? "blitz" : null };
    default:
      return { rating: null, isFallback: false, ratingType: null };
  }
}
function getPlayerRatingForRound(elo, rankingAlgorithm, roundRated, options = {}) {
  const { fallback = false } = options;
  if (roundRated !== void 0 && roundRated !== RoundRatedType.UNRATED) {
    const byRound = getPlayerRatingByRoundType(elo, roundRated);
    if (byRound.rating !== null || !fallback) return byRound;
    const byAlgorithm = getPlayerRatingByAlgorithm(elo, rankingAlgorithm);
    return byAlgorithm.rating !== null ? { ...byAlgorithm, isFallback: true } : byAlgorithm;
  }
  return fallback ? getPlayerRatingByAlgorithm(elo, rankingAlgorithm) : getPlayerRatingStrict(elo, rankingAlgorithm);
}
function formatPlayerRatingForRound(elo, rankingAlgorithm, roundRated, language = "sv", options = {}) {
  const { rating, ratingType } = getPlayerRatingForRound(elo, rankingAlgorithm, roundRated, options);
  return formatRatingWithType(rating, ratingType, language);
}
function getGroupTimeControl(group) {
  const rated = new Set(
    (group.tournamentRounds ?? []).map((round) => getRatingTypeFromRoundRated(round.rated))
  );
  const roundTypes = ["standard", "rapid", "blitz"].filter((type) => rated.has(type));
  if (roundTypes.length > 0) return { primary: roundTypes[0], roundTypes };
  const fromAlgorithm = getPrimaryRatingType(group.rankingAlgorithm);
  const primary = fromAlgorithm === "standard" || fromAlgorithm === "rapid" || fromAlgorithm === "blitz" ? fromAlgorithm : "unknown";
  return { primary, roundTypes };
}
function formatPlayerName(firstName, lastName, title) {
  const fullName = `${firstName} ${lastName}`;
  if (title && title.trim()) {
    return `${title} ${fullName}`;
  }
  return fullName;
}
var Sex = {
  /**
   * Male — but also the value you get from a fabricated/placeholder player, so
   * reading `sex === 0` from arbitrary data does not prove male (there is
   * deliberately no `isMale`; this constant is for constructing/labelling).
   */
  MALE: 0,
  /** Female. Girls-only groups are uniformly this value. */
  FEMALE: 1,
  /**
   * Unrecorded — the field was never filled in (common in bulk school-club
   * registrations); a gender mix, **not** female. Meaning inferred, to be
   * confirmed with schack.se.
   */
  UNRECORDED: 2,
  /**
   * Not a real member — synthetic walkover/"Frirond" row (member id `-100`).
   * Meaning inferred, to be confirmed with schack.se.
   */
  NON_MEMBER: -1
};
function isFemale(player) {
  return player?.sex === Sex.FEMALE;
}

// src/utils/eloCalculations.ts
var RATING_DIFFERENCE_CAP = 400;
var FIDE_PD_TABLE = [
  [3, 50],
  [10, 51],
  [17, 52],
  [25, 53],
  [32, 54],
  [39, 55],
  [46, 56],
  [53, 57],
  [61, 58],
  [68, 59],
  [76, 60],
  [83, 61],
  [91, 62],
  [98, 63],
  [106, 64],
  [113, 65],
  [121, 66],
  [129, 67],
  [137, 68],
  [145, 69],
  [153, 70],
  [162, 71],
  [170, 72],
  [179, 73],
  [188, 74],
  [197, 75],
  [206, 76],
  [215, 77],
  [225, 78],
  [235, 79],
  [245, 80],
  [256, 81],
  [267, 82],
  [278, 83],
  [290, 84],
  [302, 85],
  [315, 86],
  [328, 87],
  [344, 88],
  [357, 89],
  [374, 90],
  [391, 91],
  [411, 92],
  [432, 93],
  [456, 94],
  [484, 95],
  [517, 96],
  [559, 97],
  [619, 98],
  [735, 99]
];
function calculateExpectedScore(playerRating, opponentRating, options = {}) {
  const { capped = true } = options;
  let difference = Math.round(Math.abs(playerRating - opponentRating));
  if (capped) difference = Math.min(difference, RATING_DIFFERENCE_CAP);
  const band = FIDE_PD_TABLE.find(([maxDifference]) => difference <= maxDifference);
  const higher = band ? band[1] : 100;
  return (playerRating >= opponentRating ? higher : 100 - higher) / 100;
}
function calculateRatingChange(playerRating, opponentRating, actualScore, kFactor, options = {}) {
  const expectedScore = calculateExpectedScore(playerRating, opponentRating, options);
  const ratingChange = kFactor * (actualScore - expectedScore);
  return Math.round(ratingChange * 10) / 10;
}
var FIDE_DP_TABLE = [
  0,
  7,
  14,
  21,
  29,
  36,
  43,
  50,
  57,
  65,
  // .50 – .59
  72,
  80,
  87,
  95,
  102,
  110,
  117,
  125,
  133,
  141,
  // .60 – .69
  149,
  158,
  166,
  175,
  184,
  193,
  202,
  211,
  220,
  230,
  // .70 – .79
  240,
  251,
  262,
  273,
  284,
  296,
  309,
  322,
  336,
  351,
  // .80 – .89
  366,
  383,
  401,
  422,
  444,
  470,
  501,
  538,
  589,
  677,
  // .90 – .99
  800
  // 1.00
];
function calculatePerformanceRating(opponentRatings, score) {
  const games = opponentRatings.length;
  if (games === 0) {
    return 0;
  }
  const averageOpponentRating = Math.floor(
    opponentRatings.reduce((sum, rating) => sum + rating, 0) / games
  );
  const percent = Math.min(100, Math.max(0, Math.floor(100 * score / games + 0.5)));
  const dp = percent >= 50 ? FIDE_DP_TABLE[percent - 50] : -FIDE_DP_TABLE[50 - percent];
  return averageOpponentRating + dp;
}
function calculateTournamentStats(matches, playerRating, kFactor) {
  let totalChange = 0;
  const ratedOpponentRatings = [];
  let totalScore = 0;
  for (const match of matches) {
    if (match.opponentRating && match.opponentRating > 0) {
      const change = calculateRatingChange(
        playerRating,
        match.opponentRating,
        match.actualScore,
        kFactor
      );
      totalChange += change;
      ratedOpponentRatings.push(match.opponentRating);
      totalScore += match.actualScore;
    }
  }
  const performanceRating = calculatePerformanceRating(ratedOpponentRatings, totalScore);
  return {
    totalChange: Math.round(totalChange * 10) / 10,
    // Round to 1 decimal
    performanceRating,
    gamesWithRatedOpponents: ratedOpponentRatings.length
  };
}

// src/utils/individualPerformance.ts
var MIN_RATED_GAMES_FOR_PERFORMANCE = 3;
function allGroups(classes) {
  return (classes ?? []).flatMap((c) => [...c.groups ?? [], ...allGroups(c.subClasses)]);
}
function* eligibleGames(tournament, roundResultsByGroup) {
  for (const group of allGroups(tournament.rootClasses)) {
    if (group.pointSystem === PointSystem.SCHACK4AN) continue;
    const rows = roundResultsByGroup.get(group.id);
    if (!rows) continue;
    const ratedByRound = new Map((group.tournamentRounds ?? []).map((r) => [r.roundNumber, r.rated]));
    for (const row of rows) {
      for (const game of row.games ?? []) {
        if (!isCountableResult(game.result)) continue;
        yield {
          group,
          rated: ratedByRound.get(row.roundNr),
          roundDate: row.date,
          whiteId: game.whiteId,
          blackId: game.blackId,
          result: game.result
        };
      }
    }
  }
}
var isPlayed = (g, opponentId) => getOpponentKind(opponentId) !== "bye" && !isWalkoverResultCode(g.result) && !isTouristBye(g.result);
var isRealOpponent = (opponentId) => getOpponentKind(opponentId) === "paired";
var isRatedRound = (g) => g.rated !== RoundRatedType.UNRATED;
function sides(g) {
  const out = [];
  if (g.whiteId > 0) out.push([g.whiteId, g.blackId, true]);
  if (g.blackId > 0) out.push([g.blackId, g.whiteId, false]);
  return out;
}
function getIndividualPerformance(tournament, roundResultsByGroup, playerAt) {
  const rows = /* @__PURE__ */ new Map();
  for (const g of eligibleGames(tournament, roundResultsByGroup)) {
    for (const [self, opponent, isWhite] of sides(g)) {
      let row = rows.get(self);
      if (!row) {
        row = {
          playerId: self,
          games: 0,
          won: 0,
          drawn: 0,
          lost: 0,
          points: 0,
          ratedGames: 0,
          performance: null,
          gamesByGroup: /* @__PURE__ */ new Map(),
          opponentRatings: [],
          ratedScore: 0
        };
        rows.set(self, row);
      }
      row.games++;
      row.gamesByGroup.set(g.group.id, (row.gamesByGroup.get(g.group.id) ?? 0) + 1);
      if (!isPlayed(g, opponent)) continue;
      const outcome = getPlayerOutcome(g.result, isWhite);
      if (outcome === null) continue;
      const score = outcome === "win" ? 1 : outcome === "draw" ? 0.5 : 0;
      if (outcome === "win") row.won++;
      else if (outcome === "draw") row.drawn++;
      else row.lost++;
      row.points += score;
      if (!isRatedRound(g) || !isRealOpponent(opponent)) continue;
      const { rating } = getPlayerRatingForRound(
        playerAt(opponent, g.roundDate)?.elo,
        g.group.rankingAlgorithm,
        g.rated
      );
      if (!rating) continue;
      row.opponentRatings.push(rating);
      row.ratedScore += score;
    }
  }
  const result = [...rows.values()].map(
    ({ gamesByGroup, opponentRatings, ratedScore, ...row }) => ({
      playerId: row.playerId,
      // Stable sort: equal game counts keep encounter order.
      groupIds: [...gamesByGroup.entries()].sort((a, b) => b[1] - a[1]).map(([groupId]) => groupId),
      games: row.games,
      won: row.won,
      drawn: row.drawn,
      lost: row.lost,
      points: row.points,
      ratedGames: opponentRatings.length,
      performance: opponentRatings.length >= MIN_RATED_GAMES_FOR_PERFORMANCE ? calculatePerformanceRating(opponentRatings, ratedScore) : null
    })
  );
  return result.sort((a, b) => {
    if (a.performance === b.performance) return 0;
    if (a.performance === null) return 1;
    if (b.performance === null) return -1;
    return b.performance - a.performance;
  });
}
function getIndividualPerformanceLookups(tournament, roundResultsByGroup) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const g of eligibleGames(tournament, roundResultsByGroup)) {
    if (!isRatedRound(g)) continue;
    for (const [self, opponent] of sides(g)) {
      if (!isPlayed(g, opponent) || !isRealOpponent(opponent)) continue;
      if (getPlayerOutcome(g.result, self === g.whiteId) === null) continue;
      const key = `${opponent}@${g.roundDate}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ playerId: opponent, roundDate: g.roundDate });
    }
  }
  return out;
}
function hasIndividualPerformance(tournament) {
  return allGroups(tournament.rootClasses).some(
    (group) => group.pointSystem !== PointSystem.SCHACK4AN && getGroupTimeControl(group).primary !== "unknown"
  );
}

// src/utils/prizeCategories.ts
var PrizeCategoryType = {
  /** Age band. `start`/`end` are ages (see {@link chessAge}). */
  AGE: 1,
  /** Women's prize ("DAM"). Matched as "is female"; any `start`/`end` bounds
   *  are present in the data but not applied (see resolvePrizeMembers). */
  WOMEN: 2,
  /** Senior/veteran ("VETERAN"). Bounds are ignored; the rule is age ≥ 60. */
  SENIOR: 3,
  /** Rating band ("RANKING"). `start`/`end` are Elo bounds, inclusive. */
  RATING: 4,
  /** SM class ("SM-KLASS"). Only ever seen as a registration restriction. */
  SMCLASS: 5
};
var USAGE_PRIZE = 1;
var SeniorAgeLimit = {
  WOMEN: 60,
  MALE: 60
};
function isPrizeCategory(category) {
  return category.usagetype === USAGE_PRIZE;
}
function parsePrizeCategory(category) {
  switch (category.type) {
    case PrizeCategoryType.RATING:
      return { kind: "rating", min: category.start, max: category.end };
    case PrizeCategoryType.AGE:
      return { kind: "age", minAge: category.start, maxAge: category.end };
    case PrizeCategoryType.SENIOR:
      return { kind: "senior" };
    case PrizeCategoryType.WOMEN:
      return { kind: "women" };
    case PrizeCategoryType.SMCLASS:
      return { kind: "smclass" };
    default:
      return { kind: "unknown", type: category.type };
  }
}
function withinBand(value, min, max) {
  return value != null && value >= min && value <= max;
}
function resolvePrizeMembers(category, results, opts) {
  if (!isPrizeCategory(category)) return [];
  const { tournamentYear, rankingAlgorithm } = opts;
  const rule = parsePrizeCategory(category);
  const ids = [];
  for (const row of results) {
    if (row.contenderId < 0) continue;
    const player = row.playerInfo;
    if (!player) continue;
    const inRatingBand = (min, max) => {
      const rating = getPlayerRatingByAlgorithm(player.elo, rankingAlgorithm).rating;
      return rating == null ? min === 0 : withinBand(rating, min, max);
    };
    let eligible = false;
    switch (rule.kind) {
      case "rating":
        eligible = inRatingBand(rule.min, rule.max);
        break;
      case "age": {
        const age = chessAge(player.birthdate, tournamentYear);
        eligible = withinBand(age, rule.minAge, rule.maxAge);
        break;
      }
      case "senior": {
        const age = chessAge(player.birthdate, tournamentYear);
        const limit = isFemale(player) ? SeniorAgeLimit.WOMEN : SeniorAgeLimit.MALE;
        eligible = age != null && age >= limit;
        break;
      }
      case "women":
        eligible = isFemale(player);
        break;
      case "smclass":
      case "unknown":
        eligible = false;
        break;
    }
    if (eligible) ids.push(row.contenderId);
  }
  return ids;
}

// src/utils/dateUtils.ts
function getMonthStart(timestamp) {
  const d = new Date(timestamp);
  return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
}
function getMonthStartString(timestamp) {
  const d = new Date(timestamp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}
function normalizeEloLookupDate(timestamp) {
  const requestedMonthStart = getMonthStart(timestamp);
  const currentMonthStart = getMonthStart(Date.now());
  if (requestedMonthStart > currentMonthStart) {
    return currentMonthStart;
  }
  return requestedMonthStart;
}
function getPlayerDateCacheKey(playerId, timestamp) {
  const monthStart = getMonthStartString(timestamp);
  return `${playerId}-${monthStart}`;
}
function parseLocalDate(dateStr) {
  const [year, month, day3] = dateStr.split("-").map(Number);
  return new Date(year, month - 1, day3);
}

// src/utils/tournamentStatus.ts
function deriveStatus(input, now) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const todayMs = today.getTime();
  const toMs = (d) => {
    if (!d) return null;
    const parsed = parseLocalDate(d).getTime();
    return Number.isNaN(parsed) ? null : parsed;
  };
  const startMs = toMs(input.start);
  const endMs = toMs(input.end);
  if (input.hasRoundResults) {
    return endMs !== null && todayMs > endMs ? "finished" : "ongoing";
  }
  if (endMs !== null && todayMs > endMs) return "finished";
  if (startMs !== null && todayMs < startMs) return "upcoming";
  if (input.state === TournamentState.REGISTRATION) return "upcoming";
  if (startMs !== null || endMs !== null) return "ongoing";
  if (input.state === TournamentState.STARTED) return "ongoing";
  if (input.state === TournamentState.FINISHED) return "finished";
  return "unknown";
}
var day = (d) => d?.slice(0, 10);
function groupEnd(group, tournament) {
  const start = day(group.start);
  const end = day(group.end);
  if (!start || !end || end >= start) return group.end ?? tournament?.end;
  const lastRound = (group.tournamentRounds ?? []).map((r) => day(r.roundDate)).filter((d) => !!d).sort().pop();
  if (lastRound) return lastRound;
  const tournamentEnd = day(tournament?.end);
  return tournamentEnd && tournamentEnd >= start ? tournamentEnd : null;
}
function normalize(source) {
  const isBag = source != null && ("tournament" in source || "group" in source || "roundResults" in source);
  const bag = isBag ? source : { tournament: source };
  const { tournament, group, roundResults } = bag;
  return {
    start: group?.start ?? tournament?.start,
    end: group ? groupEnd(group, tournament) : tournament?.end,
    state: tournament?.state,
    hasRoundResults: (roundResults?.length ?? 0) > 0
  };
}
function getTournamentStatus(source, now = /* @__PURE__ */ new Date()) {
  return deriveStatus(normalize(source), now);
}
function isUpcoming(source, now) {
  return getTournamentStatus(source, now) === "upcoming";
}
function isOngoing(source, now) {
  return getTournamentStatus(source, now) === "ongoing";
}
function isFinished(source, now) {
  return getTournamentStatus(source, now) === "finished";
}

// src/utils/tournamentPlayDays.ts
var LONG_TOURNAMENT_DAYS = 7;
var day2 = (d) => d?.slice(0, 10);
function addDays(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
function daysIn(range) {
  const out = [];
  for (let d = range.start; d <= range.end; d = addDays(d, 1)) out.push(d);
  return out;
}
var length = (range) => daysIn(range).length;
var inside = (date, range) => range.start <= date && date <= range.end;
function allGroups2(classes) {
  return (classes ?? []).flatMap((c) => [...c.groups ?? [], ...allGroups2(c.subClasses)]);
}
function groupRange(g, tournament) {
  const start = day2(g.start);
  const end = day2(g.end);
  if (!start || !end || start > end) return tournament;
  const clipped = {
    start: start > tournament.start ? start : tournament.start,
    end: end < tournament.end ? end : tournament.end
  };
  return clipped.start <= clipped.end ? clipped : tournament;
}
function getTournamentPlayDays(tournament) {
  const start = day2(tournament.start);
  const end = day2(tournament.end);
  if (!start || !end || start > end) return [];
  const range = { start, end };
  const groups = allGroups2(tournament.rootClasses);
  const ranges = new Map(groups.map((g) => [g, groupRange(g, range)]));
  const covering = (date) => groups.filter((g) => inside(date, ranges.get(g))).map((group) => ({ group, rounds: [] }));
  const marker = (date, kind) => ({
    date,
    groups: covering(date),
    marker: kind
  });
  if (isGrandPrix(tournament.type)) {
    const gp = (date, kind) => ({ date, groups: [], marker: kind });
    return start === end ? [gp(start, "starts")] : [gp(start, "starts"), gp(end, "ends")];
  }
  const played = /* @__PURE__ */ new Map();
  const add = (date, entry) => {
    const list = played.get(date) ?? [];
    list.push(entry);
    played.set(date, list);
  };
  for (const group of groups) {
    const own = ranges.get(group);
    const rounds = (group.tournamentRounds ?? []).filter((r) => {
      const d = day2(r.roundDate);
      return !!d && inside(d, own);
    });
    if (rounds.length > 0) {
      const byDay = /* @__PURE__ */ new Map();
      for (const r of rounds) byDay.set(day2(r.roundDate), [...byDay.get(day2(r.roundDate)) ?? [], r]);
      for (const [date, dayRounds] of byDay) add(date, { group, rounds: dayRounds });
    } else if (length(own) <= LONG_TOURNAMENT_DAYS) {
      for (const date of daysIn(own)) add(date, { group, rounds: [] });
    }
  }
  const long = length(range) > LONG_TOURNAMENT_DAYS;
  if (!long) {
    for (const date of daysIn(range)) if (!played.has(date)) played.set(date, covering(date));
  }
  const days = [...played].map(([date, list]) => ({
    date,
    // Keep the tournament's group order.
    groups: [...list].sort((a, b) => groups.indexOf(a.group) - groups.indexOf(b.group))
  }));
  if (long) {
    if (!played.has(start)) days.push(marker(start, "starts"));
    if (!played.has(end)) days.push(marker(end, "ends"));
  }
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

// src/utils/tournamentsToday.ts
function toLocalIsoDate(d) {
  const pad2 = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
async function getTournamentsToday(options = {}) {
  const { districtId } = options;
  const service = options.service ?? new TournamentService();
  const today = toLocalIsoDate(/* @__PURE__ */ new Date());
  const coming = await service.searchComingTournaments(districtId);
  if (coming.status !== 200 || !coming.data) {
    return { status: coming.status, error: coming.error ?? "Failed to fetch tournaments" };
  }
  const data = [];
  for (const t of coming.data) {
    const playDay = getTournamentPlayDays(t).find((d) => d.date === today);
    if (!playDay) continue;
    data.push({
      ...t,
      groupsToday: playDay.groups,
      ...playDay.marker ? { marker: playDay.marker } : {}
    });
  }
  return { status: 200, data };
}

// src/utils/monthlyRatingEstimate.ts
var MAX_K_TIMES_GAMES = 700;
var LATE_RESULTS_DAYS = 7;
var STANDARD_UNCAPPED_FROM = 2650;
var pad = (n) => String(n).padStart(2, "0");
var toLocalIsoDate2 = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function allGroups3(classes) {
  return (classes ?? []).flatMap((c) => [...c.groups ?? [], ...allGroups3(c.subClasses)]);
}
function roundFide(x) {
  return Math.sign(x) * Math.round(Math.abs(x));
}
var round1 = (x) => Math.round(x * 10) / 10;
var round2 = (x) => Math.round(x * 100) / 100;
async function estimateMonthlyRatingChange(memberId, options = {}) {
  const tournaments = options.tournamentService ?? new TournamentService();
  const results = options.resultsService ?? new ResultsService();
  const players = options.playerService ?? new PlayerService();
  const now = /* @__PURE__ */ new Date();
  const month = options.month ?? `${now.getFullYear()}-${pad(now.getMonth() + 1)}`;
  const parsed = /^(\d{4})-(\d{2})$/.exec(month);
  if (!parsed || Number(parsed[2]) < 1 || Number(parsed[2]) > 12) {
    return { status: 400, error: `Invalid month '${month}', expected YYYY-MM` };
  }
  const listDate = new Date(Number(parsed[1]), Number(parsed[2]) - 1, 1);
  const empty = { status: 200, data: { memberId, month, estimates: [] } };
  if (listDate > now) return empty;
  const searchEnd = new Date(Number(parsed[1]), Number(parsed[2]), LATE_RESULTS_DAYS);
  const [gamesRes, updatedRes] = await Promise.all([
    results.getMemberGames(memberId),
    tournaments.searchUpdatedTournaments(
      `${month}-01T00:00:00`,
      `${toLocalIsoDate2(searchEnd < now ? searchEnd : now)}T23:59:59`
    )
  ]);
  for (const r of [gamesRes, updatedRes]) {
    if (r.status !== 200 || !r.data) {
      return { status: r.status, error: r.error ?? "Failed to fetch games or tournaments" };
    }
  }
  const updatedGroups = /* @__PURE__ */ new Map();
  for (const tournament of updatedRes.data) {
    for (const group of allGroups3(tournament.rootClasses)) updatedGroups.set(group.id, { group, tournament });
  }
  const gamesByGroup = /* @__PURE__ */ new Map();
  for (const game of gamesRes.data) {
    if (!updatedGroups.has(game.groupiD)) continue;
    gamesByGroup.set(game.groupiD, [...gamesByGroup.get(game.groupiD) ?? [], game]);
  }
  const groupIds = [...gamesByGroup.keys()];
  const roundResults = await Promise.all(groupIds.map((id) => results.getTournamentRoundResults(id)));
  const failed = roundResults.find((r) => r.status !== 200 || !r.data);
  if (failed) return { status: failed.status, error: failed.error ?? "Failed to fetch round results" };
  const counted = [];
  groupIds.forEach((groupId, i) => {
    const { group, tournament } = updatedGroups.get(groupId);
    const rows = new Map(roundResults[i].data.map((row) => [row.id, row]));
    const ratedByRound = new Map((group.tournamentRounds ?? []).map((r) => [r.roundNumber, r.rated]));
    for (const game of gamesByGroup.get(groupId)) {
      const row = rows.get(game.tournamentResultID);
      const date = row?.date?.slice(0, 10);
      if (!row || !date?.startsWith(month)) continue;
      const timeControl = getRatingTypeFromRoundRated(ratedByRound.get(row.roundNr));
      if (timeControl !== "standard" && timeControl !== "rapid" && timeControl !== "blitz") continue;
      const isWhite = game.whiteId === memberId;
      const opponentId = isWhite ? game.blackId : game.whiteId;
      if (getOpponentKind(opponentId) !== "paired") continue;
      if (isWalkoverResultCode(game.result) || isTouristBye(game.result)) continue;
      const outcome = getPlayerOutcome(game.result, isWhite);
      if (!outcome) continue;
      counted.push({
        timeControl,
        tournament,
        groupId,
        roundNr: row.roundNr,
        date,
        opponentId,
        score: outcome === "win" ? 1 : outcome === "draw" ? 0.5 : 0
      });
    }
  });
  if (counted.length === 0) return empty;
  const ids = [memberId, ...new Set(counted.map((g) => g.opponentId))];
  const lookups = await players.getPlayerInfoBatch(ids, listDate);
  const lookupFailed = lookups.find((r) => r.error);
  if (lookupFailed) return { status: lookupFailed.status, error: lookupFailed.error };
  const info = /* @__PURE__ */ new Map();
  lookups.forEach((r, i) => r.data && info.set(ids[i], r.data));
  const me = info.get(memberId);
  const ratingIn = (p, tc) => getPlayerRatingByRoundType(p?.elo, { standard: 1, rapid: 2, blitz: 3 }[tc]).rating;
  const estimates = [];
  for (const timeControl of ["standard", "rapid", "blitz"]) {
    const rating = ratingIn(me, timeControl);
    if (!rating) continue;
    const games = counted.filter((g) => g.timeControl === timeControl).map((g) => ({ g, opponentRating: ratingIn(info.get(g.opponentId), timeControl) })).filter((x) => !!x.opponentRating).sort((a, b) => a.g.date.localeCompare(b.g.date) || a.g.groupId - b.g.groupId || a.g.roundNr - b.g.roundNr);
    if (games.length === 0) continue;
    const storedK = getKFactorForRating(timeControl, rating, me?.elo, me?.birthdate, listDate);
    const k = Math.min(storedK, Math.floor(MAX_K_TIMES_GAMES / games.length));
    const capped = !(timeControl === "standard" && rating >= STANDARD_UNCAPPED_FROM);
    const gameList = games.map(({ g, opponentRating }) => {
      const expectedScore2 = calculateExpectedScore(rating, opponentRating, { capped });
      return {
        tournamentId: g.tournament.id,
        tournamentName: g.tournament.name,
        groupId: g.groupId,
        roundNr: g.roundNr,
        date: g.date,
        opponentId: g.opponentId,
        opponentRating,
        score: g.score,
        expectedScore: expectedScore2,
        change: round1(k * (g.score - expectedScore2))
      };
    });
    const score = gameList.reduce((s, g) => s + g.score, 0);
    const expectedScore = round2(gameList.reduce((s, g) => s + g.expectedScore, 0));
    const change = roundFide(k * (score - expectedScore));
    estimates.push({
      timeControl,
      rating,
      k,
      games: gameList.length,
      score,
      expectedScore,
      change,
      estimatedRating: rating + change,
      gameList
    });
  }
  return { status: 200, data: { memberId, month, estimates } };
}

// src/utils/teamFormatting.ts
function toRomanNumeral(num) {
  if (num <= 0 || num > 20) {
    return num.toString();
  }
  const romanNumerals = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"]
  ];
  let result = "";
  let remaining = num;
  for (const [value, numeral] of romanNumerals) {
    while (remaining >= value) {
      result += numeral;
      remaining -= value;
    }
  }
  return result;
}
function countTeamsByClub(results) {
  const teamCounts = /* @__PURE__ */ new Map();
  results.forEach((result) => {
    const existing = teamCounts.get(result.contenderId) || /* @__PURE__ */ new Set();
    existing.add(result.teamNumber);
    teamCounts.set(result.contenderId, existing);
  });
  const counts = /* @__PURE__ */ new Map();
  teamCounts.forEach((teamNumbers, clubId) => {
    counts.set(clubId, teamNumbers.size);
  });
  return counts;
}
function formatTeamName(clubName, teamNumber, clubTeamCount) {
  if (teamNumber > 1 || clubTeamCount > 1) {
    return `${clubName} ${toRomanNumeral(teamNumber)}`;
  }
  return clubName;
}
function createTeamNameFormatter(results, getClubName) {
  const teamCounts = countTeamsByClub(results);
  return (clubId, teamNumber) => {
    const clubName = getClubName(clubId);
    const teamCount = teamCounts.get(clubId) || 1;
    return formatTeamName(clubName, teamNumber, teamCount);
  };
}
function getTeamRowName(row) {
  return row.team?.name ?? row.club?.name ?? null;
}
function createStandingsTeamNameFormatter(rows) {
  const teamCounts = countTeamsByClub([...rows]);
  const names = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const name = getTeamRowName(row);
    if (name !== null && !names.has(row.contenderId)) names.set(row.contenderId, name);
  }
  return (contenderId, teamNumber) => {
    const name = names.get(contenderId);
    if (name === void 0) return null;
    return formatTeamName(name, teamNumber, teamCounts.get(contenderId) ?? 1);
  };
}
function countTeamsFromRoundResults(roundResults) {
  const teamCounts = /* @__PURE__ */ new Map();
  roundResults.forEach((result) => {
    const homeExisting = teamCounts.get(result.homeId) || /* @__PURE__ */ new Set();
    homeExisting.add(result.homeTeamNumber);
    teamCounts.set(result.homeId, homeExisting);
    const awayExisting = teamCounts.get(result.awayId) || /* @__PURE__ */ new Set();
    awayExisting.add(result.awayTeamNumber);
    teamCounts.set(result.awayId, awayExisting);
  });
  const counts = /* @__PURE__ */ new Map();
  teamCounts.forEach((teamNumbers, clubId) => {
    counts.set(clubId, teamNumbers.size);
  });
  return counts;
}
function createRoundResultsTeamNameFormatter(roundResults, getClubName) {
  const teamCounts = countTeamsFromRoundResults(roundResults);
  return (clubId, teamNumber) => {
    const clubName = getClubName(clubId);
    const teamCount = teamCounts.get(clubId) || 1;
    return formatTeamName(clubName, teamNumber, teamCount);
  };
}

// src/utils/opponentStats.ts
function calculatePlayerResult(game, playerId) {
  const isWhite = game.whiteId === playerId;
  return getPlayerOutcome(game.result, isWhite);
}
function calculatePlayerPoints(game, playerId) {
  const isWhite = game.whiteId === playerId;
  return getPlayerPoints(game.result, isWhite);
}
function getGroupRatingType(groupId, tournamentMap) {
  const tournament = tournamentMap.get(groupId);
  if (!tournament) return "standard";
  const groupResult = findTournamentGroup(tournament, groupId);
  if (!groupResult) return "standard";
  const ratingType = getPrimaryRatingType(groupResult.group.rankingAlgorithm);
  if (!ratingType) return "unrated";
  if (ratingType === "lask") return "standard";
  return ratingType;
}
function filterGamesByTimeControl(games, tournamentMap, timeControl) {
  if (timeControl === "all") {
    return games;
  }
  return games.filter((game) => {
    return getGroupRatingType(game.groupiD, tournamentMap) === timeControl;
  });
}
function calculateStatsByColor(games, playerId) {
  const all = { wins: 0, draws: 0, losses: 0 };
  const white = { wins: 0, draws: 0, losses: 0 };
  const black = { wins: 0, draws: 0, losses: 0 };
  games.forEach((game) => {
    const result = calculatePlayerResult(game, playerId);
    if (result === null) return;
    const isWhite = game.whiteId === playerId;
    if (result === "win") all.wins++;
    else if (result === "draw") all.draws++;
    else all.losses++;
    if (isWhite) {
      if (result === "win") white.wins++;
      else if (result === "draw") white.draws++;
      else white.losses++;
    } else {
      if (result === "win") black.wins++;
      else if (result === "draw") black.draws++;
      else black.losses++;
    }
  });
  return { all, white, black };
}
function aggregateOpponentStats(games, playerId, playerMap, tournamentMap) {
  const opponentRecords = /* @__PURE__ */ new Map();
  games.forEach((game) => {
    const opponentId = game.whiteId === playerId ? game.blackId : game.whiteId;
    if (opponentId === -1) return;
    const result = calculatePlayerResult(game, playerId);
    if (result === null) return;
    const record = opponentRecords.get(opponentId) || {
      wins: 0,
      draws: 0,
      losses: 0,
      groupIds: /* @__PURE__ */ new Set()
    };
    if (result === "win") record.wins++;
    else if (result === "draw") record.draws++;
    else record.losses++;
    record.groupIds.add(game.groupiD);
    opponentRecords.set(opponentId, record);
  });
  const stats = [];
  opponentRecords.forEach((record, opponentId) => {
    const opponent = playerMap.get(opponentId);
    const opponentName = opponent ? formatPlayerName(opponent.firstName, opponent.lastName, opponent.elo?.title) : `Unknown Player (${opponentId})`;
    const opponentRating = opponent && opponent.elo ? formatPlayerRatingForRound(opponent.elo, RatingAlgorithm.STANDARD_ELO) : "-";
    const tournaments = Array.from(record.groupIds).map((groupId) => {
      const tournament = tournamentMap.get(groupId);
      return {
        groupId,
        tournamentId: tournament?.id || 0,
        name: tournament?.name || `Group ${groupId}`,
        timeControl: getGroupRatingType(groupId, tournamentMap)
      };
    });
    stats.push({
      opponentId,
      opponentName,
      opponentRating,
      wins: record.wins,
      draws: record.draws,
      losses: record.losses,
      totalGames: record.wins + record.draws + record.losses,
      tournamentCount: record.groupIds.size,
      tournaments
    });
  });
  return stats;
}
function sortOpponentStats(stats, sortBy) {
  const sorted = [...stats];
  switch (sortBy) {
    case "games":
      sorted.sort((a, b) => b.totalGames - a.totalGames);
      break;
    case "name":
      sorted.sort((a, b) => a.opponentName.localeCompare(b.opponentName));
      break;
    case "winRate":
      sorted.sort((a, b) => {
        const aRate = a.totalGames > 0 ? a.wins / a.totalGames : 0;
        const bRate = b.totalGames > 0 ? b.wins / b.totalGames : 0;
        return bRate - aRate;
      });
      break;
  }
  return sorted;
}
function formatGameResult(result) {
  return getResultDisplayString(result);
}
function gamesToDisplayFormat(games, playerId, playerMap, tournamentMap, currentPlayerName, playersLoading = false, retrievingText = "Retrieving", unknownText = "Unknown", includeWalkovers = false) {
  const displayGames = [];
  games.forEach((game) => {
    if (isWalkoverResultCode(game.result)) {
      if (!includeWalkovers) return;
    } else if (!isCountableResult(game.result)) {
      return;
    }
    if (game.whiteId < 0 || game.blackId < 0) return;
    const whitePlayer = game.whiteId === playerId ? null : playerMap.get(game.whiteId);
    const blackPlayer = game.blackId === playerId ? null : playerMap.get(game.blackId);
    const whiteName = game.whiteId === playerId ? currentPlayerName : whitePlayer ? formatPlayerName(whitePlayer.firstName, whitePlayer.lastName, whitePlayer.elo?.title) : playersLoading ? `${retrievingText} (${game.whiteId})` : `${unknownText} (${game.whiteId})`;
    const blackName = game.blackId === playerId ? currentPlayerName : blackPlayer ? formatPlayerName(blackPlayer.firstName, blackPlayer.lastName, blackPlayer.elo?.title) : playersLoading ? `${retrievingText} (${game.blackId})` : `${unknownText} (${game.blackId})`;
    const tournament = tournamentMap.get(game.groupiD);
    displayGames.push({
      gameId: game.id,
      whiteId: game.whiteId,
      whiteName,
      blackId: game.blackId,
      blackName,
      result: formatGameResult(game.result),
      resultCode: game.result,
      groupId: game.groupiD,
      tournamentId: tournament?.id || 0,
      tournamentName: tournament?.name || `Group ${game.groupiD}`
    });
  });
  return displayGames.reverse();
}

export {
  decimateRatingData,
  getPlayerRatingHistory,
  sortTournamentEndResultsByPlace,
  sortTournamentsByDate,
  RoundRatedType,
  parseTimeControl,
  getPlayerRatingForTournament,
  formatPlayerRating,
  formatRatingWithType,
  isJuniorPlayer,
  birthYearOf,
  chessAge,
  getKFactorForRating,
  getPlayerRatingByAlgorithm,
  getRatingTypeFromRoundRated,
  getPlayerRatingByRoundType,
  getPrimaryRatingType,
  getPlayerRatingStrict,
  getPlayerRatingForRound,
  formatPlayerRatingForRound,
  getGroupTimeControl,
  formatPlayerName,
  Sex,
  isFemale,
  RATING_DIFFERENCE_CAP,
  calculateExpectedScore,
  calculateRatingChange,
  calculatePerformanceRating,
  calculateTournamentStats,
  MIN_RATED_GAMES_FOR_PERFORMANCE,
  getIndividualPerformance,
  getIndividualPerformanceLookups,
  hasIndividualPerformance,
  PrizeCategoryType,
  isPrizeCategory,
  parsePrizeCategory,
  resolvePrizeMembers,
  getMonthStart,
  getMonthStartString,
  normalizeEloLookupDate,
  getPlayerDateCacheKey,
  parseLocalDate,
  getTournamentStatus,
  isUpcoming,
  isOngoing,
  isFinished,
  LONG_TOURNAMENT_DAYS,
  getTournamentPlayDays,
  getTournamentsToday,
  estimateMonthlyRatingChange,
  toRomanNumeral,
  countTeamsByClub,
  formatTeamName,
  createTeamNameFormatter,
  getTeamRowName,
  createStandingsTeamNameFormatter,
  countTeamsFromRoundResults,
  createRoundResultsTeamNameFormatter,
  calculatePlayerResult,
  calculatePlayerPoints,
  filterGamesByTimeControl,
  calculateStatsByColor,
  aggregateOpponentStats,
  sortOpponentStats,
  gamesToDisplayFormat
};
