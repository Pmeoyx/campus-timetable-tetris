export type CampusLocation =
  | "dorm"
  | "teaching"
  | "lab"
  | "canteen"
  | "library"
  | "playground"
  | "hospital";

export type CourseCategory =
  | "lecture"
  | "lab"
  | "review"
  | "partTime"
  | "club"
  | "meal"
  | "nap"
  | "earlyClass"
  | "longClass"
  | "free";

export interface CellOffset {
  row: number;
  col: number;
}

/** 方块池中的一种课程定义 */
export interface PieceDef {
  key: string;
  label: string;
  category: CourseCategory;
  shape: CellOffset[];
  credits: number;
  energy: number;
  location: CampusLocation;
  color: string;
  weight: number;
  names: string[];
  /** 形状是 1×N 竖向时用于格子里竖排显示 */
  vertical?: boolean;
}

/** 自由课程定义（只放在自由槽或空格里） */
export interface FreeCourseDef {
  key: string;
  name: string;
  energy: number;
  credits: number;
  reputation: number;
  location: CampusLocation;
  color: string;
  desc: string;
}

/** 已经落到课表上的一块课程 */
export interface Placement {
  id: string;
  key: string;
  category: CourseCategory;
  name: string;
  /** 列：0=周一 */
  day: number;
  /** 起始行：0=08:00 */
  row: number;
  creditsDelta: number;
  energyDelta: number;
  location: CampusLocation;
  color: string;
  isConflict: boolean;
  conflictGroupId?: string;
  isFree?: boolean;
  holidayLabel?: string;
  /** 教务处强制预排的固定课程 */
  forced?: boolean;
}

export type DayTypeCode =
  | "workday"
  | "workWeek"
  | "weekend"
  | "holiday"
  | "makeupWorkday"
  | "special";

export interface DayInfo {
  type: DayTypeCode;
  typeLabel: string;
  /** 例：周一 12/14 */
  label: string;
  dateLabel: string;
  isHoliday: boolean;
  isWeekend: boolean;
  /** 特殊校园日，如「运动会」 */
  eventLabel?: string;
}

export interface WeekInfo {
  seed: string;
  days: DayInfo[];
  /** 本周大事件，如「期末考试周」 */
  weekEvent: string;
  /** 本周学分要求 */
  requiredCredits: number;
  /** 整周处于节假日期间时的假期名，如「国庆长假」 */
  holidayName?: string;
  /** 上周被强制排课时，本周预排的固定课程总学分 */
  forcedCredits?: number;
}

export type AdminWarningType = "callParent" | "forcedSchedule" | "criticize" | "delayGraduation";

export interface AdminWarning {
  type: AdminWarningType;
  title: string;
  text: string;
  shortfall: number;
}

export interface ActivePiece {
  def: PieceDef;
  name: string;
  /** 落在第几列 */
  day: number;
  /** 当前顶部行，可能为负数（在课表上空） */
  row: number;
}

export interface ConflictPreview {
  day: number;
  slots: number[];
  existingNames: string[];
  newName: string;
  groupCount: number;
}

export interface PlannerStats {
  reputation: number;
  credits: number;
  money: number;
}

export interface PlannerSnapshot extends PlannerStats {
  placements: Placement[];
  placedCount: number;
  phase: "falling" | "conflict" | "free" | "locked";
  freeTray: FreeTrayItem[];
}

export interface FreeTrayItem {
  uid: string;
  key: string;
}

export interface WeeklySchedule {
  id: string;
  title: string;
  creatorName: string;
  creatorNote: string;
  calendarSeed: string;
  simulationSeed: string;
  week: WeekInfo;
  placements: Placement[];
  freePlacements: Placement[];
  hiddenEnergy: number;
  energyTier: string;
  reputationAtLock: number;
  creditsAtLock: number;
  createdAt: string;
}

export interface TrialCounters {
  lateCount: number;
  sleepCount: number;
  conflictCount: number;
  hospitalCount: number;
}

export interface TrialStats extends TrialCounters {
  energy: number;
  credits: number;
  reputation: number;
  money: number;
}

export type TrialStepKind =
  | "start"
  | "move"
  | "decide"
  | "leave"
  | "class"
  | "free"
  | "late"
  | "sleep"
  | "clone"
  | "hospital"
  | "dayEnd"
  | "settle";

export interface TrialStep {
  id: string;
  kind: TrialStepKind;
  dayIndex: number;
  slotIndex: number;
  from?: CampusLocation;
  to: CampusLocation;
  title: string;
  text: string;
  duration: number;
  requiresAck?: boolean;
  /** 附加信息，例如分身失效时的课程列表 */
  detail?: string[];
  delta: {
    energy?: number;
    credits?: number;
    reputation?: number;
    money?: number;
  };
  /** 该步结束后的小人状态快照 */
  after: TrialStats;
}

export interface TrialResult extends TrialStats {
  suspended: boolean;
  badges: string[];
  resultTitle: string;
  /** 本周学分要求 */
  creditTarget: number;
  /** 未达标的学分缺口 */
  creditShortfall: number;
  /** 教务处警告 */
  warning: AdminWarning | null;
  /** 若触发强制排课，下周预排的固定课程学分 */
  forcedCredits: number;
}

export interface TrialRun {
  steps: TrialStep[];
  result: TrialResult;
  /** 试课用的完整课表，用于中途放弃时结算徽章 */
  placements: Placement[];
  days: DayInfo[];
}

export interface Review {
  id: string;
  scheduleId: string;
  sessionId: string;
  reviewerName: string;
  firstRating: number;
  firstTags: string[];
  firstComment: string;
  afterRating: number;
  afterComment: string;
  recommend: boolean;
  suggestPromote: boolean;
  trial: TrialResult;
  createdAt: string;
}

export interface PlazaMetrics {
  wantScore: number;
  aliveScore: number;
  promoteScore: number;
  realScore: number;
  contrast: string[];
  trialCount: number;
}

export interface PlazaEntry {
  schedule: WeeklySchedule;
  reviews: Review[];
}

export interface PlazaComment {
  id: string;
  scheduleId: string;
  sessionId: string;
  author: string;
  text: string;
  createdAt: string;
}

export interface PlazaPost {
  id: string;
  schedule: WeeklySchedule;
  likes: string[];
  comments: PlazaComment[];
  createdAt: string;
}

export type ScreenName =
  | "home"
  | "plan"
  | "reveal"
  | "trial"
  | "result"
  | "share"
  | "friend"
  | "plaza"
  | "profile";
