import type { TrialResult } from "../types";
import { KEYS, loadJSON, saveJSON } from "./share";

export interface ProfileRun {
  at: string;
  title: string;
  badges: string[];
  credits: number;
  reputation: number;
}

export interface Profile {
  name: string;
  runs: ProfileRun[];
}

export const DEFAULT_PROFILE_NAME = "匿名同学";
const MAX_RUNS = 30;

export function loadProfile(): Profile {
  const saved = loadJSON<Profile>(KEYS.profile);
  if (!saved) return { name: DEFAULT_PROFILE_NAME, runs: [] };
  return {
    name: saved.name || DEFAULT_PROFILE_NAME,
    runs: Array.isArray(saved.runs) ? saved.runs : [],
  };
}

export function saveProfile(profile: Profile): void {
  saveJSON(KEYS.profile, profile);
}

export function currentProfileName(): string {
  return loadProfile().name;
}

/** 每完成一局，把称号和徽章记进个人主页 */
export function recordRun(result: TrialResult): Profile {
  const profile = loadProfile();
  const run: ProfileRun = {
    at: new Date().toISOString(),
    title: result.resultTitle,
    badges: result.badges,
    credits: result.credits,
    reputation: result.reputation,
  };
  const next: Profile = { ...profile, runs: [run, ...profile.runs].slice(0, MAX_RUNS) };
  saveProfile(next);
  return next;
}
