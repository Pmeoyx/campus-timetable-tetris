import { useMemo, useState } from "react";
import { MiniSchedule } from "../components/ScheduleGrid";
import { computeMetrics } from "../game/share";
import type { PlazaEntry, WeeklySchedule } from "../types";

interface PlazaScreenProps {
  entries: PlazaEntry[];
  onOpen: (schedule: WeeklySchedule) => void;
  onBack: () => void;
}

type SortMode = "latest" | "want" | "recommend" | "wild";

const SORTS: Array<{ key: SortMode; label: string }> = [
  { key: "latest", label: "最新发布" },
  { key: "want", label: "最多人想上" },
  { key: "recommend", label: "最多人推荐" },
  { key: "wild", label: "最离谱课表" },
];

export function PlazaScreen({ entries, onOpen, onBack }: PlazaScreenProps) {
  const [sort, setSort] = useState<SortMode>("latest");

  const cards = useMemo(() => {
    const list = entries.map((entry) => {
      const metrics = computeMetrics(entry.reviews);
      const all = [...entry.schedule.placements, ...entry.schedule.freePlacements];
      const conflicts = new Set(all.filter((p) => p.conflictGroupId).map((p) => p.conflictGroupId)).size;
      return { entry, metrics, conflicts };
    });

    const sorted = [...list];
    if (sort === "latest") {
      sorted.sort((a, b) => b.entry.schedule.createdAt.localeCompare(a.entry.schedule.createdAt));
    } else if (sort === "want") {
      sorted.sort((a, b) => b.metrics.wantScore - a.metrics.wantScore);
    } else if (sort === "recommend") {
      sorted.sort((a, b) => b.metrics.promoteScore - a.metrics.promoteScore);
    } else {
      sorted.sort((a, b) => b.conflicts - a.conflicts || a.metrics.aliveScore - b.metrics.aliveScore);
    }
    return sorted;
  }, [entries, sort]);

  return (
    <div className="screen plaza-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="icon-btn" onClick={onBack} aria-label="返回">
            ←
          </button>
          <div>
            <p className="topbar-title">课表广场</p>
            <p className="topbar-sub">别人排的课，看看你敢不敢上</p>
          </div>
        </div>
      </header>

      <div className="sort-row">
        {SORTS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`sort-btn ${sort === item.key ? "sort-btn-on" : ""}`}
            onClick={() => setSort(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="plaza-grid">
        {cards.map(({ entry, metrics, conflicts }) => (
          <article key={entry.schedule.id} className="plaza-card">
            <div className="plaza-head">
              <h3>{entry.schedule.title}</h3>
              <span className="muted small">{entry.schedule.creatorName}</span>
            </div>
            <MiniSchedule placements={[...entry.schedule.placements, ...entry.schedule.freePlacements]} />
            <div className="plaza-meta">
              <span className={conflicts > 0 ? "danger-text" : ""}>冲突 {conflicts}</span>
              <span className={entry.schedule.reputationAtLock < 60 ? "danger-text" : "warn-text"}>
                信誉风险 {entry.schedule.reputationAtLock < 60 ? "高" : entry.schedule.reputationAtLock < 75 ? "中" : "低"}
              </span>
              <span className="muted">{entry.schedule.week.weekEvent}</span>
            </div>
            <div className="index-row">
              <div>
                <span>想上指数</span>
                <strong>{metrics.wantScore ? metrics.wantScore.toFixed(1) : "—"}</strong>
              </div>
              <div>
                <span>可活指数</span>
                <strong>{metrics.aliveScore ? metrics.aliveScore.toFixed(1) : "—"}</strong>
              </div>
              <div>
                <span>推广指数</span>
                <strong>{metrics.trialCount ? `${metrics.promoteScore}%` : "—"}</strong>
              </div>
            </div>
            {metrics.contrast.length > 0 ? (
              <div className="contrast-row">
                {metrics.contrast.slice(0, 2).map((tag) => (
                  <span key={tag} className="contrast-tag">
                    {tag}
                  </span>
                ))}
              </div>
            ) : (
              <p className="muted small">还没有人评价，来当第一个试读的人。</p>
            )}
            <button type="button" className="btn btn-ghost btn-block" onClick={() => onOpen(entry.schedule)}>
              试读这份课表
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}
