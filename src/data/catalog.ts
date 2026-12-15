import type { CampusLocation, FreeCourseDef, PieceDef } from "../types";

export const ROWS = 14;
export const DAYS = 7;
export const TOTAL_PIECES = 30;
export const DAY_NAMES = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
export const SLOT_LABELS = Array.from({ length: ROWS }, (_, i) => `${String(i + 8).padStart(2, "0")}:00`);

export const LOCATION_NAMES: Record<CampusLocation, string> = {
  dorm: "宿舍",
  teaching: "教学楼",
  lab: "实验室",
  canteen: "食堂",
  library: "图书馆",
  playground: "操场",
  hospital: "校医院",
};

export const PIECES: PieceDef[] = [
  {
    key: "lecture",
    label: "标准课程",
    category: "lecture",
    shape: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
    ],
    credits: 2,
    energy: -8,
    location: "teaching",
    color: "#2f6df6",
    weight: 26,
    names: ["高等数学", "大学英语", "数据结构", "思想道德与法治", "专业导论"],
    vertical: true,
  },
  {
    key: "lab",
    label: "实验课",
    category: "lab",
    shape: [
      { row: 0, col: 0 },
      { row: 0, col: 1 },
      { row: 1, col: 0 },
      { row: 1, col: 1 },
    ],
    credits: 4,
    energy: -14,
    location: "lab",
    color: "#a855f7",
    weight: 12,
    names: ["电路实验", "化学实验", "程序设计实验", "生物实验"],
  },
  {
    key: "review",
    label: "复习课",
    category: "review",
    shape: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 1, col: 1 },
    ],
    credits: 1,
    energy: -5,
    location: "library",
    color: "#14b8a6",
    weight: 10,
    names: ["高数习题课", "英语复盘", "错题整理"],
  },
  {
    key: "partTime",
    label: "兼职",
    category: "partTime",
    shape: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 2, col: 0 },
    ],
    credits: 0,
    energy: -10,
    location: "canteen",
    color: "#f59e0b",
    weight: 8,
    names: ["奶茶店兼职", "图书整理兼职", "食堂帮工"],
    vertical: true,
  },
  {
    key: "club",
    label: "社团活动",
    category: "club",
    shape: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 2, col: 0 },
      { row: 2, col: 1 },
    ],
    credits: 1,
    energy: -7,
    location: "playground",
    color: "#ff7a45",
    weight: 8,
    names: ["社团例会", "志愿服务", "招聘宣讲", "运动会训练"],
  },
  {
    key: "meal",
    label: "快速吃饭",
    category: "meal",
    shape: [{ row: 0, col: 0 }],
    credits: 0,
    energy: 12,
    location: "canteen",
    color: "#2ecb71",
    weight: 6,
    names: ["食堂排队", "取快递顺手吃饭"],
  },
  {
    key: "nap",
    label: "午睡",
    category: "nap",
    shape: [{ row: 0, col: 0 }],
    credits: 0,
    energy: 15,
    location: "dorm",
    color: "#38bdf8",
    weight: 6,
    names: ["午睡", "课间回宿舍躺一会"],
  },
  {
    key: "earlyClass",
    label: "早八",
    category: "earlyClass",
    shape: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
    ],
    credits: 2,
    energy: -11,
    location: "teaching",
    color: "#ff4d4d",
    weight: 12,
    names: ["早八高数", "早八英语", "早八思政"],
    vertical: true,
  },
  {
    key: "longClass",
    label: "连堂",
    category: "longClass",
    shape: [
      { row: 0, col: 0 },
      { row: 1, col: 0 },
      { row: 2, col: 0 },
    ],
    credits: 3,
    energy: -14,
    location: "teaching",
    color: "#6366f1",
    weight: 8,
    names: ["三节连堂", "专业核心连堂", "实验理论连堂"],
    vertical: true,
  },
];

export const PIECE_MAP: Record<string, PieceDef> = Object.fromEntries(
  PIECES.map((p) => [p.key, p])
);

export const FREE_COURSES: FreeCourseDef[] = [
  {
    key: "freeNap",
    name: "十分钟午睡",
    energy: 12,
    credits: 0,
    reputation: 0,
    location: "dorm",
    color: "#38bdf8",
    desc: "闭眼十分钟，醒来已经是下午。",
  },
  {
    key: "freeMeal",
    name: "快速吃饭",
    energy: 14,
    credits: 0,
    reputation: 0,
    location: "canteen",
    color: "#2ecb71",
    desc: "食堂阿姨手不抖的那一天。",
  },
  {
    key: "freeWalk",
    name: "校园散步",
    energy: 9,
    credits: 0,
    reputation: 2,
    location: "playground",
    color: "#f59e0b",
    desc: "路过操场，突然觉得生活还有救。",
  },
  {
    key: "freeChat",
    name: "和朋友聊天",
    energy: 9,
    credits: 0,
    reputation: 1,
    location: "canteen",
    color: "#ff7a45",
    desc: "聊完之后更不想上课了。",
  },
  {
    key: "freeNotes",
    name: "整理笔记",
    energy: 4,
    credits: 1,
    reputation: 2,
    location: "library",
    color: "#14b8a6",
    desc: "笔记很漂亮，考试还是不会。",
  },
  {
    key: "freeLazy",
    name: "宿舍躺平",
    energy: 12,
    credits: 0,
    reputation: 1,
    location: "dorm",
    color: "#a855f7",
    desc: "躺平是当代大学生最后的倔强。",
  },
  {
    key: "freeHomework",
    name: "赶作业",
    energy: -5,
    credits: 2,
    reputation: 0,
    location: "library",
    color: "#6366f1",
    desc: "deadline 是第一生产力，学分是真的。",
  },
  {
    key: "freeCram",
    name: "刷题突击",
    energy: -7,
    credits: 3,
    reputation: 0,
    location: "library",
    color: "#a855f7",
    desc: "刷完这套题，人生毫无变化，但学分涨了。",
  },
  {
    key: "freeDuty",
    name: "社团值班",
    energy: -3,
    credits: 0,
    reputation: 3,
    location: "playground",
    color: "#ff7a45",
    desc: "在社团办公室坐了两小时，没人来，但态度满分。",
  },
];

export const FREE_MAP: Record<string, FreeCourseDef> = Object.fromEntries(
  FREE_COURSES.map((f) => [f.key, f])
);

export const FREE_PER_DAY_REP_CAP = 5;

export const WEEK_EVENTS = [
  "运动会",
  "暴雨停课",
  "期末考试周",
  "社团招新周",
  "开学第一周",
  "国庆调休周",
];

/** 整张课表会随机落在这些节假日期间 */
export const HOLIDAY_WEEKS = [
  { key: "nationalDay", name: "国庆长假", event: "国庆黄金周" },
  { key: "winter", name: "寒假", event: "寒假第一周" },
  { key: "summer", name: "暑假", event: "暑假小学期" },
  { key: "laborDay", name: "五一假期", event: "五一调休周" },
  { key: "newYear", name: "元旦假期", event: "元旦跨年周" },
];

/** 普通教学周的事件 */
export const NORMAL_WEEK_EVENTS = [
  "期末考试周",
  "暴雨停课",
  "社团招新周",
  "开学第一周",
  "运动会",
  "期中周",
  "招聘宣讲周",
];


