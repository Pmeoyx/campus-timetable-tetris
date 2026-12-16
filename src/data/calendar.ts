import { DAY_NAMES, HOLIDAY_WEEKS, NORMAL_WEEK_EVENTS } from "../data/catalog";
import type { DayInfo, Placement, WeekInfo } from "../types";
import { createRng, makeId, pick, randInt } from "../game/rng";

/** 本周学分要求 = 排课时选中的课程学分总和 × 70%（自由课程不计入） */
export function computeCreditTarget(placements: Placement[]): number {
  const total = placements
    .filter((p) => !p.isFree)
    .reduce((sum, p) => sum + Math.max(0, p.creditsDelta), 0);
  return Math.max(1, Math.round(total * 0.7));
}

function formatDate(index: number): string {
  const base = new Date(2026, 11, 14); // 2026-12-14 周一
  const d = new Date(base.getTime() + index * 86400000);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function buildDayInfo(
  index: number,
  type: DayInfo["type"],
  eventLabel?: string
): DayInfo {
  const isHoliday = type === "holiday" || type === "makeupWorkday";
  const isWeekend = type === "weekend";
  const typeLabel =
    type === "workday"
      ? "正常工作日"
      : type === "workWeek"
        ? "正常工作周"
        : type === "weekend"
          ? "普通周末"
          : type === "holiday"
            ? "节假日"
            : type === "makeupWorkday"
              ? "调休工作日"
              : "特殊校园日";
  return {
    type,
    typeLabel,
    label: DAY_NAMES[index],
    dateLabel: formatDate(index),
    isHoliday,
    isWeekend,
    eventLabel,
  };
}

/** 旧存档/旧分享链接的兼容处理 */
export function normalizeWeek(week: WeekInfo): WeekInfo {
  return {
    ...week,
    requiredCredits: week.requiredCredits ?? 16,
    days: week.days.map((day, index) => ({
      ...buildDayInfo(index, day.type, day.eventLabel),
      ...day,
    })),
  };
}

/** 整周随机生成：要么整张课表落在某个节假日期间，要么是一周普通教学周 */
export function generateWeek(seed: string): WeekInfo {
  const rng = createRng(`week-${seed}`);
  // 学分要求的默认值，锁定课表时会按所选课程学分总和 × 70% 重新计算
  const requiredCredits = 16;
  const days: DayInfo[] = [];

  if (rng() < 0.32) {
    const holiday = pick(rng, HOLIDAY_WEEKS);
    for (let i = 0; i < 7; i += 1) {
      days.push(buildDayInfo(i, "holiday"));
    }
    return {
      seed,
      days,
      weekEvent: holiday.event,
      holidayName: holiday.name,
      requiredCredits,
    };
  }

  // 普通教学周：周一到周五上课，周末休息，随机一个特殊校园日
  for (let i = 0; i < 7; i += 1) {
    if (i >= 5) {
      days.push(buildDayInfo(i, "weekend"));
    } else {
      days.push(buildDayInfo(i, rng() < 0.2 ? "workWeek" : "workday"));
    }
  }

  const weekEvent = pick(rng, NORMAL_WEEK_EVENTS);
  const eventDay = randInt(rng, 5);
  days[eventDay] = {
    ...days[eventDay],
    type: "special",
    typeLabel: "特殊校园日",
    eventLabel: weekEvent,
  };

  return { seed, days, weekEvent, requiredCredits };
}

export function createWeek(seed?: string, forcedCredits = 0): WeekInfo {
  const week = generateWeek(seed ?? makeId("week"));
  return forcedCredits > 0 ? { ...week, forcedCredits } : week;
}
