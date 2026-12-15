import { useCallback, useEffect, useMemo, useState } from "react";
import { createWeek } from "./data/calendar";
import { createDemoEntries } from "./data/demo";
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
  const [plannerSave, setPlannerSave] = useState<PlannerSave | null>(() =>
    loadJSON<PlannerSave>(KEYS.planner)
  );
  const [schedule, setSchedule] = useState<WeeklySchedule | null>(() =>
    loadJSON<WeeklySchedule>(KEYS.schedule)
  );
  const [result, setResult] = useState<TrialResult | null>(() =>
    loadJSON<TrialResult>(KEYS.result)
  );
  const [reviews, setReviews] = useState<Review[]>(() => loadReviews());
  const [publishedList, setPublishedList] = useState<WeeklySchedule[]>(
    () => loadJSON<WeeklySchedule[]>(KEYS.saved) ?? []
  );
  const [friendSchedule, setFriendSchedule] = useState<WeeklySchedule | null>(null);
  const [friendOrigin, setFriendOrigin] = useState<ScreenName>("home");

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

  const startNewWeek = () => {
    const nextWeek = createWeek();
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
    setScreen("result");
  };

  const handleSaveReview = (review: Review) => {
    const next = [...reviews.filter((r) => r.id !== review.id), review];
    setReviews(next);
    saveReviews(next);
  };

  const handlePublish = () => {
    if (!schedule) return;
    if (publishedList.some((s) => s.id === schedule.id)) return;
    const next = [...publishedList, schedule];
    setPublishedList(next);
    saveJSON(KEYS.saved, next);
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
        onRestart={startNewWeek}
        onPlaza={() => setScreen("plaza")}
      />
    );
  }

  if (screen === "share" && schedule) {
    return (
      <ShareScreen
        schedule={schedule}
        published={publishedList.some((s) => s.id === schedule.id)}
        onPublish={handlePublish}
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
        onBack={() => setScreen("home")}
        onOpen={(item) => {
          setFriendSchedule(item);
          setFriendOrigin("plaza");
          setScreen("friend");
        }}
      />
    );
  }

  return (
    <HomeScreen
      onStart={startNewWeek}
      onPlaza={() => setScreen("plaza")}
      hasSession={Boolean(plannerSave)}
      onResume={resumePlanner}
      hasResult={Boolean(schedule && result)}
      onViewResult={() => setScreen("result")}
    />
  );
}
