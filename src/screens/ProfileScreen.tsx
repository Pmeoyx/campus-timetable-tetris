import { useState } from "react";
import { ALL_BADGES, ALL_TITLES } from "../game/badges";
import { DEFAULT_PROFILE_NAME, loadProfile, saveProfile } from "../game/profile";

interface ProfileScreenProps {
  onBack: () => void;
}

export function ProfileScreen({ onBack }: ProfileScreenProps) {
  const [profile, setProfile] = useState(() => loadProfile());
  const [draft, setDraft] = useState(() => loadProfile().name);

  const saveName = () => {
    const name = draft.trim().slice(0, 12) || DEFAULT_PROFILE_NAME;
    const next = { ...profile, name };
    setProfile(next);
    saveProfile(next);
    setDraft(name);
  };

  const runs = profile.runs;
  const titleSet = new Set(runs.map((run) => run.title));
  const badgeSet = new Set(runs.flatMap((run) => run.badges));
  const totalCredits = runs.reduce((sum, run) => sum + run.credits, 0);
  const bestCredits = runs.reduce((best, run) => Math.max(best, run.credits), 0);
  const avgReputation = runs.length
    ? Math.round(runs.reduce((sum, run) => sum + run.reputation, 0) / runs.length)
    : 0;

  return (
    <div className="screen profile-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="pill-btn" onClick={onBack} aria-label="返回首页">
            ← 返回
          </button>
          <div>
            <p className="topbar-title">个人主页</p>
            <p className="topbar-sub">称号与徽章记录在这台设备上</p>
          </div>
        </div>
      </header>

      <div className="profile-body">
        <section className="profile-card">
          <p className="panel-label">我的名字</p>
          <div className="profile-name-row">
            <input
              value={draft}
              maxLength={12}
              placeholder="给自己起个名字"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") saveName();
              }}
            />
            <button type="button" className="btn btn-primary" onClick={saveName}>
              保存
            </button>
          </div>
          <p className="muted small">保存后，新排的课表会用这个名字署名，也能在礼物卡里再改。</p>
        </section>

        <section className="profile-stats">
          <div className="profile-stat">
            <span>完成周数</span>
            <strong>{runs.length}</strong>
          </div>
          <div className="profile-stat">
            <span>最高学分</span>
            <strong>{bestCredits}</strong>
          </div>
          <div className="profile-stat">
            <span>累计学分</span>
            <strong>{totalCredits}</strong>
          </div>
          <div className="profile-stat">
            <span>平均信誉</span>
            <strong>{avgReputation}</strong>
          </div>
        </section>

        <section className="profile-card">
          <p className="panel-label">
            称号图鉴 {titleSet.size} / {ALL_TITLES.length}
          </p>
          <div className="chip-grid">
            {ALL_TITLES.map((title) => (
              <span
                key={title}
                className={`chip${titleSet.has(title) ? " chip-owned" : ""}`}
                title={titleSet.has(title) ? title : "还未获得"}
              >
                {titleSet.has(title) ? title : "? ? ?"}
              </span>
            ))}
          </div>
        </section>

        <section className="profile-card">
          <p className="panel-label">
            徽章图鉴 {badgeSet.size} / {ALL_BADGES.length}
          </p>
          <div className="chip-grid">
            {ALL_BADGES.map((badge) => (
              <span
                key={badge}
                className={`chip${badgeSet.has(badge) ? " chip-owned" : ""}`}
                title={badgeSet.has(badge) ? badge : "还未获得"}
              >
                {badgeSet.has(badge) ? badge : "? ? ?"}
              </span>
            ))}
          </div>
        </section>

        <section className="profile-card">
          <p className="panel-label">最近记录</p>
          {runs.length === 0 ? (
            <p className="muted small">还没跑完任何一周，先去排一张课表吧。</p>
          ) : (
            <ul className="profile-runs">
              {runs.slice(0, 10).map((run, index) => (
                <li key={`${run.at}-${index}`}>
                  <span className="run-title">{run.title}</span>
                  <span className="run-meta">
                    {new Date(run.at).toLocaleDateString("zh-CN")} · 学分 {run.credits} · 信誉{" "}
                    {run.reputation}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
