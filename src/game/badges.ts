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
  if (r.suspended) return "教务处正在赶来的路上";
  if (r.hospitalCount >= 3) return "医学奇迹";
  if (r.credits >= 30 && r.reputation >= 85 && r.conflictCount === 0) return "建议全校抄作业";
  if (r.conflictCount >= 2) return "校园传说级课表";
  // 评价跟着这周实际上的课走：课越多，评价越“卷”
  if (r.credits >= 26) return "卷王本王";
  if (r.credits >= 18) return "稳中向好的一周";
  if (r.credits < 5) return "请勿在考试周尝试";
  return "快乐水课模板";
}
