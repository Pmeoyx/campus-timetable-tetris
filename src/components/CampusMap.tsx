import type { CSSProperties } from "react";
import { LOCATION_NAMES } from "../data/catalog";
import type { CampusLocation } from "../types";

const NODES: Array<{ key: CampusLocation; x: number; y: number; short: string }> = [
  { key: "canteen", x: 20, y: 26, short: "食" },
  { key: "lab", x: 68, y: 24, short: "实" },
  { key: "teaching", x: 40, y: 42, short: "教" },
  { key: "library", x: 56, y: 66, short: "图" },
  { key: "dorm", x: 14, y: 70, short: "宿" },
  { key: "playground", x: 82, y: 60, short: "操" },
  { key: "hospital", x: 82, y: 86, short: "医" },
];

interface CampusMapProps {
  location: CampusLocation;
  cloneNames?: string[];
  cloneMode?: boolean;
  sleeping?: boolean;
  activeNode?: CampusLocation | null;
  compact?: boolean;
}

export function CampusMap({
  location,
  cloneNames,
  cloneMode,
  sleeping,
  activeNode,
  compact,
}: CampusMapProps) {
  const here = NODES.find((n) => n.key === location) ?? NODES[4];
  const clones = cloneMode ? (cloneNames ?? []).slice(0, 3) : [];

  return (
    <div className={`campus-map ${compact ? "campus-map-compact" : ""}`}>
      <div className="campus-sky" />
      <div className="campus-ground" />
      <svg className="campus-paths" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path d="M20 22 L40 42 L14 72" />
        <path d="M40 42 L68 20" />
        <path d="M40 42 L56 68 L82 62" />
        <path d="M56 68 L82 88" />
      </svg>

      {NODES.map((node) => (
        <div
          key={node.key}
          className={`campus-node ${node.key === location ? "campus-node-active" : ""} ${
            activeNode === node.key ? "campus-node-visiting" : ""
          }`}
          style={{ left: `${node.x}%`, top: `${node.y}%` }}
        >
          <span className="campus-node-icon">{node.short}</span>
          <span className="campus-node-name">{LOCATION_NAMES[node.key]}</span>
        </div>
      ))}

      <div className="student" style={{ left: `${here.x}%`, top: `${here.y}%` }}>
        <div className="student-head">
          <span className="student-eye" />
          <span className="student-eye" />
        </div>
        <div className="student-body" />
      </div>

      {sleeping ? (
        <div className="sleep-zzz" style={{ left: `${here.x}%`, top: `${here.y}%` }}>
          <span>Z</span>
          <span>Z</span>
          <span>Z</span>
        </div>
      ) : null}

      {clones.map((name, index) => {
        const offsets = [
          { dx: -78, dy: -58 },
          { dx: 82, dy: -46 },
          { dx: 4, dy: 64 },
        ];
        const offset = offsets[index % offsets.length];
        return (
          <div
            key={`${name}-${index}`}
            className="student student-clone"
            style={
              {
                left: `${here.x}%`,
                top: `${here.y}%`,
                "--dx": `${offset.dx}px`,
                "--dy": `${offset.dy}px`,
                animationDelay: `${index * 120}ms`,
              } as CSSProperties
            }
          >
            <div className="student-head">
              <span className="student-eye" />
              <span className="student-eye" />
            </div>
            <div className="student-body" />
          </div>
        );
      })}

      {cloneMode ? (
        <div className="campus-banner">分身术启动 · 同时出现在 {clones.length} 间教室</div>
      ) : null}
    </div>
  );
}
