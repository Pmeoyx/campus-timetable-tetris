import { PIECE_MAP } from "../data/catalog";
import { buildDayInfo } from "../data/calendar";
import type { DayInfo, DayTypeCode, Placement, PlazaMetrics, Review, WeekInfo, WeeklySchedule } from "../types";

const DAY_TYPE_ORDER: DayTypeCode[] = [
  "workday",
  "workWeek",
  "weekend",
  "holiday",
  "makeupWorkday",
  "special",
];

function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(input: string): string {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

interface SharePayload {
  v: number;
  t: string;
  c: string;
  n: string;
  ev: string;
  d: string[];
  h: number;
  e: string;
  r: number;
  p: string[];
  sd: string;
  /** 本周学分要求 */
  cr?: number;
  /** 节假日周名称 */
  hn?: string;
}

function serializePlacement(p: Placement): string {
  return [
    p.day,
    p.row,
    p.key,
    p.name,
    p.creditsDelta,
    p.energyDelta,
    p.isConflict ? 1 : 0,
    p.conflictGroupId ?? "",
    p.isFree ? 1 : 0,
    p.holidayLabel ?? "",
    p.forced ? 1 : 0,
  ].join("|");
}

function deserializePlacement(raw: string, index: number): Placement | null {
  const parts = raw.split("|");
  if (parts.length < 7) return null;
  const [day, row, key, name, credits, energy, conflict, groupId, isFree, holiday, forced] = parts;
  const def = PIECE_MAP[key];
  return {
    id: `share_${index}`,
    day: Number(day),
    row: Number(row),
    key,
    category: def?.category ?? (isFree === "1" ? "free" : "lecture"),
    name,
    creditsDelta: Number(credits),
    energyDelta: Number(energy),
    location: def?.location ?? "teaching",
    color: def?.color ?? "#3b74e8",
    isConflict: conflict === "1",
    conflictGroupId: groupId || undefined,
    isFree: isFree === "1",
    holidayLabel: holiday || undefined,
    forced: forced === "1",
  };
}

export function encodeSchedule(schedule: WeeklySchedule): string {
  const payload: SharePayload = {
    v: 1,
    t: schedule.title,
    c: schedule.creatorName,
    n: schedule.creatorNote,
    ev: schedule.week.weekEvent,
    d: schedule.week.days.map((day) => {
      const code = DAY_TYPE_ORDER.indexOf(day.type);
      return day.eventLabel ? `${code}~${day.eventLabel}` : `${code}`;
    }),
    h: schedule.hiddenEnergy,
    e: schedule.energyTier,
    r: schedule.reputationAtLock,
    p: [...schedule.placements, ...schedule.freePlacements].map(serializePlacement),
    sd: schedule.simulationSeed,
    cr: schedule.week.requiredCredits,
    hn: schedule.week.holidayName ?? "",
  };
  return toBase64Url(JSON.stringify(payload));
}

export function decodeSchedule(code: string): WeeklySchedule | null {
  try {
    const payload = JSON.parse(fromBase64Url(code)) as SharePayload;
    if (!payload || payload.v !== 1) return null;
    const days: DayInfo[] = payload.d.map((raw, index) => {
      const [codeStr, eventLabel] = raw.split("~");
      const type = DAY_TYPE_ORDER[Number(codeStr)] ?? "workday";
      return buildDayInfo(index, type, eventLabel || undefined);
    });
    const week: WeekInfo = {
      seed: payload.sd,
      days,
      weekEvent: payload.ev,
      requiredCredits: payload.cr ?? 16,
      holidayName: payload.hn || undefined,
    };
    const placements = payload.p
      .map((raw, i) => deserializePlacement(raw, i))
      .filter((p): p is Placement => Boolean(p));

    return {
      id: `shared_${payload.sd}`,
      title: payload.t,
      creatorName: payload.c,
      creatorNote: payload.n,
      calendarSeed: payload.sd,
      simulationSeed: payload.sd,
      week,
      placements: placements.filter((p) => !p.isFree),
      freePlacements: placements.filter((p) => p.isFree),
      hiddenEnergy: payload.h,
      energyTier: payload.e,
      reputationAtLock: payload.r,
      creditsAtLock: 0,
      createdAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function buildShareUrl(schedule: WeeklySchedule): string {
  const code = encodeSchedule(schedule);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?s=${code}`;
}

export function readShareCodeFromUrl(): string | null {
  const params = new URLSearchParams(window.location.search);
  return params.get("s");
}

/* ---------------- 本地存储 ---------------- */

export function saveJSON(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 忽略存储失败 */
  }
}

export function loadJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function removeKey(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

export const KEYS = {
  planner: "tt.planner.v1",
  schedule: "tt.schedule.v1",
  result: "tt.result.v1",
  reviews: "tt.reviews.v1",
  session: "tt.session.v1",
  saved: "tt.saved.v1",
  nickname: "tt.nickname.v1",
  crash: "tt.crash.v1",
  profile: "tt.profile.v1",
};

export function getSessionId(): string {
  const existing = loadJSON<string>(KEYS.session);
  if (existing) return existing;
  const id = `s_${Math.random().toString(36).slice(2, 10)}`;
  saveJSON(KEYS.session, id);
  return id;
}

export function loadReviews(): Review[] {
  return loadJSON<Review[]>(KEYS.reviews) ?? [];
}

export function saveReviews(reviews: Review[]) {
  saveJSON(KEYS.reviews, reviews);
}

export function computeMetrics(reviews: Review[]): PlazaMetrics {
  const first = reviews.filter((r) => r.firstRating > 0).map((r) => r.firstRating);
  const after = reviews.filter((r) => r.afterRating > 0).map((r) => r.afterRating);
  const trials = reviews.filter((r) => r.trial);
  const promote = trials.filter((r) => r.suggestPromote).length;

  const avg = (list: number[]) =>
    list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0;

  const wantScore = avg(first);
  const aliveScore = avg(after);
  const promoteScore = trials.length ? Math.round((promote / trials.length) * 100) : 0;
  const realScore = wantScore * 0.3 + aliveScore * 0.5 + (promoteScore / 20) * 0.2;

  const contrast: string[] = [];
  if (wantScore >= 3.5 && aliveScore > 0 && aliveScore <= 2) contrast.push("第一眼想上，试完劝退");
  if (wantScore > 0 && wantScore <= 2.5 && aliveScore >= 4) contrast.push("本来不敢上，结果强烈推荐");
  if (wantScore >= 4 && aliveScore >= 4) contrast.push("教务处看了都想旁听");
  if (trials.length >= 2 && promoteScore <= 20) contrast.push("全员建议停课整顿");
  if (wantScore >= 3.5 && aliveScore >= 3.5) contrast.push("看着很满，居然过得不错");
  if (wantScore >= 3 && trials.some((r) => r.trial.hospitalCount > 0)) contrast.push("看着能活，实际进医院");

  return { wantScore, aliveScore, promoteScore, realScore, contrast, trialCount: trials.length };
}
