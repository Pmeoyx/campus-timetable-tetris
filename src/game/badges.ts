import type { DayInfo, Placement, TrialResult } from "../types";

interface BadgeRule {
  name: string;
  test: (r: TrialResult, placements: Placement[], days: DayInfo[]) => boolean;
}

const RULES: BadgeRule[] = [
  {
    name: "我同时上了两节课",
    test: (r) => r.conflictCount >= 1,
  },
  {
    name: "医学奇迹",
    test: (r) => r.hospitalCount >= 2 && r.energy > 0,
  },
  {
    name: "教务处重点关注对象",
    test: (r) => r.reputation < 75,
  },
  {
    name: "早八幸存者",
    test: (r, placements) =>
      placements.some((p) => p.category === "earlyClass") && r.sleepCount === 0,
  },
  {
    name: "食堂常驻嘉宾",
    test: (_r, placements) =>
      placements.filter((p) => p.category === "meal" || (p.category === "free" && p.key === "freeMeal"))
        .length >= 3,
  },
  {
    name: "睡遍全校",
    test: (r) => r.sleepCount >= 3,
  },
  {
    name: "今天的课在昨天上",
    test: (_r, placements) => placements.some((p) => p.category === "longClass"),
  },
  {
    name: "不建议广泛推广",
    test: (r) => r.reputation < 60,
  },
  {
    name: "建议全校抄作业",
    test: (r) => r.credits >= 25 && r.conflictCount === 0,
  },
  {
    name: "假日圣体",
    test: (_r, placements, days) => placements.some((p) => days[p.day]?.isHoliday),
  },
  {
    name: "被叫家长",
    test: (r) => r.warning?.type === "callParent",
  },
  {
    name: "教务处钉子户",
    test: (r) => r.warning?.type === "forcedSchedule",
  },
  {
    name: "通报批评榜上有名",
    test: (r) => r.warning?.type === "criticize",
  },
  {
    name: "延毕预备役",
    test: (r) => r.warning?.type === "delayGraduation",
  },
];

export const ALL_BADGES: string[] = RULES.map((rule) => rule.name);

/** 13 种称号，个人主页做图鉴用 */
export const TITLES = {
  suspended: "教务处正在赶来的路上",
  miracle: "医学奇迹",
  labRat: "教学楼人体实验",
  legend: "校园传说级课表",
  copyMe: "建议全校抄作业",
  overwork: "卷王本王",
  timeLord: "时间管理大师",
  steady: "稳中向好的一周",
  survivor: "大学牲的自我修养",
  ordinary: "平凡但不平庸",
  chill: "佛系选课代表",
  water: "快乐水课模板",
  examWeek: "请勿在考试周尝试",
} as const;

export const ALL_TITLES: string[] = Object.values(TITLES);

export function generateBadges(
  result: TrialResult,
  placements: Placement[],
  days: DayInfo[]
): { badges: string[]; title: string } {
  const badges = RULES.filter((rule) => rule.test(result, placements, days)).map((r) => r.name);
  if (badges.length === 0) badges.push("平平无奇大学生");

  return { badges, title: pickTitle(result) };
}

function pickTitle(r: TrialResult): string {
  if (r.suspended) return TITLES.suspended;
  if (r.hospitalCount >= 3) return TITLES.miracle;
  if (r.conflictCount >= 3) return TITLES.labRat;
  if (r.conflictCount >= 2) return TITLES.legend;
  if (r.credits >= 34 && r.reputation >= 85) return TITLES.copyMe;
  if (r.credits >= 30) return TITLES.overwork;
  if (r.credits >= 26) return TITLES.timeLord;
  if (r.credits >= 22) return TITLES.steady;
  if (r.credits >= 18) return TITLES.survivor;
  if (r.credits >= 14) return TITLES.ordinary;
  if (r.credits >= 10) return TITLES.chill;
  if (r.credits >= 6) return TITLES.water;
  return TITLES.examWeek;
}
