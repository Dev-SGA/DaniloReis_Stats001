"use client";

import { useEffect, useMemo, useState } from "react";
import { AthleteProfileCard } from "@/components/AthleteProfileCard";
import { ExportPdfButton } from "@/components/ExportPdfButton";
import { ClipAnchor, ClipLegendLabel, ClipMetricTitle } from "@/components/ClipUi";
import { CountLine } from "@/components/CountLine";
import { VideoLinksProvider } from "@/components/VideoLinksContext";
import { MetricFlow } from "@/components/MetricFlow";
import { SgaBrand } from "@/components/SgaBrand";
import { SgaCornerBrand } from "@/components/SgaCornerBrand";
import { TopicsBoard, type Topic } from "@/components/TopicsBoard";
import { HeatmapBoard } from "@/components/HeatmapBoard";
import { ProgressView } from "@/components/ProgressView";
import { BRAND } from "@/lib/brand";
import {
  formatCount,
  matchVideoClip,
  perGameMatch,
  projectedMatch,
  seasonMatch,
  toGameStats,
  type MatchStats,
  type StatsReport,
  betweenLinesClipList,
  type BetweenLinesPassing,
  type MatchVideo,
} from "@/lib/stats";

type GameStatsReportProps = {
  report: StatsReport;
};

type BarTone = "accent" | "positive" | "negative" | "warn" | "muted";

function percent(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

function SplitMeter({
  title,
  primary,
  secondary,
  primaryLabel,
  secondaryLabel,
  primaryTone,
  secondaryTone,
  headline,
  primaryHref,
  secondaryHref,
  games,
  countUnit,
}: {
  title: string;
  primary: number;
  secondary: number;
  primaryLabel: string;
  secondaryLabel: string;
  primaryTone: BarTone;
  secondaryTone: BarTone;
  headline: string;
  primaryHref?: string;
  secondaryHref?: string;
  games?: number;
  countUnit?: string;
}) {
  const total = primary + secondary;
  const primaryPct = percent(primary, total);

  return (
    <div className="metric-card">
      <h3 className="metric-card__title">{title}</h3>
      {games && countUnit ? <CountLine value={total} unit={countUnit} className="metric-card__count-line--meter" /> : null}
      <p className="metric-card__headline">{headline}</p>
      <div className="meter" role="img" aria-label={`${primaryLabel}: ${primary}. ${secondaryLabel}: ${secondary}.`}>
        <span className={`meter__seg meter__seg--${primaryTone}`} style={{ width: `${primaryPct}%` }} />
        <span className={`meter__seg meter__seg--${secondaryTone}`} style={{ width: `${100 - primaryPct}%` }} />
      </div>
      <ul className="legend">
        <li>
          <span className={`legend__dot legend__dot--${primaryTone}`} />
          <ClipLegendLabel label={primaryLabel} href={primaryHref} />
          {primaryHref ? (
            <ClipAnchor href={primaryHref} className="legend__clip-stat" ariaLabel={`Open video: ${primaryLabel}`}>
              {formatCount(primary)} · {primaryPct}%
            </ClipAnchor>
          ) : (
            <strong>
              {formatCount(primary)} · {primaryPct}%
            </strong>
          )}
        </li>
        <li>
          <span className={`legend__dot legend__dot--${secondaryTone}`} />
          <ClipLegendLabel label={secondaryLabel} href={secondaryHref} />
          {secondaryHref ? (
            <ClipAnchor href={secondaryHref} className="legend__clip-stat" ariaLabel={`Open video: ${secondaryLabel}`}>
              {formatCount(secondary)} · {percent(secondary, total)}%
            </ClipAnchor>
          ) : (
            <strong>
              {formatCount(secondary)} · {percent(secondary, total)}%
            </strong>
          )}
        </li>
      </ul>
    </div>
  );
}

type SeasonMode = "total" | "perGame";

function SeasonModeToggle({ mode, onChange }: { mode: SeasonMode; onChange: (mode: SeasonMode) => void }) {
  const items: { id: SeasonMode; label: string }[] = [
    { id: "total", label: "Total" },
    { id: "perGame", label: "Per game" },
  ];

  return (
    <div className="match-nav__pills season-mode" role="group" aria-label="Season numbers">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`match-nav__pill${item.id === mode ? " is-active" : ""}`}
          aria-pressed={item.id === mode}
          onClick={() => onChange(item.id)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

function MatchSwitcher({
  matches,
  activeId,
  onChange,
  children,
}: {
  matches: MatchStats[];
  activeId: string;
  onChange: (id: string) => void;
  children?: React.ReactNode;
}) {
  const index = matches.findIndex((match) => match.id === activeId);
  const groups = matches.reduce<{ event?: string; items: MatchStats[] }[]>((acc, match) => {
    const last = acc[acc.length - 1];
    if (last && match.event && last.event === match.event) last.items.push(match);
    else acc.push({ event: match.event, items: [match] });
    return acc;
  }, []);
  const renderPill = (match: MatchStats) => (
    <button
      key={match.id}
      type="button"
      className={`match-nav__pill${match.id === activeId ? " is-active" : ""}`}
      aria-pressed={match.id === activeId}
      onClick={() => onChange(match.id)}
    >
      {match.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={match.logo} alt="" className="club-logo club-logo--pill" />
      ) : null}
      {match.shortLabel}
    </button>
  );

  return (
    <div className="match-nav">
      <div className="match-nav__session" role="group" aria-label="Matches">
        <button
          type="button"
          className="match-nav__arrow"
          onClick={() => onChange(matches[index - 1].id)}
          disabled={index <= 0}
          aria-label="Previous match"
        >
          <span aria-hidden="true">‹</span>
        </button>
        <div className="match-nav__pills">
          {groups.map((group) =>
            group.event ? (
              <span key={group.items[0].id} className="match-nav__event" role="group" aria-label={`${group.event} matches`}>
                <span className="match-nav__event-tag">{group.event}</span>
                {group.items.map(renderPill)}
              </span>
            ) : (
              group.items.map(renderPill)
            ),
          )}
        </div>
        <button
          type="button"
          className="match-nav__arrow"
          onClick={() => onChange(matches[index + 1].id)}
          disabled={index < 0 || index === matches.length - 1}
          aria-label="Next match"
        >
          <span aria-hidden="true">›</span>
        </button>
      </div>
      {children}
    </div>
  );
}

function ClipChips({ clips, label }: { clips: MatchVideo[]; label: string }) {
  if (clips.length < 2) return null;
  return (
    <div className="clip-chips" aria-label={`${label} clips`}>
      {clips.map((clip) => (
        <a key={clip.url} className="clip-chip" href={clip.url} target="_blank" rel="noreferrer" aria-label={`Open video: ${label} vs ${clip.label}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/play-icon.png" alt="" className="play-icon" width={12} height={12} />
          {clip.label}
        </a>
      ))}
    </div>
  );
}

function PassingBreakdown({
  passing,
  passingClip,
  games,
  caption,
}: {
  passing: BetweenLinesPassing;
  passingClip?: string;
  games?: number;
  caption: string;
}) {
  const { passes, betweenLines, wrong } = passing;
  const completed = passes - wrong;
  const btlClips = betweenLinesClipList(passing);
  const btlClip = btlClips.length === 1 ? btlClips[0].url : undefined;
  const completedPct = percent(completed, passes);
  const btlOfCompleted = percent(betweenLines, completed);

  return (
    <div className="pass-board">
      <div className="pass-board__cards">
        <div className="metric-card metric-card--hero pass-card pass-card--total">
          <ClipMetricTitle label="Passes" href={passingClip} />
          {games ? (
            <CountLine value={passes} unit="passes" size="hero" />
          ) : (
            <ClipAnchor href={passingClip} className="metric-card__value clip-link--value" ariaLabel="Open video: Passing">
              {formatCount(passes)}
            </ClipAnchor>
          )}
          <p className="metric-card__caption">{caption}</p>
        </div>
        <div className="pass-board__pair">
          <div className="metric-card pass-card pass-card--btl">
            <h3 className="metric-card__title">
              <ClipAnchor href={btlClip} ariaLabel="Open video: Passes between the lines">
                Between the lines
                {btlClips.length ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src="/brand/play-icon.png" alt="" className="play-icon" width={14} height={14} />
                ) : null}
              </ClipAnchor>
            </h3>
            <ClipAnchor href={btlClip} className="metric-card__value clip-link--value" ariaLabel="Open video: Passes between the lines">
              {formatCount(betweenLines)}
            </ClipAnchor>
            <span className="metric-card__pct">{percent(betweenLines, passes)}% of passes</span>
            <ClipChips clips={btlClips} label="Passes between the lines" />
          </div>
          <div className="metric-card pass-card pass-card--wrong">
            <ClipMetricTitle label="Inaccurate" href={passingClip} />
            <span className="metric-card__value">{formatCount(wrong)}</span>
            <span className="metric-card__pct">{percent(wrong, passes)}% of passes</span>
          </div>
        </div>
      </div>

      <div className="metric-card pass-accuracy">
        <div className="pass-accuracy__head">
          <h3 className="metric-card__title">Pass accuracy</h3>
          <span className="pass-accuracy__rate">{completedPct}%</span>
        </div>
        <p className="pass-accuracy__sub">
          {formatCount(completed)} of {formatCount(passes)} passes completed
        </p>
        <div className="meter" role="img" aria-label={`Completed: ${completed}. Inaccurate: ${wrong}.`}>
          <span className="meter__seg meter__seg--positive" style={{ width: `${completedPct}%` }} />
          <span className="meter__seg meter__seg--warn" style={{ width: `${100 - completedPct}%` }} />
        </div>
        <div className="pass-accuracy__nest" style={{ width: `${completedPct}%` }} aria-hidden="true">
          <span className="pass-accuracy__nest-fill" style={{ width: `${btlOfCompleted}%` }} />
        </div>
        <ul className="legend pass-legend">
          <li>
            <span className="legend__dot legend__dot--positive" />
            <span className="legend__label">Completed</span>
            <strong>
              {formatCount(completed)} · {completedPct}%
            </strong>
          </li>
          <li className="pass-legend__child">
            <span className="pass-legend__branch" aria-hidden="true" />
            <span className="legend__dot pass-legend__dot--btl" />
            <ClipLegendLabel label="Between the lines" href={btlClip} />
            <span className="pass-legend__value">
              {formatCount(betweenLines)} · {btlOfCompleted}%
            </span>
          </li>
          <li>
            <span className="legend__dot legend__dot--warn" />
            <ClipLegendLabel label="Inaccurate" href={passingClip} />
            <strong>
              {formatCount(wrong)} · {100 - completedPct}%
            </strong>
          </li>
        </ul>
      </div>
    </div>
  );
}

function buildTopics(match: MatchStats): Topic[] {
  const { offensiveScanning, betweenLinesPassing, enteringBox } = match;
  const games = match.id === "season" ? match.games : undefined;
  const isSeason = Boolean(games && games > 0);
  const seasonCaption = (what: string) =>
    match.perGame ? `Average ${what} per game` : `Total ${what} across recorded matches`;
  const scanningClip = isSeason
    ? undefined
    : matchVideoClip(match, "scanning", "Offensive scanning", "Scanning", "No offensive scan", "No scan");
  const passingClip = isSeason
    ? undefined
    : matchVideoClip(
        match,
        "passing",
        "Between-the-lines passing",
        "Between the lines",
        "Passing",
        "Wrong passes",
        "Misplaced passes",
      );

  const scanningDone = offensiveScanning ? offensiveScanning.passesReceived - offensiveScanning.noOffensiveScanning : 0;
  const scanningRate = offensiveScanning ? percent(scanningDone, offensiveScanning.passesReceived) : 0;
  const hasPhaseData = enteringBox.inOrganization + enteringBox.inTransition > 0;

  const topics: Topic[] = [
    ...(match.heatmap && match.heatmap.firstHalf.length + match.heatmap.secondHalf.length > 0
      ? [
          {
            id: "heatmap",
            kicker: "Positioning",
            title: "Heatmap",
            phase: "build-up" as const,
            content: <HeatmapBoard heatmap={match.heatmap} />,
          },
        ]
      : []),
    ...(offensiveScanning
      ? [
          {
            id: "scanning",
            kicker: "Scanning",
            title: "Offensive Scanning",
            phase: "build-up" as const,
            content: (
              <>
                <MetricFlow
                  items={[
                    <div key="received" className="metric-card metric-card--hero">
                      <ClipMetricTitle label="Passes received" href={scanningClip} />
                      {games ? (
                        <CountLine value={offensiveScanning.passesReceived} unit="passes received" size="hero" />
                      ) : scanningClip ? (
                        <ClipAnchor
                          href={scanningClip}
                          className="metric-card__value clip-link--value"
                          ariaLabel="Open video: Offensive scanning"
                        >
                          {formatCount(offensiveScanning.passesReceived)}
                        </ClipAnchor>
                      ) : (
                        <span className="metric-card__value">{formatCount(offensiveScanning.passesReceived)}</span>
                      )}
                      <p className="metric-card__caption">
                        {isSeason ? seasonCaption("passes received") : "Receptions tracked for offensive scanning"}
                      </p>
                    </div>,
                    <SplitMeter
                      key="scanning"
                      title="Offensive scanning"
                      headline={`${formatCount(offensiveScanning.noOffensiveScanning)} of ${formatCount(
                        offensiveScanning.passesReceived,
                      )} · ${percent(offensiveScanning.noOffensiveScanning, offensiveScanning.passesReceived)}% without scan`}
                      primary={scanningDone}
                      secondary={offensiveScanning.noOffensiveScanning}
                      primaryLabel="Scanned before receiving"
                      secondaryLabel="No offensive scan"
                      primaryTone="positive"
                      secondaryTone="warn"
                      secondaryHref={scanningClip}
                      games={games}
                      countUnit="receptions"
                    />,
                  ]}
                />
                <p className="metric-card__caption" style={{ marginTop: "0.75rem" }}>
                  Scanning rate: {scanningRate}% ({formatCount(scanningDone)} of {formatCount(offensiveScanning.passesReceived)})
                </p>
              </>
            ),
          },
        ]
      : []),
    {
      id: "passing",
      kicker: "Passing",
      title: "Between-the-Lines Passing",
      phase: "build-up",
      content: (
        <PassingBreakdown
          passing={betweenLinesPassing}
          passingClip={passingClip}
          games={games}
          caption={isSeason ? seasonCaption("passes") : match.id === "fest" ? "Total passes across the Fest matches" : "Total passes in the match"}
        />
      ),
    },
    {
      id: "entering-box",
      kicker: "Final third",
      title: "Entering the Penalty Area",
      phase: "build-up",
      content: (
        <>
          <div className="metric-card metric-card--hero">
            <h3 className="metric-card__title">Total</h3>
            {games ? (
              <CountLine value={enteringBox.total} unit="entries" size="hero" />
            ) : (
              <span className="metric-card__value">{formatCount(enteringBox.total)}</span>
            )}
            <p className="metric-card__caption">
              {isSeason ? seasonCaption("penalty area entries") : "Entries into the opposition penalty area"}
            </p>
          </div>
          {hasPhaseData ? (
            <SplitMeter
              title="Phase of play"
              headline={`${formatCount(enteringBox.inOrganization)} in possession · ${formatCount(
                enteringBox.inTransition,
              )} in transition`}
              primary={enteringBox.inOrganization}
              secondary={enteringBox.inTransition}
              primaryLabel="In possession"
              secondaryLabel="In transition"
              primaryTone="accent"
              secondaryTone="muted"
              games={games}
              countUnit="entries"
            />
          ) : null}
          {enteringBox.organizationRightWing > 0 ? (
            <div className="metric-card">
              <h3 className="metric-card__title">In possession — right channel</h3>
              <p className="metric-card__headline">
                {formatCount(enteringBox.organizationRightWing)} of {formatCount(enteringBox.inOrganization)} via the
                right channel
              </p>
              <p className="metric-card__caption">
                In-possession entries that came from attacks down the right channel.
              </p>
            </div>
          ) : null}
        </>
      ),
    },
  ];

  return topics;
}

export function GameStatsReport({ report }: GameStatsReportProps) {
  const { player, meta, matches } = report;
  const [tab, setTab] = useState<"match" | "fest" | "progress">("match");
  const [seasonMode, setSeasonMode] = useState<SeasonMode>("total");
  const options = useMemo(() => {
    const season = seasonMatch(matches);
    return [...matches, seasonMode === "perGame" ? perGameMatch(season) : season];
  }, [matches, seasonMode]);
  const festMatches = useMemo(() => matches.filter((item) => item.event === "Fest"), [matches]);
  const fest = useMemo(() => {
    if (festMatches.length === 0) return null;
    // Raw aggregation across the Fest matches — no per-90 projection mixing.
    return { ...seasonMatch(festMatches), id: "fest", label: "Fest", shortLabel: "Fest", games: undefined };
  }, [festMatches]);
  const initialMatchId = matches[matches.length - 1]?.id ?? "";
  const [matchId, setMatchId] = useState(initialMatchId);
  const match = options.find((item) => item.id === matchId) ?? options[0];
  const [projected, setProjected] = useState(false);
  useEffect(() => setProjected(false), [match.id]);
  const displayMatch = match.minutes && projected ? projectedMatch(match) : match;
  const activeStats = tab === "fest" && fest ? fest : displayMatch;
  const exportStats = useMemo(() => toGameStats(report, activeStats), [report, activeStats]);
  const topics = useMemo(() => buildTopics(activeStats), [activeStats]);

  return (
    <VideoLinksProvider
      key={`${match.id}-${tab}`}
      initialScanningVideoLink={activeStats.offensiveScanning?.videoLink ?? ""}
      initialPassingVideoLink={activeStats.betweenLinesPassing.videoLink}
    >
      <SgaCornerBrand />

      <div className="shell">
        <header className="report-header">
          <SgaBrand />
          <div className="report-header__intro">
            <p className="report-header__eyebrow">{BRAND.legal}</p>
            <h1 className="report-header__title">{meta.title}</h1>
            <p className="report-header__meta">
              {tab === "progress" || tab === "fest" ? null : match.logo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={match.logo} alt="" className="club-logo club-logo--meta" />
              ) : null}
              {tab === "progress"
                ? "Progress across matches"
                : tab === "fest" && fest
                  ? `Fest · ${festMatches.length} matches`
                  : match.label}
            </p>
          </div>
        </header>

        <div className="report-grid">
          <AthleteProfileCard
            name={player.name}
            club={player.club}
            clubLogo={player.clubLogo}
            photoSrc={player.photo}
          >
            <ExportPdfButton stats={exportStats} />
          </AthleteProfileCard>

          <main className="report-main">
            <div className="view-panel">
              <div className="match-nav__pills view-tabs" role="tablist" aria-label="Report view">
                {(
                  [
                    { id: "match", label: "Match" },
                    ...(fest ? [{ id: "fest", label: "Fest" } as const] : []),
                    { id: "progress", label: "Progress" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={tab === item.id}
                    className={`match-nav__pill${tab === item.id ? " is-active" : ""}${item.id === "fest" ? " match-nav__pill--fest" : ""}`}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {tab === "progress" ? (
                <ProgressView matches={matches} />
              ) : tab === "fest" && fest ? (
                <>
                  <div className="fest-banner">
                    <span className="fest-banner__label">Fest · {festMatches.length} matches combined</span>
                    <span className="fest-banner__logos">
                      {festMatches.map((item) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <span key={item.id} className="fest-banner__team">
                          {item.logo ? <img src={item.logo} alt="" className="club-logo" /> : null}
                          {item.shortLabel}
                        </span>
                      ))}
                    </span>
                  </div>
                  <TopicsBoard
                    topics={topics}
                    minutes={undefined}
                    projected={false}
                    onProjectedChange={setProjected}
                    heading="Fest breakdown"
                  />
                </>
              ) : (
                <>
                  <MatchSwitcher matches={options} activeId={match.id} onChange={setMatchId}>
                    {match.id === "season" ? <SeasonModeToggle mode={seasonMode} onChange={setSeasonMode} /> : null}
                  </MatchSwitcher>
                  <TopicsBoard
                    topics={topics}
                    minutes={match.id === "season" ? undefined : match.minutes}
                    projected={projected}
                    onProjectedChange={setProjected}
                  />
                </>
              )}
            </div>
          </main>
        </div>

        <footer className="footer">
          <p className="footer__slogan">{BRAND.slogan}</p>
          <p className="footer__rights">All rights reserved.</p>
        </footer>
      </div>
    </VideoLinksProvider>
  );
}
