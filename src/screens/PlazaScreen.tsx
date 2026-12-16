import { useEffect, useMemo, useState } from "react";
import { ScheduleGrid } from "../components/ScheduleGrid";
import {
  addPostComment,
  fetchPlazaPosts,
  togglePostLike,
} from "../game/plaza";
import { KEYS, getSessionId, loadJSON, saveJSON } from "../game/share";
import type { PlazaComment, PlazaEntry, PlazaPost, WeeklySchedule } from "../types";

interface PlazaScreenProps {
  entries: PlazaEntry[];
  onOpen: (schedule: WeeklySchedule) => void;
  onBack: () => void;
}

type SortMode = "latest" | "likes" | "comments";

const SORTS: Array<{ key: SortMode; label: string }> = [
  { key: "latest", label: "最新发布" },
  { key: "likes", label: "最多点赞" },
  { key: "comments", label: "最多评论" },
];

interface DisplayCard {
  key: string;
  postId: string | null;
  schedule: WeeklySchedule;
  likes: string[];
  comments: PlazaComment[];
  createdAt: string;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes()
  ).padStart(2, "0")}`;
}

export function PlazaScreen({ entries, onOpen, onBack }: PlazaScreenProps) {
  const [sort, setSort] = useState<SortMode>("latest");
  const [posts, setPosts] = useState<PlazaPost[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [commentTarget, setCommentTarget] = useState<string | null>(null);
  const [commentAuthor, setCommentAuthor] = useState(
    () => loadJSON<string>(KEYS.nickname) ?? "路过的同学"
  );
  const [commentText, setCommentText] = useState("");

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchPlazaPosts();
      setPosts(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "加载失败");
      setPosts(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const cards = useMemo<DisplayCard[]>(() => {
    const remote: DisplayCard[] =
      posts && posts.length > 0
        ? posts.map((post) => ({
            key: `post_${post.id}`,
            postId: post.id,
            schedule: post.schedule,
            likes: post.likes ?? [],
            comments: post.comments ?? [],
            createdAt: post.createdAt ?? post.schedule.createdAt,
          }))
        : [];
    if (remote.length > 0) return remote;
    return entries.map((entry, index) => ({
      key: `local_${entry.schedule.id}_${index}`,
      postId: null,
      schedule: entry.schedule,
      likes: [],
      comments: [],
      createdAt: entry.schedule.createdAt,
    }));
  }, [posts, entries]);

  const sorted = useMemo(() => {
    const list = [...cards];
    if (sort === "likes") {
      list.sort((a, b) => b.likes.length - a.likes.length);
    } else if (sort === "comments") {
      list.sort((a, b) => b.comments.length - a.comments.length);
    } else {
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }
    return list;
  }, [cards, sort]);

  const sessionId = getSessionId();

  const applyUpdatedPost = (updated: PlazaPost) => {
    setPosts((prev) => (prev ? prev.map((p) => (p.id === updated.id ? updated : p)) : prev));
  };

  const handleLike = async (card: DisplayCard) => {
    if (!card.postId || busyKey) return;
    setActionError(null);
    setBusyKey(card.key);
    try {
      const updated = await togglePostLike(card.postId, sessionId);
      applyUpdatedPost(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "点赞失败");
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddComment = async (card: DisplayCard) => {
    if (!card.postId || busyKey) return;
    const text = commentText.trim();
    if (!text) return;
    setActionError(null);
    setBusyKey(card.key);
    try {
      const author = commentAuthor.trim().slice(0, 12) || "路过的同学";
      saveJSON(KEYS.nickname, author);
      const updated = await addPostComment(card.postId, {
        sessionId,
        author,
        text,
      });
      applyUpdatedPost(updated);
      setCommentText("");
      setCommentTarget(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "评论失败");
    } finally {
      setBusyKey(null);
    }
  };

  const usingFallback = !loading && (posts === null || posts.length === 0);

  return (
    <div className="screen plaza-screen">
      <header className="topbar">
        <div className="topbar-left">
          <button type="button" className="pill-btn" onClick={onBack} aria-label="返回上一页">
            ← 返回
          </button>
          <div>
            <p className="topbar-title">课表广场</p>
            <p className="topbar-sub">所有人公开的课表 · 互相点赞评论 · 试读别人的人生</p>
          </div>
        </div>
        <div className="topbar-right">
          <button type="button" className="pill-btn" onClick={() => void load()} disabled={loading}>
            {loading ? "加载中…" : "刷新"}
          </button>
        </div>
      </header>

      <div className="sort-row">
        {SORTS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={`sort-btn ${sort === item.key ? "sort-btn-on" : ""}`}
            onClick={() => setSort(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {error ? (
        <p className="plaza-banner plaza-banner-warn">
          线上广场连接失败（{error}），当前显示本地发布的课表和示例课表。
          <button type="button" className="link-btn" onClick={() => void load()}>
            重试
          </button>
        </p>
      ) : null}
      {!error && usingFallback && posts !== null ? (
        <p className="plaza-banner">线上广场还没有人发布课表，下面先展示示例课表。</p>
      ) : null}
      {actionError ? <p className="plaza-banner plaza-banner-warn">{actionError}</p> : null}

      {loading && posts === null ? (
        <p className="muted">正在加载课表广场…</p>
      ) : (
        <div className="plaza-grid">
          {sorted.map((card) => {
            const all = [...card.schedule.placements, ...card.schedule.freePlacements];
            const conflicts = new Set(
              all.filter((p) => p.conflictGroupId).map((p) => p.conflictGroupId)
            ).size;
            const liked = card.likes.includes(sessionId);
            return (
              <article key={card.key} className="plaza-card">
                <div className="plaza-head">
                  <div>
                    <h3>{card.schedule.title}</h3>
                    <span className="muted small">{card.schedule.creatorName}</span>
                  </div>
                  <span className="plaza-time">{formatTime(card.createdAt)}</span>
                </div>

                {card.schedule.creatorNote ? (
                  <p className="plaza-note">“{card.schedule.creatorNote}”</p>
                ) : null}

                <ScheduleGrid week={card.schedule.week} placements={all} hideLabels />

                <div className="plaza-meta">
                  <span className={conflicts > 0 ? "danger-text" : ""}>冲突 {conflicts}</span>
                  <span>学分要求 {card.schedule.week.requiredCredits}</span>
                  <span className="muted">{card.schedule.week.weekEvent}</span>
                  {card.postId ? null : <span className="muted">示例</span>}
                </div>

                <div className="plaza-actions">
                  <button
                    type="button"
                    className={`like-btn ${liked ? "like-btn-on" : ""}`}
                    disabled={!card.postId || busyKey === card.key}
                    onClick={() => void handleLike(card)}
                  >
                    {liked ? "♥" : "♡"} 点赞 {card.likes.length > 0 ? card.likes.length : ""}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={!card.postId}
                    onClick={() => {
                      setActionError(null);
                      setCommentText("");
                      setCommentTarget(card.key);
                    }}
                  >
                    评论 {card.comments.length > 0 ? card.comments.length : ""}
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => onOpen(card.schedule)}
                  >
                    试读这份课表
                  </button>
                </div>

                {card.postId ? null : (
                  <p className="muted small">线上广场暂时不可用，示例课表不支持点赞评论。</p>
                )}

                {card.comments.length > 0 ? (
                  <ul className="comment-list">
                    {card.comments.map((comment) => (
                      <li key={comment.id} className="comment-item">
                        <div>
                          <strong>{comment.author}</strong>
                          <span className="muted small"> · {formatTime(comment.createdAt)}</span>
                        </div>
                        <p>{comment.text}</p>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {commentTarget === card.key ? (
                  <div className="comment-form">
                    <input
                      value={commentAuthor}
                      maxLength={12}
                      placeholder="昵称"
                      onChange={(e) => setCommentAuthor(e.target.value)}
                    />
                    <textarea
                      value={commentText}
                      maxLength={120}
                      rows={2}
                      placeholder="说点什么…"
                      onChange={(e) => setCommentText(e.target.value)}
                    />
                    <div className="comment-actions">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => setCommentTarget(null)}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary"
                        disabled={!commentText.trim() || busyKey === card.key}
                        onClick={() => void handleAddComment(card)}
                      >
                        {busyKey === card.key ? "发送中…" : "发表评论"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      )}

      <div className="plaza-foot">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          ← 返回上一页
        </button>
      </div>
    </div>
  );
}
