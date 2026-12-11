import gameStats from "@/data/gameStats.json";

export type HeatPoint = {
  x: number;
  y: number;
  /** Highlighted on the pitch — a finishing chance. */
  marked?: boolean;
  /** The chance ended in an actual shot — drawn with a distinct border. */
  shot?: boolean;
  /** Clip for a marked touch — makes the marker clickable. */
  videoLink?: string;
};

export function markedCount(points: HeatPoint[]): number {
  return points.filter((point) => point.marked).length;
}

export function shotCount(points: HeatPoint[]): number {
  return points.filter((point) => point.shot).length;
}


/** Touches in the last third of the pitch (x from two thirds of the 120-wide field). */
export function finalThirdCount(points: HeatPoint[]): number {
  return points.filter((point) => point.x >= 80).length;
}

export type Heatmap = {
  firstHalf: HeatPoint[];
  secondHalf: HeatPoint[];
  /** Optional annotation rendered under the heatmap (e.g. position change). */
  note?: string;
  /** Index in secondHalf where the late phase starts (enables the extra heatmap mode). */
  lateFrom?: number;
  lateLabel?: string;
};

export type OffensiveScanning = {
  passesReceived: number;
  noOffensiveScanning: number;
  videoLink: string;
};

export type BetweenLinesPassing = {
  passes: number;
  betweenLines: number;
  wrong: number;
  videoLink: string;
  /** Clip of the between-the-lines passes only. */
  betweenLinesVideoLink?: string;
  /** Aggregates: one between-the-lines clip per match. */
  betweenLinesClips?: MatchVideo[];
};

export function betweenLinesClipList(passing: BetweenLinesPassing): MatchVideo[] {
  if (passing.betweenLinesClips?.length) return passing.betweenLinesClips;
  const url = passing.betweenLinesVideoLink?.trim();
  return url ? [{ label: "Between the lines", url }] : [];
}

export type EnteringBox = {
  total: number;
  inOrganization: number;
  inTransition: number;
  organizationRightWing: number;
};

export type MatchVideo = {
  label: string;
  url: string;
};

export type MatchKind = "session" | "season";

export type MatchStats = {
  id: string;
  kind?: MatchKind;
  label: string;
  shortLabel: string;
  logo: string;
  /** Minutes played, when shorter than a full match. */
  minutes?: number;
  /** Tournament or event the match belongs to. */
  event?: string;
  offensiveScanning?: OffensiveScanning;
  betweenLinesPassing: BetweenLinesPassing;
  enteringBox: EnteringBox;
  heatmap?: Heatmap;
  videos?: MatchVideo[];
  /** Set on season aggregate — number of matches rolled up. */
  games?: number;
  /** Season numbers divided by the games played. */
  perGame?: boolean;
  /** Numbers projected to a full match (per-90). */
  projected?: boolean;
};

export type StatsReport = {
  meta: {
    title: string;
    subtitle: string;
    session: string;
  };
  player: {
    name: string;
    club: string;
    clubLogo: string;
    photo: string;
  };
  matches: MatchStats[];
};

export type GameStats = {
  meta: StatsReport["meta"] & { fileSlug: string };
  player: StatsReport["player"];
  opponentLogo: string;
  offensiveScanning?: OffensiveScanning;
  betweenLinesPassing: BetweenLinesPassing;
  enteringBox: EnteringBox;
  heatmap?: Heatmap;
  videos?: MatchVideo[];
  games?: number;
};

export function clipUrl(videos: MatchVideo[] | undefined, ...aliases: string[]): string | undefined {
  if (!videos?.length) return undefined;
  const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const keys = new Set(aliases.map(normalize));
  return videos.find((video) => keys.has(normalize(video.label)))?.url;
}

export function matchVideoClip(
  match: MatchStats,
  scope: "scanning" | "passing",
  ...aliases: string[]
): string | undefined {
  const fromList = clipUrl(match.videos, ...aliases)?.trim();
  if (fromList) return fromList;
  const fallback = scope === "scanning" ? match.offensiveScanning?.videoLink ?? "" : match.betweenLinesPassing.videoLink;
  const trimmed = fallback.trim();
  return trimmed || undefined;
}

export function getStatsReport(): StatsReport {
  return gameStats as StatsReport;
}

/** Average per recorded game, with one decimal when it is not a whole number. */
export function perGame(total: number, games: number): string {
  const value = games > 0 ? total / games : 0;
  const rounded = Math.round(value * 10) / 10;
  return rounded.toFixed(1).replace(/\.0$/, "");
}

export function seasonMatch(matches: MatchStats[]): MatchStats {
  const games = matches.length;
  // Only aggregate scanning when every match recorded it — partial sums would mislead.
  const everyMatchHasScanning = matches.every((match) => match.offensiveScanning);

  return {
    id: "season",
    kind: "season",
    label: "Season totals",
    shortLabel: "Season",
    logo: "",
    games,
    offensiveScanning: everyMatchHasScanning
      ? {
          passesReceived: matches.reduce((sum, match) => sum + (match.offensiveScanning?.passesReceived ?? 0), 0),
          noOffensiveScanning: matches.reduce((sum, match) => sum + (match.offensiveScanning?.noOffensiveScanning ?? 0), 0),
          videoLink: "",
        }
      : undefined,
    betweenLinesPassing: {
      passes: matches.reduce((sum, match) => sum + match.betweenLinesPassing.passes, 0),
      betweenLines: matches.reduce((sum, match) => sum + match.betweenLinesPassing.betweenLines, 0),
      wrong: matches.reduce((sum, match) => sum + match.betweenLinesPassing.wrong, 0),
      videoLink: "",
      betweenLinesClips: matches
        .filter((match) => match.betweenLinesPassing.betweenLinesVideoLink?.trim())
        .map((match) => ({ label: match.shortLabel, url: match.betweenLinesPassing.betweenLinesVideoLink!.trim() })),
    },
    enteringBox: {
      total: matches.reduce((sum, match) => sum + match.enteringBox.total, 0),
      inOrganization: matches.reduce((sum, match) => sum + match.enteringBox.inOrganization, 0),
      inTransition: matches.reduce((sum, match) => sum + match.enteringBox.inTransition, 0),
      organizationRightWing: matches.reduce((sum, match) => sum + match.enteringBox.organizationRightWing, 0),
    },
    heatmap: (() => {
      const firstHalf = matches.flatMap((match) => match.heatmap?.firstHalf ?? []);
      const secondHalf = matches.flatMap((match) => match.heatmap?.secondHalf ?? []);
      return firstHalf.length + secondHalf.length > 0 ? { firstHalf, secondHalf } : undefined;
    })(),
  };
}

/** Whole numbers stay as they are; averages show one decimal. */
export function formatCount(value: number): string {
  if (Number.isInteger(value)) return String(value);
  return (Math.round(value * 10) / 10).toFixed(1).replace(/\.0$/, "");
}

function scaleNumbers<T>(value: T, factor: number, round = false): T {
  if (typeof value === "number") return (round ? Math.round(value * factor) : value * factor) as T;
  if (Array.isArray(value)) {
    return value.map((item) => scaleNumbers(item, factor, round)) as T;
  }
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, scaleNumbers(item, factor, round)]),
  ) as T;
}

/** Match numbers projected to a full game, based on the minutes actually played. */
export function projectedMatch(match: MatchStats, targetMinutes = 90): MatchStats {
  const factor = (match.minutes ?? targetMinutes) > 0 ? targetMinutes / (match.minutes ?? targetMinutes) : 1;

  return {
    ...match,
    offensiveScanning: match.offensiveScanning ? scaleNumbers(match.offensiveScanning, factor, true) : undefined,
    betweenLinesPassing: scaleNumbers(match.betweenLinesPassing, factor, true),
    enteringBox: scaleNumbers(match.enteringBox, factor, true),
    projected: true,
  };
}

/** Season match with every absolute number divided by the games played. Shares stay the same. */
export function perGameMatch(season: MatchStats): MatchStats {
  const games = season.games ?? 0;
  const factor = games > 0 ? 1 / games : 0;

  return {
    ...season,
    label: "Season · Per game",
    offensiveScanning: season.offensiveScanning ? scaleNumbers(season.offensiveScanning, factor) : undefined,
    betweenLinesPassing: scaleNumbers(season.betweenLinesPassing, factor),
    enteringBox: scaleNumbers(season.enteringBox, factor),
    perGame: true,
  };
}

export function toGameStats(report: StatsReport, match: MatchStats): GameStats {
  return {
    meta: {
      ...report.meta,
      subtitle: match.label,
      fileSlug: `${report.meta.session}-${match.id}${match.perGame ? "-per-game" : ""}`,
    },
    player: report.player,
    opponentLogo: match.logo,
    offensiveScanning: match.offensiveScanning,
    betweenLinesPassing: match.betweenLinesPassing,
    enteringBox: match.enteringBox,
    heatmap: match.heatmap,
    videos: match.videos,
    games: match.games,
  };
}

export type ProgressPoint = {
  id: string;
  label: string;
  shortLabel: string;
  logo: string;
  quantity: number;
  /** Success rate in percent (0-100). */
  quality?: number;
  qualityDetail?: string;
  minutes?: number;
  event?: string;
};

export type ProgressMetric = {
  id: string;
  title: string;
  phase: "build-up" | "defensive";
  quantityLabel: string;
  qualityLabel?: string;
  points: ProgressPoint[];
};

/** Metrics tracked in every match, ready for match-by-match trend charts. */
export function progressMetrics(matches: MatchStats[]): ProgressMetric[] {
  const base = (match: MatchStats) => ({
    id: match.id,
    label: match.label,
    shortLabel: match.shortLabel,
    logo: match.logo,
    minutes: match.minutes,
    event: match.event,
  });
  const rate = (good: number, total: number) => (total > 0 ? (good / total) * 100 : 0);
  // Scanning is only charted when every match recorded it — gaps would chart as misleading zeros.
  const everyMatchHasScanning = matches.every((match) => match.offensiveScanning);

  const metrics: (ProgressMetric | null)[] = [
    everyMatchHasScanning
      ? {
          id: "scanning",
          title: "Offensive Scanning",
          phase: "build-up",
          quantityLabel: "Passes received",
          qualityLabel: "With scanning",
          points: matches.map((match) => {
            const scanning = match.offensiveScanning ?? { passesReceived: 0, noOffensiveScanning: 0 };
            const scanned = scanning.passesReceived - scanning.noOffensiveScanning;
            return {
              ...base(match),
              quantity: scanning.passesReceived,
              quality: rate(scanned, scanning.passesReceived),
              qualityDetail: `${scanned} of ${scanning.passesReceived} with scanning`,
            };
          }),
        }
      : null,
    {
      id: "between-lines",
      title: "Between-Lines Passing",
      phase: "build-up",
      quantityLabel: "Passes",
      qualityLabel: "Between lines",
      points: matches.map((match) => ({
        ...base(match),
        quantity: match.betweenLinesPassing.passes,
        quality: rate(match.betweenLinesPassing.betweenLines, match.betweenLinesPassing.passes),
        qualityDetail: `${match.betweenLinesPassing.betweenLines} of ${match.betweenLinesPassing.passes} between lines`,
      })),
    },
    {
      id: "entering-box",
      title: "Entering the Box",
      phase: "build-up",
      quantityLabel: "Entries",
      points: matches.map((match) => ({ ...base(match), quantity: match.enteringBox.total })),
    },
  ];

  return metrics.filter((metric): metric is ProgressMetric => metric !== null);
}
