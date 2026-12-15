import { DAY_NAMES, WEEK_EVENTS } from "../data/catalog";
import type { DayInfo, DayTypeCode, WeekInfo } from "../types";
import { createRng, makeId, pick, randInt, type Rng } from "../game/rng";

const TYPE_META: Record<DayTypeCode, { label: string; isHoliday: boolean; isWeekend: boolean; weight: number }> = {
  workday: { label: "正常工作日", isHoliday: false, isWeekend: false, weight: 40 },
  workWeek: { label: "正常工作周", isHoliday: false, isWeekend: false, weight: 16 },
  weekend: { label: "普通周末", isHoliday: false, isWeekend: true, weight: 14 },
  holiday: { label: "节假日", isHoliday: true, isWeekend: false, weight: 12 },
  makeupWorkday: { label: "调休工作日", isHoliday: true, isWeekend: false, weight: 12 },
  special: { label: "特殊校园日", isHoliday: false, isWeekend: false, weight: 6 },
};

const SPECIAL_CODES: DayTypeCode[] = ["workday", "workWeek", "weekend", "holiday", "makeupWorkday", "special"];

function randomDayType(rng: Rng): DayTypeCode {
  const list = SPECIAL_CODES.map((code) => ({ code, weight: TYPE_META[code].weight }));
  let roll = randInt(rng, 100);
  for (const item of list) {
    roll -= item.weight;
    if (roll < 0) return item.code;
  }
  return "workday";
}

function formatDate(index: number): string {
  const base = new Date(2026, 11, 14); // 2026-12-14 周一
  const d = new Date(base.getTime() + index * 86400000);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function buildDayInfo(index: number, type: DayTypeCode, eventLabel?: string): DayInfo {
  const meta = TYPE_META[type] ?? TYPE_META.workday;
  return {
    type,
    typeLabel: meta.label,
    label: DAY_NAMES[index],
    dateLabel: formatDate(index),
    isHoliday: meta.isHoliday,
    isWeekend: meta.isWeekend,
    eventLabel,
  };
}

export function generateWeek(seed: string): WeekInfo {
  const rng = createRng(`week-${seed}`);
  const days: DayInfo[] = [];

  for (let i = 0; i < 7; i += 1) {
    const type = randomDayType(rng);
    const meta = TYPE_META[type];
    days.push({
      type,
      typeLabel: meta.label,
      label: DAY_NAMES[i],
      dateLabel: formatDate(i),
      isHoliday: meta.isHoliday,
      isWeekend: meta.isWeekend,
    });
  }

  // 一周至少 2 个工作日
  const isWork = (d: DayInfo) => d.type === "workday" || d.type === "workWeek" || d.type === "special";
  let workCount = days.filter(isWork).length;
  let cursor = 0;
  while (workCount < 2 && cursor < 7) {
    if (!isWork(days[cursor])) {
      days[cursor] = { ...days[cursor], type: "workday", typeLabel: TYPE_META.workday.label, isHoliday: false };
      workCount += 1;
    }
    cursor += 1;
  }

  // 最多 3 个节假日 / 调休日
  const holidayIdx = days
    .map((d, i) => ({ d, i }))
    .filter(({ d }) => d.type === "holiday" || d.type === "makeupWorkday")
    .map(({ i }) => i);
  const overflow = holidayIdx.slice(3);
  overflow.forEach((i) => {
    days[i] = { ...days[i], type: "weekend", typeLabel: TYPE_META.weekend.label, isHoliday: false, isWeekend: true };
  });

  // 至少 1 个特殊日历事件
  const weekEvent = pick(rng, WEEK_EVENTS).toString();
  const eventDay = randInt(rng, 7);
  if (rng() > 0.25) {
    days[eventDay] = {
      ...days[eventDay],
      type: days[eventDay].type === "workday" ? "special" : days[eventDay].type,
      typeLabel: days[eventDay].type === "workday" ? TYPE_META.special.label : days[eventDay].typeLabel,
      eventLabel: weekEvent,
    };
  }

  return { seed, days, weekEvent };
}

export function createWeek(seed?: string): WeekInfo {
  return generateWeek(seed ?? makeId("week"));
}
