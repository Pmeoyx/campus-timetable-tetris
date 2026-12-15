import { FREE_MAP, LOCATION_NAMES, PIECE_MAP, TOTAL_PIECES } from "../data/catalog";
import type {
  AdminWarning,
  AdminWarningType,
  CampusLocation,
  DayInfo,
  Placement,
  TrialResult,
  TrialRun,
  TrialStats,
  TrialStep,
  TrialStepKind,
} from "../types";
import { makeId, randInt, type Rng } from "./rng";
import { generateBadges } from "./badges";

export const ENERGY_TIERS = [
  { key: "天选周", p: 0.2, values: [120, 125, 130, 135, 140] },
  { key: "正常周", p: 0.4, values: [80, 85, 90, 95, 100, 105] },
  { key: "低精力周", p: 0.25, values: [45, 50, 55, 60, 65] },
  { key: "离谱周", p: 0.15, values: [20, 25, 30, 35] },
];

export function drawEnergy(rng: Rng): { energy: number; tier: string } {
  const roll = rng();
  let acc = 0;
  for (const tier of ENERGY_TIERS) {
    acc += tier.p;
    if (roll <= acc) {
      return { energy: tier.values[randInt(rng, tier.values.length)], tier: tier.key };
    }
  }
  return { energy: 80, tier: "正常周" };
}

export function energyCopy(energy: number): string {
  if (energy >= 120) return "刚放完假，感觉自己无所不能。";
  if (energy >= 70) return "普通大学生，勉强能活。";
  if (energy >= 30) return "这周已经连续第四天早八。";
  return "开学第一天，但暑假作息还没结束。";
}

const DAY_START_SLOT = 0;

/** 背靠背课程额外触发迟到的概率 */
const LATE_CHANCE = 0.2;

/** 由种子与时间格得到稳定的 0~1 随机数，保证同一种子结果可复现 */
function hash01(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i += 1) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

type SimState = TrialStats;

/** 玩家在决策点上的选择 */
export type TrialChoice = "attend" | "leave";

function courseHeight(course: Placement): number {
  if (course.isFree) return 1;
  const def = PIECE_MAP[course.key];
  if (!def) return 1;
  return Math.max(...def.shape.map((cell) => cell.row)) + 1;
}

function clampReputation(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/** 周结算的固定扣分：冲突超额与停课 */
export function applySettlement(stats: TrialStats): { stats: TrialStats; suspended: boolean } {
  const settled = { ...stats };
  if (settled.conflictCount > 3) settled.reputation = clampReputation(settled.reputation - 5);
  const suspended = settled.reputation < 60;
  if (suspended) {
    settled.reputation = clampReputation(settled.reputation - 5);
    settled.credits -= 3;
  }
  return { stats: settled, suspended };
}

/** 未达到本周学分要求时，按种子稳定抽一个教务处警告 */
export function pickAdminWarning(
  credits: number,
  requiredCredits: number,
  seed: string
): AdminWarning | null {
  if (requiredCredits <= 0 || credits >= requiredCredits) return null;
  const shortfall = requiredCredits - credits;
  const roll = hash01(`${seed}:warning-type`);
  let type: AdminWarningType = "callParent";
  if (roll < 0.25) type = "callParent";
  else if (roll < 0.55) type = "forcedSchedule";
  else if (roll < 0.8) type = "criticize";
  else type = "delayGraduation";

  const head = `本周只拿到 ${credits} 学分，未达到 ${requiredCredits} 学分要求（缺口 ${shortfall} 学分）。`;
  if (type === "callParent") {
    return {
      type,
      title: "叫家长",
      text: `${head}辅导员已电话联系你的家长，信誉 -5。`,
      shortfall,
    };
  }
  if (type === "forcedSchedule") {
    return {
      type,
      title: "强制排课",
      text: `${head}教务处下周将为你强制预排 ${shortfall} 学分的固定课程，位置和内容由教务处随机决定。`,
      shortfall,
    };
  }
  if (type === "criticize") {
    return {
      type,
      title: "通报批评",
      text: `${head}教务处对你进行全校通报批评，信誉 -10。`,
      shortfall,
    };
  }
  return {
    type,
    title: "延毕预警",
    text: `${head}“延毕预警”已记入培养档案，信誉 -8。`,
    shortfall,
  };
}

export function warningDelta(type: AdminWarningType): {
  reputation?: number;
  credits?: number;
} {
  if (type === "callParent") return { reputation: -5 };
  if (type === "criticize") return { reputation: -10 };
  if (type === "delayGraduation") return { reputation: -8 };
  return {};
}

function applyWarning(stats: TrialStats, warning: AdminWarning | null): TrialStats {
  if (!warning) return stats;
  const delta = warningDelta(warning.type);
  return {
    ...stats,
    reputation: clampReputation(stats.reputation + (delta.reputation ?? 0)),
    credits: stats.credits + (delta.credits ?? 0),
  };
}

function resultExtras(requiredCredits: number, warning: AdminWarning | null) {
  return {
    creditTarget: requiredCredits,
    creditShortfall: warning?.shortfall ?? 0,
    warning,
    forcedCredits: warning?.type === "forcedSchedule" ? warning.shortfall : 0,
  };
}

/** 中途放弃试课时，用当前数值直接生成结算结果 */
export function finalizeTrial(
  stats: TrialStats,
  placements: Placement[],
  days: DayInfo[],
  requiredCredits = 0,
  seed = "trial"
): TrialResult {
  const warning = pickAdminWarning(stats.credits, requiredCredits, seed);
  const { stats: settled, suspended } = applySettlement(applyWarning(stats, warning));
  const result: TrialResult = {
    ...settled,
    suspended,
    badges: [],
    resultTitle: "",
    ...resultExtras(requiredCredits, warning),
  };
  const info = generateBadges(result, placements, days);
  result.badges = info.badges;
  result.resultTitle = info.title;
  return result;
}

interface EmitOptions {
  kind: TrialStepKind;
  dayIndex: number;
  slotIndex: number;
  to: CampusLocation;
  title: string;
  text: string;
  delta?: TrialStep["delta"];
  duration?: number;
  requiresAck?: boolean;
  detail?: string[];
  counters?: Partial<Pick<SimState, "lateCount" | "sleepCount" | "conflictCount" | "hospitalCount">>;
}

/**
 * 试课时间线。
 * 每次 yield 一条要展示的事件；在“课前决定”和“迟到”处会暂停并接收玩家的选择。
 */
export function* simulateTrial(
  placements: Placement[],
  weekDays: DayInfo[],
  hiddenEnergy: number,
  reputationAtLock: number,
  seed = "trial",
  requiredCredits = 0
): Generator<TrialStep, TrialResult, TrialChoice> {
  let s: SimState = {
    energy: hiddenEnergy,
    credits: 0,
    reputation: reputationAtLock,
    money: 200,
    lateCount: 0,
    sleepCount: 0,
    conflictCount: 0,
    hospitalCount: 0,
  };

  let location: CampusLocation = "dorm";
  let cancelledDay = -1;
  let prevDay = -1;
  let prevEndSlot = -99;
  let sleptOnLastClass = false;
  const firedGroups = new Set<string>();
  const freeUsedByDay = new Map<number, Set<string>>();
  const freeRepByDay = new Map<number, number>();

  const clampEnergy = (value: number) => Math.max(0, Math.min(200, value));

  function emit(options: EmitOptions): TrialStep {
    const delta = options.delta ?? {};
    if (delta.energy) s.energy = clampEnergy(s.energy + delta.energy);
    if (delta.credits) s.credits += delta.credits;
    if (delta.reputation) s.reputation = clampReputation(s.reputation + delta.reputation);
    if (delta.money) s.money += delta.money;
    if (options.counters) {
      s.lateCount += options.counters.lateCount ?? 0;
      s.sleepCount += options.counters.sleepCount ?? 0;
      s.conflictCount += options.counters.conflictCount ?? 0;
      s.hospitalCount += options.counters.hospitalCount ?? 0;
    }
    return {
      id: makeId("st"),
      kind: options.kind,
      dayIndex: options.dayIndex,
      slotIndex: options.slotIndex,
      to: options.to,
      title: options.title,
      text: options.text,
      duration: options.duration ?? 700,
      requiresAck: options.requiresAck,
      detail: options.detail,
      delta,
      after: { ...s },
    };
  }

  const sign = (value: number) => `${value >= 0 ? "+" : ""}${value}`;

  // 开场
  yield {
    id: makeId("st"),
    kind: "start",
    dayIndex: 0,
    slotIndex: DAY_START_SLOT,
    to: "dorm",
    title: "试课开始",
    text: `本周初始体力 ${hiddenEnergy}，小人从宿舍出发。`,
    duration: 1000,
    delta: {},
    after: { ...s },
  };

  for (let day = 0; day < 7; day += 1) {
    if (prevDay !== day && sleptOnLastClass) {
      s.energy = clampEnergy(s.energy + 5);
      yield {
        id: makeId("st"),
        kind: "dayEnd",
        dayIndex: day - 1,
        slotIndex: 13,
        to: location,
        title: "补了一觉",
        text: "昨天最后一节课睡着，今天体力 +5。",
        duration: 600,
        delta: {},
        after: { ...s },
      };
      sleptOnLastClass = false;
    }

    if (cancelledDay === day) {
      yield {
        id: makeId("st"),
        kind: "dayEnd",
        dayIndex: day,
        slotIndex: 0,
        to: location,
        title: `${weekDays[day]?.label ?? ""} · 停摆`,
        text: "这一天的课程全部取消，小人回宿舍躺着。",
        duration: 700,
        delta: {},
        after: { ...s },
      };
      prevDay = day;
      prevEndSlot = -99;
      continue;
    }

    for (let slot = 0; slot < 14; slot += 1) {
      const slotCourses = placements.filter((p) => p.day === day && p.row === slot);
      if (slotCourses.length === 0) continue;

      const classCourses = slotCourses.filter((p) => !p.isFree);
      const freeCourses = slotCourses.filter((p) => p.isFree);

      // 自由课程
      for (const free of freeCourses) {
        const def = FREE_MAP[free.key];
        if (!def) continue;
        const used = freeUsedByDay.get(day) ?? new Set<string>();
        const usedRep = freeRepByDay.get(day) ?? 0;
        let repGain = def.reputation;
        if (repGain > 0) {
          if (used.has(free.key)) repGain = 0;
          else repGain = Math.min(repGain, Math.max(0, 5 - usedRep));
        }
        if (repGain > 0) {
          used.add(free.key);
          freeRepByDay.set(day, usedRep + repGain);
        }
        freeUsedByDay.set(day, used);
        if (free.location !== location) {
          yield emit({
            kind: "move",
            dayIndex: day,
            slotIndex: slot,
            to: free.location,
            title: "移动中",
            text: `前往${LOCATION_NAMES[free.location]}，顺路做了点自己的事。`,
            duration: s.energy < 30 ? 1800 : 1200,
            delta: {},
          });
          location = free.location;
        }
        yield emit({
          kind: "free",
          dayIndex: day,
          slotIndex: slot,
          to: free.location,
          title: def.name,
          text: `${def.desc}${repGain > 0 ? ` 信誉 +${repGain}。` : ""}`,
          duration: 700,
          delta: { energy: def.energy, credits: def.credits, reputation: repGain },
        });
      }

      if (classCourses.length === 0) continue;

      const conflictGroupId =
        classCourses.find((c) => c.conflictGroupId)?.conflictGroupId ?? `${day}-${slot}-auto`;
      const isConflictCell = classCourses.length > 1;

      if (isConflictCell && !firedGroups.has(conflictGroupId)) {
        firedGroups.add(conflictGroupId);
        const names = classCourses.slice(0, 3).map((c) => c.name);
        const extra = classCourses.length > 3 ? classCourses.slice(3).map((c) => c.name) : [];
        const target = classCourses[0].location;
        yield emit({
          kind: "move",
          dayIndex: day,
          slotIndex: slot,
          to: target,
          title: "分身术",
          text: "小人在冲突时间点停下，身体从中间分裂。",
          duration: 1000,
          delta: {},
        });
        location = target;
        const cloneStep = emit({
          kind: "clone",
          dayIndex: day,
          slotIndex: slot,
          to: "hospital",
          title: "分身术失效",
          text: "你进医院了。分身同时去了不同的教室，然后一起消失了。",
          duration: 2400,
          requiresAck: true,
          detail: extra.length ? [...names, `还有 ${extra.join("、")}`] : names,
          delta: { money: -80, energy: -20, credits: -2, reputation: -10 },
          counters: { conflictCount: 1, hospitalCount: 1 },
        });
        if (s.energy < 10) {
          s.energy = 30;
          cloneStep.after = { ...s };
        }
        yield cloneStep;
        location = "hospital";
        cancelledDay = day;
        prevDay = day;
        prevEndSlot = 13;
        break;
      }

      for (const course of classCourses) {
        const fromLocation = location;

        // 每节课上课前，玩家可以决定去上课还是请假
        const decision = yield emit({
          kind: "decide",
          dayIndex: day,
          slotIndex: slot,
          to: location,
          title: course.name,
          text: `${LOCATION_NAMES[course.location]} · 学分 ${sign(course.creditsDelta)} · 体力 ${sign(course.energyDelta)}`,
          duration: 600,
          requiresAck: true,
        });

        if (decision === "leave") {
          yield emit({
            kind: "leave",
            dayIndex: day,
            slotIndex: slot,
            to: fromLocation,
            title: `请假：${course.name}`,
            text: "这节课不上了，回宿舍歇了一会儿，体力 +15；本课学分没了，信誉 -3。",
            duration: 700,
            delta: { energy: 15, reputation: -3 },
          });
          prevDay = day;
          prevEndSlot = -99;
          continue;
        }

        const moved = course.location !== location;
        if (moved) {
          yield emit({
            kind: "move",
            dayIndex: day,
            slotIndex: slot,
            to: course.location,
            title: "移动中",
            text: `从${LOCATION_NAMES[location]}走向${LOCATION_NAMES[course.location]}。`,
            duration: s.energy < 30 ? 1800 : 1200,
            delta: {},
          });
          location = course.location;
        }

        const backToBack = prevDay === day && prevEndSlot === slot - 1;
        // 回宿舍、去食堂、去图书馆自习都不算迟到
        const relaxedDestination =
          course.location === "dorm" ||
          course.location === "canteen" ||
          course.location === "library";
        // 迟到只看体力，外加 20% 的随机意外
        const lateRoll = hash01(`${seed}:late:${day}:${slot}`);
        const late =
          !relaxedDestination && backToBack && (s.energy < 30 || lateRoll < LATE_CHANCE);

        if (late) {
          const reasons: string[] = [];
          if (s.energy < 30) {
            reasons.push(`体力只剩 ${s.energy}，实在走不动`);
          }
          if (lateRoll < LATE_CHANCE) {
            reasons.push("路上耽搁了一会儿，赶到时已经打铃了");
          }
          const lateStep = emit({
            kind: "late",
            dayIndex: day,
            slotIndex: slot,
            to: course.location,
            title: "迟到了",
            text: `${reasons.join("；")}。本课学分减半，信誉 -2。`,
            duration: 650,
            requiresAck: true,
            delta: { reputation: -2 },
            counters: { lateCount: 1 },
          });
          const lateChoice = yield lateStep;
          if (lateChoice === "leave") {
            yield emit({
              kind: "leave",
              dayIndex: day,
              slotIndex: slot,
              to: course.location,
              title: `请假：${course.name}`,
              text: "已经迟到了，索性这节课不上了，回宿舍歇了会儿，体力 +15；本课学分没了，信誉再 -3。",
              duration: 700,
              delta: { energy: 15, reputation: -3 },
            });
            prevDay = day;
            prevEndSlot = -99;
            continue;
          }
        }

        if (s.energy < 20) {
          yield emit({
            kind: "sleep",
            dayIndex: day,
            slotIndex: slot,
            to: course.location,
            title: "你在课堂上睡着了",
            text: `体力不足 20，${course.name}学分 +0，信誉 -3。`,
            duration: 750,
            delta: { energy: course.energyDelta, reputation: -3 },
            counters: { sleepCount: 1 },
          });
          if (slot === 13) sleptOnLastClass = true;
        } else {
          const credits = late ? Math.floor(course.creditsDelta / 2) : course.creditsDelta;
          yield emit({
            kind: "class",
            dayIndex: day,
            slotIndex: slot,
            to: course.location,
            title: course.name,
            text: `学分 +${credits}，体力 ${course.energyDelta > 0 ? "+" : ""}${course.energyDelta}。`,
            duration: 700,
            delta: { credits, energy: course.energyDelta },
          });
        }

        if (s.energy < 10) {
          const borrow = s.money < 80;
          const hospitalStep = emit({
            kind: "hospital",
            dayIndex: day,
            slotIndex: slot,
            to: "hospital",
            title: "你倒在了教学楼门口",
            text: borrow
              ? "体力低于 10，校医院收费 80 元（余额不足，已向室友借钱），体力恢复到 30，当天剩余课程取消。"
              : "体力低于 10，校医院扣 80 元，体力恢复到 30，当天剩余课程取消。",
            duration: 1800,
            requiresAck: true,
            delta: { money: -80, reputation: -5 },
            counters: { hospitalCount: 1 },
          });
          s.energy = 30;
          hospitalStep.after = { ...s };
          yield hospitalStep;
          location = "hospital";
          cancelledDay = day;
          prevDay = day;
          prevEndSlot = 13;
          break;
        }

        prevDay = day;
        prevEndSlot = slot + courseHeight(course) - 1;
      }

      if (cancelledDay === day) break;
    }

    if (prevDay !== day) {
      prevDay = day;
      prevEndSlot = 13;
    }
  }

  // 周结算
  if (s.conflictCount > 3) {
    s.reputation = clampReputation(s.reputation - 5);
    yield {
      id: makeId("st"),
      kind: "settle",
      dayIndex: 6,
      slotIndex: 13,
      to: location,
      title: "周内冲突过多",
      text: `本周冲突 ${s.conflictCount} 个时段组，额外扣除信誉 5。`,
      duration: 800,
      delta: { reputation: -5 },
      after: { ...s },
    };
  }

  // 学分要求结算：没达标直接触发教务处警告
  const warning = pickAdminWarning(s.credits, requiredCredits, seed);
  if (warning) {
    yield emit({
      kind: "settle",
      dayIndex: 6,
      slotIndex: 13,
      to: location,
      title: `教务处警告 · ${warning.title}`,
      text: warning.text,
      duration: 1500,
      requiresAck: true,
      delta: warningDelta(warning.type),
    });
  }

  const suspended = s.reputation < 60;
  if (suspended) {
    s.reputation = clampReputation(s.reputation - 5);
    s.credits -= 3;
    yield {
      id: makeId("st"),
      kind: "settle",
      dayIndex: 6,
      slotIndex: 13,
      to: location,
      title: "教务系统通知",
      text: "信誉分低于 60，下周禁止正常排课。进入停课整顿周。",
      duration: 1400,
      requiresAck: true,
      delta: {},
      after: { ...s },
    };
  }

  const result: TrialResult = {
    ...s,
    suspended,
    badges: [],
    resultTitle: "",
    ...resultExtras(requiredCredits, warning),
  };
  const badgeInfo = generateBadges(result, placements, weekDays);
  result.badges = badgeInfo.badges;
  result.resultTitle = badgeInfo.title;

  yield {
    id: makeId("st"),
    kind: "settle",
    dayIndex: 6,
    slotIndex: 13,
    to: location,
    title: "试课结束",
    text: badgeInfo.title,
    duration: 900,
    delta: {},
    after: { ...s },
  };

  return result;
}

/** 可交互的试课会话：逐条推进，遇到决策点等待玩家选择 */
export class TrialSession {
  private gen: Generator<TrialStep, TrialResult, TrialChoice>;
  steps: TrialStep[] = [];
  result: TrialResult | null = null;
  finished = false;

  constructor(
    placements: Placement[],
    days: DayInfo[],
    hiddenEnergy: number,
    reputationAtLock: number,
    seed = "trial",
    requiredCredits = 0
  ) {
    this.gen = simulateTrial(
      placements,
      days,
      hiddenEnergy,
      reputationAtLock,
      seed,
      requiredCredits
    );
  }

  /** 推进到下一事件；上一条若是决策点，需传入选择 */
  advance(choice: TrialChoice = "attend"): TrialStep | null {
    if (this.finished) return null;
    const res = this.gen.next(choice);
    if (res.done) {
      this.finished = true;
      this.result = res.value;
      return null;
    }
    this.steps.push(res.value);
    return res.value;
  }
}

/** 一次性跑完（全部选择“上课”），用于测试与好友对比 */
export function buildTrial(
  placements: Placement[],
  weekDays: DayInfo[],
  hiddenEnergy: number,
  reputationAtLock: number,
  seed: string,
  requiredCredits = 0
): TrialRun {
  const session = new TrialSession(
    placements,
    weekDays,
    hiddenEnergy,
    reputationAtLock,
    seed,
    requiredCredits
  );
  let step = session.advance();
  while (step) step = session.advance("attend");
  return {
    steps: session.steps,
    result: session.result as TrialResult,
    placements,
    days: weekDays,
  };
}

export function averageRating(list: number[]): number {
  if (list.length === 0) return 0;
  return list.reduce((a, b) => a + b, 0) / list.length;
}

export function trialSeedFor(seed: string): string {
  return `${seed}-trial`;
}

export function describeConflictCount(placements: Placement[]): number {
  const groups = new Set(
    placements.filter((p) => p.conflictGroupId).map((p) => p.conflictGroupId as string)
  );
  return groups.size;
}

export function countNormalPieces(placements: Placement[]): number {
  return Math.min(placements.filter((p) => !p.isFree).length, TOTAL_PIECES);
}
