import { PIECES } from "./catalog";
import { computeCreditTarget, generateWeek } from "./calendar";
import { buildBoard } from "../game/board";
import { createRng, pick, randInt, weightedPick } from "../game/rng";
import { drawEnergy } from "../game/trial";
import type { Placement, Review, TrialResult, WeeklySchedule } from "../types";

function demoPlacements(seed: string, count: number): Placement[] {
  const rng = createRng(`demo-${seed}`);
  const placements: Placement[] = [];
  let guard = 0;
  while (placements.length < count && guard < 500) {
    guard += 1;
    const def = weightedPick(rng, PIECES);
    const width = Math.max(...def.shape.map((c) => c.col)) + 1;
    const height = Math.max(...def.shape.map((c) => c.row)) + 1;
    const day = randInt(rng, 8 - width);
    const row = randInt(rng, 15 - height);
    const candidate: Placement = {
      id: `demo_${seed}_${placements.length}`,
      key: def.key,
      category: def.category,
      name: pick(rng, def.names),
      day,
      row,
      creditsDelta: def.credits,
      energyDelta: def.energy,
      location: def.location,
      color: def.color,
      isConflict: false,
    };
    const board = buildBoard([...placements, candidate]);
    const overlap = def.shape.some((cell) => board[day + cell.col][row + cell.row].ids.length > 1);
    if (overlap) continue;
    placements.push(candidate);
  }
  return placements;
}

function demoReview(
  scheduleId: string,
  index: number,
  first: number,
  after: number,
  recommend: boolean,
  promote: boolean,
  comment: string
): Review {
  const trial: TrialResult = {
    energy: 20 + index * 10,
    credits: 12 + index * 4,
    reputation: 52 + index * 8,
    money: 120 - index * 10,
    lateCount: index,
    sleepCount: index % 3,
    conflictCount: index % 2,
    hospitalCount: index % 2,
    suspended: false,
    badges: [],
    resultTitle: "校园传说级课表",
    creditTarget: 16,
    creditShortfall: 0,
    warning: null,
    forcedCredits: 0,
  };
  return {
    id: `demoReview_${scheduleId}_${index}`,
    scheduleId,
    sessionId: `demo_session_${index}`,
    reviewerName: pick(Math.random, ["隔壁寝室", "匿名同学", "学长", "课代表"]),
    firstRating: first,
    firstTags: ["早八太多", "满课"].slice(0, 1 + (index % 2)),
    firstComment: comment,
    afterRating: after,
    afterComment: comment,
    recommend,
    suggestPromote: promote,
    trial,
    createdAt: new Date().toISOString(),
  };
}

function makeDemo(
  seed: string,
  title: string,
  creator: string,
  note: string,
  ratings: Array<[number, number, boolean, boolean, string]>
): { schedule: WeeklySchedule; reviews: Review[] } {
  const week = generateWeek(seed);
  const rng = createRng(`energy-${seed}`);
  const { energy, tier } = drawEnergy(rng);
  const placements = demoPlacements(seed, 14);
  const schedule: WeeklySchedule = {
    id: `demo_${seed}`,
    title,
    creatorName: creator,
    creatorNote: note,
    calendarSeed: seed,
    simulationSeed: seed,
    week: { ...week, requiredCredits: computeCreditTarget(placements) },
    placements,
    freePlacements: [],
    hiddenEnergy: energy,
    energyTier: tier,
    reputationAtLock: 100,
    creditsAtLock: 0,
    createdAt: new Date(2026, 11, 10).toISOString(),
  };
  const reviews = ratings.map(([first, after, recommend, promote, comment], i) =>
    demoReview(schedule.id, i, first, after, recommend, promote, comment)
  );
  return { schedule, reviews };
}

export function createDemoEntries() {
  return [
    makeDemo("demo-a", "七天满课但我不服", "数院苦手", "我就不信我撑不过一周。", [
      [4, 2, false, false, "看着很热血，试完想退学。"],
      [3, 1, false, false, "第三节课我就开始怀疑人生。"],
      [5, 3, true, true, "刺激，推荐给室友看热闹。"],
    ]),
    makeDemo("demo-b", "早八幸存者计划", "早八战士", "每天七点起床，人生赢家。", [
      [2, 4, true, true, "本来不敢上，结果过得还不错。"],
      [3, 4, true, true, "规律得可怕，但确实能活。"],
    ]),
    makeDemo("demo-c", "周六实验周日晚自习", "实验狗", "实验报告比命长。", [
      [3, 2, false, true, "周末实验是真的顶不住。"],
      [4, 3, true, false, "挺离谱的，但我想试试。"],
      [2, 1, false, false, "建议教务处重点关注。"],
    ]),
  ];
}
