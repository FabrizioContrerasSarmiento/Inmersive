import { STORAGE_KEY, emptyProgress, normalizeProgress } from "./progressModel.js";

export const LOCAL_PROGRESS_PREFIX = "shrek-progress-v3";
export const LOCAL_INDEX_PREFIX = "shrek-progress-index-v3";
export const LEGACY_MIGRATION_KEY = "shrek-progress-legacy-migration-v1";

export function createGameId(now = Date.now(), randomId) {
  const suffix = randomId || globalThis.crypto?.randomUUID?.() || Math.random().toString(36).slice(2);
  return `${now}-${suffix}`.slice(0, 80);
}

export const localIndexKey = (uid) => `${LOCAL_INDEX_PREFIX}:${uid}`;
export const localProgressKey = (uid, gameId) => `${LOCAL_PROGRESS_PREFIX}:${uid}:${gameId}`;

export function readScopedProgress(storage, uid, createId = createGameId) {
  const gameId = storage.getItem(localIndexKey(uid));
  if (!gameId) return emptyProgress(0, false, createId());
  try {
    const progress = normalizeProgress(JSON.parse(storage.getItem(localProgressKey(uid, gameId)) || "null"));
    return progress.gameId === gameId ? progress : emptyProgress(0, false, createId());
  } catch {
    return emptyProgress(0, false, createId());
  }
}

export function writeScopedProgress(storage, uid, progress) {
  const normalized = normalizeProgress(progress);
  storage.setItem(localProgressKey(uid, normalized.gameId), JSON.stringify(normalized));
  storage.setItem(localIndexKey(uid), normalized.gameId);
  return normalized;
}

export function readLegacyProgress(storage) {
  if (storage.getItem(LEGACY_MIGRATION_KEY)) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const progress = normalizeProgress(JSON.parse(raw));
    return progress.completedLevels.length || Object.keys(progress.checkpoints).length || progress.startAtCover || progress.initialFilmSeen ? progress : null;
  } catch {
    return null;
  }
}

export function finishLegacyMigration(storage, result) {
  storage.setItem(LEGACY_MIGRATION_KEY, result);
}
