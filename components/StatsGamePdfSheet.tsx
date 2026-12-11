import { ChanceMarkIcon, HeatmapPitch } from "@/components/HeatmapBoard";
import { BRAND } from "@/lib/brand";
import {
  betweenLinesClipList,
  clipUrl,
  finalThirdCount,
  formatCount,
  markedCount,
  shotCount,
  type GameStats,
  type Heatmap,
  type HeatPoint,
} from "@/lib/stats";

type StatsGamePdfSheetProps = {
  stats: GameStats;
  photoUrl: string;
  logoUrl: string;
  playIconUrl: string;
  clubLogoUrl?: string;
  opponentLogoUrl?: string;
};

type Phase = "build-up" | "defensive";

type Tone = "blue" | "green" | "red" | "grey" | "amber";

function pct(value: number, total: number): number {
  return total > 0 ? Math.round((value / total) * 100) : 0;
}

function PdfPlay({ href, playIconUrl }: { href?: string; playIconUrl: string }) {
  if (!href) return null;
  return (
    <a className="spdf-play" href={href} data-pdf-link={href} target="_blank" rel="noreferrer" aria-label="Open video">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={playIconUrl} alt="" className="spdf-play__icon" width={14} height={14} />
    </a>
  );
}

function PdfPlayTarget({ href, children }: { href?: string; children: React.ReactNode }) {
  if (!href) return <>{children}</>;
  return (
    <a className="spdf-play-target" href={href} data-pdf-link={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  );
}

function resolveScanningClip(stats: GameStats): string | undefined {
  const fromList = clipUrl(stats.videos, "Offensive scanning", "Scanning", "No offensive scan", "No scan")?.trim();
  const fallback = stats.offensiveScanning?.videoLink.trim() ?? "";
  return fromList || fallback || undefined;
}

function resolvePassingClip(stats: GameStats): string | undefined {
  const fromList = clipUrl(
    stats.videos,
    "Between-the-lines passing",
    "Between the lines",
    "Passing",
    "Wrong passes",
    "Misplaced passes",
  )?.trim();
  const fallback = stats.betweenLinesPassing.videoLink.trim();
  return fromList || fallback || undefined;
}

type StatTileItem = {
  label: string;
  value: number;
  tone?: Tone;
  detail?: string;
  href?: string;
  /** Per-match clips shown as small links under the tile (aggregates). */
  links?: { label: string; url: string }[];
};

function StatTiles({ items, playIconUrl }: { items: StatTileItem[]; playIconUrl: string }) {
  return (
    <ul className="spdf-stats">
      {items.map((item) => (
        <li key={item.label} className="spdf-stat">
          <span className={`spdf-stat__value${item.tone ? ` spdf-stat__value--${item.tone}` : ""}`}>
            <PdfPlayTarget href={item.href}>{formatCount(item.value)}</PdfPlayTarget>
            <PdfPlay href={item.href} playIconUrl={playIconUrl} />
          </span>
          <span className="spdf-stat__label">{item.label}</span>
          {item.detail ? <span className="spdf-stat__detail">{item.detail}</span> : null}
          {item.links?.length ? (
            <span className="spdf-stat__links">
              {item.links.map((link) => (
                <a key={link.url} className="spdf-stat__link" href={link.url} data-pdf-link={link.url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={playIconUrl} alt="" width={10} height={10} />
                  {link.label}
                </a>
              ))}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function RateBar({
  label,
  value,
  note,
  segments,
  nested,
}: {
  label: string;
  value: number;
  note: string;
  segments: { value: number; tone: Tone }[];
  /** Smaller sub-bar under the first segment, showing a subset of it. */
  nested?: { value: number; label: string; href?: string; playIconUrl: string };
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0);
  return (
    <div className="spdf-rate">
      <div className="spdf-rate__head">
        <span className="spdf-rate__label">{label}</span>
        <span className="spdf-rate__value">{value}%</span>
      </div>
      <div className="spdf-rate__track">
        {segments.map((segment, index) =>
          segment.value > 0 ? (
            <span
              key={index}
              className={`spdf-rate__seg spdf-rate__seg--${segment.tone}`}
              style={{ width: `${pct(segment.value, total)}%` }}
            />
          ) : null,
        )}
      </div>
      {nested && segments[0].value > 0 ? (
        <div className="spdf-rate__nest" style={{ width: `${pct(segments[0].value, total)}%` }}>
          <span className="spdf-rate__nest-fill" style={{ width: `${pct(nested.value, segments[0].value)}%` }} />
        </div>
      ) : null}
      <p className="spdf-rate__note">{note}</p>
      {nested ? (
        <p className="spdf-rate__nest-note">
          <span className="spdf-rate__nest-branch" aria-hidden="true" />
          <span className="spdf-rate__nest-dot" aria-hidden="true" />
          <PdfPlayTarget href={nested.href}>
            {formatCount(nested.value)} {nested.label} · {pct(nested.value, segments[0].value)}% of completed
          </PdfPlayTarget>
          <PdfPlay href={nested.href} playIconUrl={nested.playIconUrl} />
        </p>
      ) : null}
    </div>
  );
}

function Section({
  phase,
  kicker,
  title,
  value,
  unit,
  aside,
  footer,
}: {
  phase: Phase;
  kicker: string;
  title: string;
  value: number;
  unit: string;
  aside: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <section className={`spdf-section spdf-section--${phase}`}>
      <p className="spdf-section__phase">{kicker}</p>
      <h3 className="spdf-section__title">{title}</h3>
      <div className="spdf-section__body">
        <div className="spdf-section__kpi">
          <span className="spdf-section__value">{formatCount(value)}</span>
          <span className="spdf-section__unit">{unit}</span>
        </div>
        <div className="spdf-section__aside">{aside}</div>
      </div>
      {footer ? <div className="spdf-section__footer">{footer}</div> : null}
    </section>
  );
}

function thirdsOf(points: HeatPoint[]) {
  return [
    { id: "def", label: "Defensive third", value: points.filter((p) => p.x < 40).length },
    { id: "mid", label: "Middle third", value: points.filter((p) => p.x >= 40 && p.x < 80).length },
    { id: "fin", label: "Final third", value: points.filter((p) => p.x >= 80).length },
  ];
}

function PitchFigure({ label, points, size }: { label: string; points: HeatPoint[]; size: "lg" | "sm" }) {
  return (
    <figure className={`spdf-pitch spdf-pitch--${size}`}>
      <HeatmapPitch points={points} className="bw-pitch spdf-pitch__field" />
      <figcaption className="spdf-pitch__caption">
        <strong>{label}</strong>
        <span>
          {points.length} touches · {finalThirdCount(points)} final third
        </span>
      </figcaption>
    </figure>
  );
}

function HeatmapPage({ heatmap }: { heatmap: Heatmap }) {
  const all = [...heatmap.firstHalf, ...heatmap.secondHalf];
  const thirds = thirdsOf(all);
  const chances = markedCount(all);
  const shots = shotCount(all);

  return (
    <div className="spdf-heat">
      <div className="spdf-heat__maps">
        <PitchFigure label="Full match" points={all} size="lg" />
        <div className="spdf-heat__halves">
          <PitchFigure label="1st half" points={heatmap.firstHalf} size="sm" />
          <PitchFigure label="2nd half" points={heatmap.secondHalf} size="sm" />
        </div>
      </div>

      <div className="spdf-heat__insights">
        <section className="spdf-thirds">
          <p className="spdf-thirds__title">Touches by zone</p>
          <ul className="spdf-thirds__list">
            {thirds.map((third) => {
              const share = pct(third.value, all.length);
              return (
                <li key={third.id} className={`spdf-thirds__row spdf-thirds__row--${third.id}`}>
                  <span className="spdf-thirds__label">{third.label}</span>
                  <span className="spdf-thirds__track">
                    <span className="spdf-thirds__fill" style={{ width: `${Math.max(share, 2)}%` }} />
                  </span>
                  <span className="spdf-thirds__value">
                    <strong>{share}%</strong> · {third.value}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>

        {chances > 0 ? (
          <section className="spdf-chances">
            <div className="spdf-chances__head">
              <p className="spdf-chances__title">Finishing chances</p>
              <span className="spdf-chances__rate">
                <strong>{pct(shots, chances)}%</strong> ended in a shot
              </span>
            </div>
            <div className="spdf-chances__body">
              <span className="spdf-chances__stat">
                <strong>{chances}</strong> chance{chances === 1 ? "" : "s"}
              </span>
              <svg className="spdf-chances__arrow" viewBox="0 0 26 10" aria-hidden="true">
                <path d="M1 5h22M19 1.5 23 5l-4 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span className="spdf-chances__stat spdf-chances__stat--shot">
                <strong>{shots}</strong> shot{shots === 1 ? "" : "s"}
              </span>
            </div>
            <div className="spdf-chances__legend">
              <span>
                <i className="spdf-token" aria-hidden="true">
                  <ChanceMarkIcon />
                </i>{" "}
                Chance near the box · click to watch
              </span>
              <span>
                <i className="spdf-token spdf-token--shot" aria-hidden="true">
                  <ChanceMarkIcon />
                </i>{" "}
                Shot · dashed line to goal
              </span>
            </div>
          </section>
        ) : null}
      </div>

      {heatmap.note ? <p className="spdf-heat__note">{heatmap.note}</p> : null}
    </div>
  );
}

export function StatsGamePdfSheet({
  stats,
  photoUrl,
  logoUrl,
  playIconUrl,
  clubLogoUrl,
  opponentLogoUrl,
}: StatsGamePdfSheetProps) {
  const { player, meta, offensiveScanning, betweenLinesPassing, enteringBox } = stats;
  const scanningDone = offensiveScanning ? offensiveScanning.passesReceived - offensiveScanning.noOffensiveScanning : 0;
  const completedPasses = betweenLinesPassing.passes - betweenLinesPassing.wrong;
  const scanningClip = resolveScanningClip(stats);
  const passingClip = resolvePassingClip(stats);
  const btlClips = betweenLinesClipList(stats.betweenLinesPassing);
  const btlClip = btlClips.length === 1 ? btlClips[0].url : undefined;

  const boxTiles: StatTileItem[] = [
    { label: "In possession", value: enteringBox.inOrganization, tone: "blue" },
    { label: "In transition", value: enteringBox.inTransition, tone: "grey" },
  ];
  if (enteringBox.organizationRightWing > 0) {
    boxTiles.push({
      label: "Via right channel",
      value: enteringBox.organizationRightWing,
      tone: "blue",
      detail: `${pct(enteringBox.organizationRightWing, enteringBox.inOrganization)}% of in-possession entries`,
    });
  }

  const heatmap = stats.heatmap && stats.heatmap.firstHalf.length + stats.heatmap.secondHalf.length > 0 ? stats.heatmap : undefined;
  const pageCount = heatmap ? 2 : 1;
  const isSeason = typeof stats.games === "number";
  const context = isSeason ? `${stats.games} match${stats.games === 1 ? "" : "es"}` : "Match report";

  const side = (
    <aside className="spdf-side">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoUrl} alt="" className="spdf-side__logo" />
      <div className="spdf-side__photo" data-pdf-bg={photoUrl} style={{ backgroundImage: `url(${photoUrl})` }} />
      <div className="spdf-side__identity">
        <p className="spdf-side__label">Athlete</p>
        <h2 className="spdf-side__name">{player.name}</h2>
        <p className="spdf-side__club">
          {clubLogoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={clubLogoUrl} alt="" className="spdf-side__club-logo" />
          ) : null}
          <span>{player.club}</span>
        </p>
      </div>
      <p className="spdf-side__slogan">{BRAND.slogan}</p>
    </aside>
  );

  const header = (title: string) => (
    <header className="spdf-head">
      <div>
        <p className="spdf-head__eyebrow">{BRAND.legal}</p>
        <h1 className="spdf-head__title">{title}</h1>
      </div>
      <div className="spdf-head__match">
        {opponentLogoUrl ? (
          <span className="spdf-head__crest">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={opponentLogoUrl} alt="" className="spdf-head__logo" />
          </span>
        ) : null}
        <span className="spdf-head__match-text">
          <span className="spdf-head__context">{context}</span>
          <strong className="spdf-head__opponent">{meta.subtitle}</strong>
        </span>
      </div>
    </header>
  );

  const footer = (page: number) => (
    <footer className="spdf-foot">
      <span className="spdf-foot__brand">{BRAND.name}</span>
      <span>
        {player.name} · {meta.subtitle}
      </span>
      <span className="spdf-foot__page">
        {page} / {pageCount}
      </span>
    </footer>
  );

  return (
    <div className="stats-pdf-pages">
      <article className="stats-pdf" aria-hidden="true">
        {side}
        <div className="spdf-main">
          {header(meta.title)}
          <div className={`spdf-grid${offensiveScanning ? " spdf-grid--three" : " spdf-grid--two"}`}>
            {offensiveScanning ? (
              <Section
                phase="build-up"
                kicker="Scanning"
                title="Offensive Scanning"
                value={offensiveScanning.passesReceived}
                unit="Passes received"
                aside={
                  <StatTiles
                    playIconUrl={playIconUrl}
                    items={[
                      { label: "Scanned", value: scanningDone, tone: "green" },
                      {
                        label: "No scan",
                        value: offensiveScanning.noOffensiveScanning,
                        tone: "amber",
                        detail: `${pct(offensiveScanning.noOffensiveScanning, offensiveScanning.passesReceived)}% of receptions`,
                        href: scanningClip,
                      },
                    ]}
                  />
                }
                footer={
                  <RateBar
                    label="Scanning rate"
                    value={pct(scanningDone, offensiveScanning.passesReceived)}
                    note={`${formatCount(scanningDone)} of ${formatCount(offensiveScanning.passesReceived)} with offensive scanning`}
                    segments={[
                      { value: scanningDone, tone: "green" },
                      { value: offensiveScanning.noOffensiveScanning, tone: "amber" },
                    ]}
                  />
                }
              />
            ) : null}

            <Section
              phase="build-up"
              kicker="Passing"
              title="Between-the-Lines Passing"
              value={betweenLinesPassing.passes}
              unit="Total passes"
              aside={
                <StatTiles
                  playIconUrl={playIconUrl}
                  items={[
                    {
                      label: "Between the lines",
                      value: betweenLinesPassing.betweenLines,
                      tone: "blue",
                      detail: `${pct(betweenLinesPassing.betweenLines, betweenLinesPassing.passes)}% of passes`,
                      href: btlClip,
                      links: btlClips.length > 1 ? btlClips : undefined,
                    },
                    {
                      label: "Inaccurate passes",
                      value: betweenLinesPassing.wrong,
                      tone: "amber",
                      detail: `${pct(betweenLinesPassing.wrong, betweenLinesPassing.passes)}% of passes`,
                      href: passingClip,
                    },
                  ]}
                />
              }
              footer={
                <RateBar
                  label="Pass accuracy"
                  value={pct(completedPasses, betweenLinesPassing.passes)}
                  note={`${formatCount(completedPasses)} of ${formatCount(betweenLinesPassing.passes)} passes completed`}
                  segments={[
                    { value: completedPasses, tone: "green" },
                    { value: betweenLinesPassing.wrong, tone: "amber" },
                  ]}
                  nested={{ value: betweenLinesPassing.betweenLines, label: "between the lines", href: btlClip, playIconUrl }}
                />
              }
            />

            <Section
              phase="build-up"
              kicker="Final third"
              title="Entering the Penalty Area"
              value={enteringBox.total}
              unit="Penalty area entries"
              aside={<StatTiles playIconUrl={playIconUrl} items={boxTiles} />}
              footer={
                enteringBox.inOrganization + enteringBox.inTransition > 0 ? (
                  <RateBar
                    label="Phase of play"
                    value={pct(enteringBox.inOrganization, enteringBox.inOrganization + enteringBox.inTransition)}
                    note={`${formatCount(enteringBox.inOrganization)} in possession · ${formatCount(enteringBox.inTransition)} in transition`}
                    segments={[
                      { value: enteringBox.inOrganization, tone: "blue" },
                      { value: enteringBox.inTransition, tone: "grey" },
                    ]}
                  />
                ) : undefined
              }
            />
          </div>
          {footer(1)}
        </div>
      </article>

      {heatmap ? (
        <article className="stats-pdf" aria-hidden="true">
          {side}
          <div className="spdf-main">
            {header("Touch Map")}
            <HeatmapPage heatmap={heatmap} />
            {footer(2)}
          </div>
        </article>
      ) : null}
    </div>
  );
}
