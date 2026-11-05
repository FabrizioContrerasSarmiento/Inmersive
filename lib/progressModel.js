import { levels } from "../data/levels.js";

export const STORAGE_KEY = "signal-88-progress";
export const PROGRESS_SCHEMA_VERSION = 4;
export const DEFAULT_GAME_ID = "initial-story";
export const emptyProgress = (resetAt = 0, startAtCover = false, gameId = DEFAULT_GAME_ID, initialFilmSeen = false) => ({
  schemaVersion: PROGRESS_SCHEMA_VERSION,
  gameId,
  completedLevels: [],
  checkpoints: {},
  resetAt,
  startAtCover,
  initialFilmSeen,
});

export function normalizedCheckpoint(level, stage) {
  // Saves at the retired seal resume at the last playable mirror phase.
  const current = level?.id === "castillo" && stage === 3 ? 2 : stage;
  return level && Number.isInteger(current) && current > 0 && current < level.phases ? current : 0;
}

export function normalizeProgress(value) {
  const result = emptyProgress();
  if (!value || typeof value !== "object") return result;
  if (![2, 3, PROGRESS_SCHEMA_VERSION].includes(value.schemaVersion)) {
    // A legacy object certifies its preceding journey. Preserve earned objects
    // without treating a later, isolated clue as completion of earlier chapters.
    const clues = new Set(Array.isArray(value) ? value : Array.isArray(value.clues) ? value.clues : []);
    for (const level of levels.filter((item) => item.clueId)) {
      if (!clues.has(level.clueId)) break;
      result.completedLevels = levels.slice(0, level.number).map((item) => item.id);
    }
    return result;
  }
  const saved = new Set(Array.isArray(value.completedLevels) ? value.completedLevels : []);
  for (const level of levels) {
    if (!saved.has(level.id)) break;
    result.completedLevels.push(level.id);
  }
  result.resetAt = Number.isSafeInteger(value.resetAt) && value.resetAt >= 0 ? value.resetAt : 0;
  result.gameId = [3, PROGRESS_SCHEMA_VERSION].includes(value.schemaVersion) && typeof value.gameId === "string" && value.gameId.length <= 80
    ? value.gameId
    : `legacy-${result.resetAt}`;
  result.startAtCover = value.startAtCover === true;
  result.initialFilmSeen = value.initialFilmSeen === true || result.completedLevels.length > 0;
  const active = levels[result.completedLevels.length];
  const checkpoint = normalizedCheckpoint(active, active && value.checkpoints?.[active.id]);
  if (checkpoint) result.checkpoints[active.id] = checkpoint;
  return result;
}

export function mergeProgress(local, remote) {
  const a = normalizeProgress(local), b = normalizeProgress(remote);
  // A reset is a new story: a late read from the previous story cannot restore it.
  if (a.resetAt !== b.resetAt) return a.resetAt > b.resetAt ? a : b;
  if (a.gameId !== b.gameId) {
    const score = (progress) => progress.completedLevels.length * 100
      + (Object.values(progress.checkpoints)[0] || 0)
      + (progress.initialFilmSeen ? 2 : 0)
      + (progress.startAtCover ? 1 : 0);
    return score(a) >= score(b) ? a : b;
  }
  const next = normalizeProgress({
    ...a,
    completedLevels: [...a.completedLevels, ...b.completedLevels],
    initialFilmSeen: a.initialFilmSeen || b.initialFilmSeen,
  });
  const active = levels[next.completedLevels.length];
  if (active) {
    const checkpoint = Math.max(a.checkpoints[active.id] || 0, b.checkpoints[active.id] || 0);
    if (checkpoint) next.checkpoints[active.id] = checkpoint;
  }
  return next;
}

export function mergeTransferredProgress(accountProgress, guestProgress) {
  const account = normalizeProgress(accountProgress), guest = normalizeProgress(guestProgress);
  const next = normalizeProgress({
    ...account,
    completedLevels: [...account.completedLevels, ...guest.completedLevels],
    startAtCover: account.startAtCover || guest.startAtCover,
    initialFilmSeen: account.initialFilmSeen || guest.initialFilmSeen,
  });
  const active = levels[next.completedLevels.length];
  if (active) {
    const checkpoint = Math.max(account.checkpoints[active.id] || 0, guest.checkpoints[active.id] || 0);
    if (checkpoint) next.checkpoints[active.id] = checkpoint;
  }
  return next;
}

export function pendingTransferProgress(transfer, userUid, destinationUid) {
  if (!userUid || !transfer || transfer.sourceUid === destinationUid) return null;
  return transfer.progress ?? null;
}

export function progressToGameState(progress) {
  const normalized = normalizeProgress(progress);
  return {
    schemaVersion: PROGRESS_SCHEMA_VERSION,
    gameId: normalized.gameId,
    completedLevels: normalized.completedLevels,
    pieces: collectedClues(normalized),
    checkpoints: normalized.checkpoints,
    decisions: {},
    book: { startAtCover: normalized.startAtCover, initialFilmSeen: normalized.initialFilmSeen },
    resetAt: normalized.resetAt,
  };
}

export function gameStateToProgress(value) {
  if (!value || typeof value !== "object") return emptyProgress();
  return normalizeProgress({
    schemaVersion: value.schemaVersion,
    gameId: value.gameId,
    completedLevels: value.completedLevels,
    checkpoints: value.checkpoints,
    resetAt: value.resetAt,
    startAtCover: value.book?.startAtCover,
    initialFilmSeen: value.book?.initialFilmSeen,
  });
}

export const collectedClues = (progress) => levels.filter((level) => level.clueId && progress.completedLevels.includes(level.id)).map((level) => level.clueId);

export function completeProgress(progress, id) {
  if (progress.completedLevels.includes(id)) return progress; // idempotent
  const level = levels[progress.completedLevels.length];
  if (!level?.ready || level.id !== id) return progress;
  return { ...progress, completedLevels: [...progress.completedLevels, id], checkpoints: {}, startAtCover: false, initialFilmSeen: true };
}

export function markInitialFilmSeen(progress) {
  if (progress.initialFilmSeen) return progress;
  return { ...progress, initialFilmSeen: true };
}

export function checkpointProgress(progress, id, stage) {
  const level = levels[progress.completedLevels.length];
  const previous = progress.checkpoints[id] || 0;
  if (!level?.ready || level.id !== id || stage !== previous + 1 || stage >= level.phases) return progress;
  return { ...progress, checkpoints: { [id]: stage } };
}
