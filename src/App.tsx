import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createWeek, normalizeWeek } from "./data/calendar";
import { createDemoEntries } from "./data/demo";
import { publishPost, updatePostSchedule } from "./game/plaza";
import {
  KEYS,
  loadJSON,
  loadReviews,
  readShareCodeFromUrl,
  decodeSchedule,
  getSessionId,
  removeKey,
  saveJSON,
  saveReviews,
} from "./game/share";
import { HomeScreen } from "./screens/HomeScreen";
import { PlanScreen } from "./screens/PlanScreen";
import { RevealScreen } from "./screens/RevealScreen";
import { TrialScreen } from "./screens/TrialScreen";
import { ResultScreen } from "./screens/ResultScreen";
import { ShareScreen } from "./screens/ShareScreen";
import { FriendScreen } from "./screens/FriendScreen";
import { PlazaScreen } from "./screens/PlazaScreen";
import { ProfileScreen } from "./screens/ProfileScreen";
import { recordRun } from "./game/profile";
import type {
  PlannerSnapshot,
  PlazaEntry,
  Review,
  ScreenName,
  TrialResult,
  WeekInfo,
  WeeklySchedule,
} from "./types";

interface PlannerSave {
  week: WeekInfo;
  snapshot: PlannerSnapshot;
}

export default function App() {
  const [screen, setScreen] = useState<ScreenName>("home");
  const [week, setWeek] = useState<WeekInfo | null>(null);
  const [plannerSave, setPlannerSave] = useState<PlannerSave | null>(() => {
    const saved = loadJSON<PlannerSave>(KEYS.planner);
    return saved ? { ...saved, week: normalizeWeek(saved.week) } : null;
  });
  const [schedule, setSchedule] = useState<WeeklySchedule | null>(() => {
    const saved = loadJSON<WeeklySchedule>(KEYS.schedule);
    return saved ? { ...saved, week: normalizeWeek(saved.week) } : null;
  });
  const [result, setResult] = useState<TrialResult | null>(() =>
    loadJSON<TrialResult>(KEYS.result)
  );
  const [reviews, setReviews] = useState<Review[]>(() => loadReviews());
  const [publishedList, setPublishedList] = useState<WeeklySchedule[]>(
    () => loadJSON<WeeklySchedule[]>(KEYS.saved) ?? []
  );
  const [friendSchedule, setFriendSchedule] = useState<WeeklySchedule | null>(null);
  const [friendOrigin, setFriendOrigin] = useState<ScreenName>("home");
  const [plazaOrigin, setPlazaOrigin] = useState<ScreenName>("home");
  const metaSyncTimer = useRef<number | null>(null);

  // 分享链接进入：先看第一眼评价页
  useEffect(() => {
    const code = readShareCodeFromUrl();
    if (!code) return;
    const decoded = decodeSchedule(code);
    if (decoded) {
      setFriendSchedule(decoded);
      setFriendOrigin("home");
      setScreen("friend");
    }
  }, []);

  const handleSnapshot = useCallback(
    (snapshot: PlannerSnapshot) => {
      if (!week) return;
      setPlannerSave({ week, snapshot });
      saveJSON(KEYS.planner, { week, snapshot });
    },
    [week]
  );

  const startNewWeek = (forcedCredits = 0) => {
    const nextWeek = createWeek(undefined, forcedCredits);
    setWeek(nextWeek);
    setPlannerSave(null);
    removeKey(KEYS.planner);
    removeKey(KEYS.schedule);
    removeKey(KEYS.result);
    setSchedule(null);
    setResult(null);
    setFriendSchedule(null);
    setScreen("plan");
  };

  const resumePlanner = () => {
    if (!plannerSave) return;
    setWeek(plannerSave.week);
    setScreen("plan");
  };

  const handleLocked = (locked: WeeklySchedule) => {
    setSchedule(locked);
    saveJSON(KEYS.schedule, locked);
    removeKey(KEYS.planner);
    setPlannerSave(null);
    setScreen("reveal");
  };

  const handleStartTrial = () => {
    if (!schedule) return;
    setScreen("trial");
  };

  const handleTrialFinish = (finished: TrialResult) => {
    setResult(finished);
    saveJSON(KEYS.result, finished);
    recordRun(finished);
    setScreen("result");
  };

  const handleSaveReview = (review: Review) => {
    const next = [...reviews.filter((r) => r.id !== review.id), review];
    setReviews(next);
    saveReviews(next);
  };

  const handlePublish = async () => {
    if (!schedule) return;
    await publishPost(schedule);
    if (!publishedList.some((s) => s.id === schedule.id)) {
      const next = [...publishedList, schedule];
      setPublishedList(next);
      saveJSON(KEYS.saved, next);
    }
  };

  const handleUpdateMeta = (
    fields: Partial<Pick<WeeklySchedule, "title" | "creatorName" | "creatorNote">>
  ) => {
    if (!schedule) return;
    const updated: WeeklySchedule = {
      ...schedule,
      title: fields.title ?? schedule.title,
      creatorName: fields.creatorName ?? schedule.creatorName,
      creatorNote: fields.creatorNote ?? schedule.creatorNote,
    };
    setSchedule(updated);
    saveJSON(KEYS.schedule, updated);
    if (publishedList.some((s) => s.id === updated.id)) {
      const nextList = publishedList.map((s) => (s.id === updated.id ? updated : s));
      setPublishedList(nextList);
      saveJSON(KEYS.saved, nextList);
      if (metaSyncTimer.current) window.clearTimeout(metaSyncTimer.current);
      metaSyncTimer.current = window.setTimeout(() => {
        void updatePostSchedule(updated).catch(() => {
          /* 线上同步失败时保留本地修改，下次发布可覆盖 */
        });
      }, 700);
    }
  };

  const openPlaza = (from: ScreenName) => {
    setPlazaOrigin(from);
    setScreen("plaza");
  };

  const leavePlaza = () => {
    if (plazaOrigin === "result" && schedule && result) {
      setScreen("result");
      return;
    }
    setScreen("home");
  };

  const plazaEntries: PlazaEntry[] = useMemo(() => {
    const local: PlazaEntry[] = publishedList.map((item) => ({
      schedule: item,
      reviews: reviews.filter((r) => r.scheduleId === item.id),
    }));
    const demos = createDemoEntries()
      .map((demo) => ({ schedule: demo.schedule, reviews: demo.reviews }))
      .filter((demo) => !local.some((item) => item.schedule.id === demo.schedule.id));
    return [...local, ...demos];
  }, [publishedList, reviews]);

  const existingFriendReview = friendSchedule
    ? reviews.find(
        (r) => r.scheduleId === friendSchedule.id && r.sessionId === getSessionId()
      ) ?? null
    : null;

  if (screen === "plan" && week) {
    return (
      <PlanScreen
        key={week.seed}
        week={week}
        initialSnapshot={plannerSave?.snapshot ?? null}
        onSnapshot={handleSnapshot}
        onLocked={handleLocked}
        onQuit={() => setScreen("home")}
      />
    );
  }

  if (screen === "reveal" && schedule) {
    return <RevealScreen schedule={schedule} onContinue={handleStartTrial} />;
  }

  if (screen === "trial" && schedule) {
    return <TrialScreen schedule={schedule} onFinish={handleTrialFinish} />;
  }

  if (screen === "result" && schedule && result) {
    return (
      <ResultScreen
        schedule={schedule}
        result={result}
        onShare={() => setScreen("share")}
        onRestart={() => startNewWeek(result.forcedCredits ?? 0)}
        onPlaza={() => openPlaza("result")}
        onBack={() => setScreen("home")}
      />
    );
  }

  if (screen === "share" && schedule) {
    return (
      <ShareScreen
        schedule={schedule}
        published={publishedList.some((s) => s.id === schedule.id)}
        onPublish={handlePublish}
        onUpdateMeta={handleUpdateMeta}
        onFriend={() => {
          setFriendSchedule(schedule);
          setFriendOrigin("share");
          setScreen("friend");
        }}
        onBack={() => setScreen(result ? "result" : "home")}
      />
    );
  }

  if (screen === "friend" && friendSchedule) {
    return (
      <FriendScreen
        key={friendSchedule.id}
        schedule={friendSchedule}
        existingReview={existingFriendReview}
        onSaveReview={handleSaveReview}
        onExit={() => {
          setFriendSchedule(null);
          setScreen(friendOrigin);
        }}
      />
    );
  }

  if (screen === "plaza") {
    return (
      <PlazaScreen
        entries={plazaEntries}
        onBack={leavePlaza}
        onOpen={(item) => {
          setFriendSchedule(item);
          setFriendOrigin("plaza");
          setScreen("friend");
        }}
      />
    );
  }

  if (screen === "profile") {
    return <ProfileScreen onBack={() => setScreen("home")} />;
  }

  return (
    <HomeScreen
      onStart={() => startNewWeek(result?.forcedCredits ?? 0)}
      onPlaza={() => openPlaza("home")}
      onProfile={() => setScreen("profile")}
      hasSession={Boolean(plannerSave)}
      onResume={resumePlanner}
      hasResult={Boolean(schedule && result)}
      onViewResult={() => setScreen("result")}
    />
  );
}
