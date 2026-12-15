import type { PlazaComment, PlazaPost, WeeklySchedule } from "../types";
import { makeId } from "./rng";

/**
 * 课表广场共享存储：MantleDB 公开命名空间（无需账号，CORS 开放，任何参与者都能读写）
 * 数据模型：
 *   index          -> { ids: string[] } 已发布的课表 id 列表
 *   posts/<id>     -> PlazaPost 单条帖子（课表 + 点赞 + 评论）
 */
const BASE = "https://mantledb.sh/v2/campus-timetable-tetris-plaza";
const INDEX_PATH = "index";

function postPath(id: string): string {
  return `posts/${encodeURIComponent(id)}`;
}

async function getJSON<T>(path: string): Promise<T | null> {
  const res = await fetch(`${BASE}/${path}`, { method: "GET", cache: "no-store" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`读取失败 (${res.status})`);
  const data = (await res.json()) as T;
  if (data && typeof data === "object" && "error" in (data as Record<string, unknown>)) {
    throw new Error(String((data as Record<string, unknown>).error));
  }
  return data;
}

async function postJSON(path: string, body: unknown): Promise<void> {
  const res = await fetch(`${BASE}/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`写入失败 (${res.status})`);
}

function isPost(value: unknown): value is PlazaPost {
  if (!value || typeof value !== "object") return false;
  const post = value as Partial<PlazaPost>;
  return Boolean(
    post.id &&
      post.schedule &&
      typeof post.schedule === "object" &&
      Array.isArray(post.schedule.placements) &&
      post.schedule.week &&
      Array.isArray(post.likes) &&
      Array.isArray(post.comments)
  );
}

async function readIndex(): Promise<string[]> {
  const index = await getJSON<{ ids?: string[] }>(INDEX_PATH);
  return Array.isArray(index?.ids) ? index.ids : [];
}

async function addToIndex(id: string): Promise<void> {
  const ids = await readIndex();
  if (ids.includes(id)) return;
  await postJSON(INDEX_PATH, { ids: [...ids, id] });
}

export async function fetchPlazaPosts(): Promise<PlazaPost[]> {
  const ids = await readIndex();
  if (ids.length === 0) return [];
  const posts = await Promise.all(
    ids.map(async (id) => {
      try {
        const post = await getJSON<PlazaPost>(postPath(id));
        return isPost(post) ? post : null;
      } catch {
        return null;
      }
    })
  );
  return posts
    .filter((p): p is PlazaPost => Boolean(p))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function publishPost(schedule: WeeklySchedule): Promise<void> {
  const existing = await getJSON<PlazaPost>(postPath(schedule.id));
  const post: PlazaPost = isPost(existing)
    ? { ...existing, schedule }
    : {
        id: schedule.id,
        schedule,
        likes: [],
        comments: [],
        createdAt: new Date().toISOString(),
      };
  await postJSON(postPath(schedule.id), post);
  await addToIndex(schedule.id);
}

/** 课表定稿信息（名称/昵称/留言）修改后，同步更新广场里的同一份帖子 */
export async function updatePostSchedule(schedule: WeeklySchedule): Promise<void> {
  const existing = await getJSON<PlazaPost>(postPath(schedule.id));
  if (!isPost(existing)) return;
  await postJSON(postPath(schedule.id), { ...existing, schedule });
}

export async function togglePostLike(postId: string, sessionId: string): Promise<PlazaPost> {
  const existing = await getJSON<PlazaPost>(postPath(postId));
  if (!isPost(existing)) throw new Error("帖子不存在或已被删除");
  const liked = existing.likes.includes(sessionId);
  const updated: PlazaPost = {
    ...existing,
    likes: liked
      ? existing.likes.filter((id) => id !== sessionId)
      : [...existing.likes, sessionId],
  };
  await postJSON(postPath(postId), updated);
  return updated;
}

export async function addPostComment(
  postId: string,
  input: { sessionId: string; author: string; text: string }
): Promise<PlazaPost> {
  const existing = await getJSON<PlazaPost>(postPath(postId));
  if (!isPost(existing)) throw new Error("帖子不存在或已被删除");
  const comment: PlazaComment = {
    id: makeId("pc"),
    scheduleId: postId,
    sessionId: input.sessionId,
    author: input.author.trim().slice(0, 12) || "路过的同学",
    text: input.text.trim().slice(0, 120),
    createdAt: new Date().toISOString(),
  };
  const updated: PlazaPost = { ...existing, comments: [...existing.comments, comment] };
  await postJSON(postPath(postId), updated);
  return updated;
}
