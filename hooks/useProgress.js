"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { levels, canVisitLevel } from "@/data/levels";
import {
  collectedClues,
  completeProgress,
  checkpointProgress,
  emptyProgress,
  gameStateToProgress,
  mergeProgress,
  mergeTransferredProgress,
  markInitialFilmSeen,
  normalizeProgress,
  progressToGameState,
} from "@/lib/progressModel";
import {
  createGameId,
  finishLegacyMigration,
  readLegacyProgress,
  readScopedProgress,
  writeScopedProgress,
} from "@/lib/progressStorage";
import { DEBUG_UNLOCK_LEVELS } from "@/lib/debugMode";
import { DEBUG_PROGRESS_KEY, emptyDebugProgress, normalizeDebugProgress, completeDebugProgress, checkpointDebugProgress } from "@/lib/debugProgress";
import { completionSummary } from "@/lib/levelCompletion";
import { getFirebaseServices } from "@/lib/firebase";
import { useAuth } from "@/components/AuthProvider";

const ProgressContext = createContext(null);
const LOCAL_DEVICE_UID = "local-device";
const sameProgress = (a, b) => JSON.stringify(progressToGameState(a)) === JSON.stringify(progressToGameState(b));
const hasProgress = (progress) => progress.completedLevels.length > 0 || Object.keys(progress.checkpoints).length > 0 || progress.startAtCover || progress.initialFilmSeen;

function readDebug() {
  try { return normalizeDebugProgress(JSON.parse(window.sessionStorage.getItem(DEBUG_PROGRESS_KEY) || "null")); }
  catch { return emptyDebugProgress(); }
}

function useProgressState() {
  const pathname = usePathname();
  const { authError, confirmExistingAccount, firebaseConfigured, ready: authReady, user } = useAuth();
  const userUid = user?.uid || null;
  const previousPath = useRef(pathname);
  const progressRef = useRef(emptyProgress());
  const debugRef = useRef(emptyDebugProgress());
  const storageUidRef = useRef(LOCAL_DEVICE_UID);
  const remoteRef = useRef(null);
  const transferRef = useRef(null);
  const generation = useRef(0);
  const [progress, setProgress] = useState(emptyProgress);
  const [debugProgress, setDebugProgress] = useState(emptyDebugProgress);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [ready, setReady] = useState(false);
  const [loadedUid, setLoadedUid] = useState(null);
  const [syncState, setSyncState] = useState(DEBUG_UNLOCK_LEVELS ? "test" : firebaseConfigured ? "connecting" : "local");
  const [syncError, setSyncError] = useState("");
  const [hasPendingWrites, setHasPendingWrites] = useState(false);
  const [legacyProgress, setLegacyProgress] = useState(null);
  const [retryToken, setRetryToken] = useState(0);

  const saveLocal = useCallback((next, uid = storageUidRef.current) => {
    try { writeScopedProgress(window.localStorage, uid, next); setStorageAvailable(true); return true; }
    catch { setStorageAvailable(false); return false; }
  }, []);

  const writeRemote = useCallback((next, reference = remoteRef.current) => {
    if (!reference || DEBUG_UNLOCK_LEVELS) return Promise.resolve();
    setSyncState("saving");
    setHasPendingWrites(true);
    return setDoc(reference, { ...progressToGameState(next), updatedAt: serverTimestamp() }, { merge: false })
      .catch((error) => {
        setSyncError(error?.code || "firestore/write-failed");
        setSyncState("error");
        throw error;
      });
  }, []);

  const commit = useCallback((next) => {
    progressRef.current = next;
    setProgress(next);
    saveLocal(next);
    void writeRemote(next).catch(() => {});
  }, [saveLocal, writeRemote]);

  const commitDebug = useCallback((next) => {
    debugRef.current = next;
    setDebugProgress(next);
    try { window.sessionStorage.setItem(DEBUG_PROGRESS_KEY, JSON.stringify(next)); }
    catch { /* La pestaña conserva el estado de prueba en memoria. */ }
  }, []);

  useEffect(() => {
    if (previousPath.current === "/prologo" && pathname !== "/prologo") {
      if (DEBUG_UNLOCK_LEVELS && debugRef.current.startAtCover) commitDebug({ ...debugRef.current, startAtCover: false });
      else if (!DEBUG_UNLOCK_LEVELS && progressRef.current.startAtCover) commit({ ...progressRef.current, startAtCover: false });
    }
    previousPath.current = pathname;
  }, [pathname, commit, commitDebug]);

  useEffect(() => {
    if (DEBUG_UNLOCK_LEVELS) {
      const saved = readDebug();
      debugRef.current = saved;
      progressRef.current = emptyProgress();
      queueMicrotask(() => {
        setDebugProgress(saved);
        setProgress(progressRef.current);
        setLegacyProgress(null);
        setHasPendingWrites(false);
        setSyncState("test");
        setLoadedUid("debug");
        setReady(true);
      });
      return;
    }

    generation.current += 1;
    const observedGeneration = generation.current;
    remoteRef.current = null;
    progressRef.current = emptyProgress();
    queueMicrotask(() => {
      if (generation.current !== observedGeneration) return;
      setProgress(progressRef.current);
      setLoadedUid(null);
      setReady(false);
      setHasPendingWrites(false);
      setSyncError("");
    });

    if (!authReady) {
      queueMicrotask(() => { if (generation.current === observedGeneration) setSyncState(firebaseConfigured ? "connecting" : "local"); });
      return;
    }

    const uid = userUid || LOCAL_DEVICE_UID;
    storageUidRef.current = uid;
    let local;
    try {
      local = readScopedProgress(window.localStorage, uid);
      const legacy = readLegacyProgress(window.localStorage);
      queueMicrotask(() => {
        if (generation.current !== observedGeneration) return;
        setLegacyProgress(legacy);
        setStorageAvailable(true);
      });
    } catch {
      local = emptyProgress(0, false, createGameId());
      queueMicrotask(() => {
        if (generation.current !== observedGeneration) return;
        setLegacyProgress(null);
        setStorageAvailable(false);
      });
    }

    const transfer = userUid && transferRef.current?.sourceUid !== uid ? transferRef.current.progress : null;
    if (transfer) transferRef.current = null;
    progressRef.current = local;
    queueMicrotask(() => {
      if (generation.current !== observedGeneration) return;
      setProgress(local);
      setLoadedUid(uid);
    });

    if (!firebaseConfigured || !userUid) {
      queueMicrotask(() => {
        if (generation.current !== observedGeneration) return;
        setSyncState("local");
        setReady(true);
      });
      return;
    }

    const services = getFirebaseServices();
    if (!services) {
      queueMicrotask(() => {
        if (generation.current !== observedGeneration) return;
        setSyncState("local"); setReady(true);
      });
      return;
    }
    const reference = doc(services.db, "users", uid, "gameState", "main");
    const legacyReference = doc(services.db, "progress", uid);
    remoteRef.current = reference;
    queueMicrotask(() => { if (generation.current === observedGeneration) setSyncState("connecting"); });
    let transferProgress = transfer, legacyChecked = false;
    const fallback = window.setTimeout(() => {
      if (generation.current === observedGeneration) { setReady(true); setSyncState((state) => state === "connecting" ? "offline" : state); }
    }, 5000);

    const unsubscribe = onSnapshot(reference, { includeMetadataChanges: true }, (snapshot) => {
      if (generation.current !== observedGeneration) return;
      let merged = progressRef.current;
      if (snapshot.exists()) merged = mergeProgress(merged, gameStateToProgress(snapshot.data()));
      if (transferProgress) {
        merged = mergeTransferredProgress(merged, transferProgress);
        transferProgress = null;
      }
      if (!sameProgress(progressRef.current, merged)) {
        progressRef.current = merged;
        setProgress(merged);
      }
      saveLocal(merged, uid);

      const pending = snapshot.metadata.hasPendingWrites;
      setHasPendingWrites(pending);
      setSyncError("");
      setSyncState(pending ? "saving" : snapshot.metadata.fromCache ? "offline" : "saved");
      setReady(true);
      window.clearTimeout(fallback);

      const serverConfirmedMissing = !snapshot.exists() && !snapshot.metadata.fromCache;
      const remoteNeedsMerge = snapshot.exists() && !sameProgress(merged, gameStateToProgress(snapshot.data()));
      if (!pending && serverConfirmedMissing && !legacyChecked) {
        legacyChecked = true;
        void getDoc(legacyReference).then((legacySnapshot) => {
          if (generation.current !== observedGeneration) return;
          const migrated = legacySnapshot.exists()
            ? mergeTransferredProgress(progressRef.current, normalizeProgress(legacySnapshot.data()))
            : progressRef.current;
          progressRef.current = migrated;
          setProgress(migrated);
          saveLocal(migrated, uid);
          return writeRemote(migrated, reference);
        }).catch(() => writeRemote(progressRef.current, reference).catch(() => {}));
      } else if (!pending && remoteNeedsMerge) void writeRemote(merged, reference).catch(() => {});
    }, (error) => {
      if (generation.current !== observedGeneration) return;
      window.clearTimeout(fallback);
      setSyncError(error?.code || "firestore/listen-failed");
      setSyncState("error");
      setReady(true);
    });

    return () => {
      window.clearTimeout(fallback);
      unsubscribe();
      if (remoteRef.current === reference) remoteRef.current = null;
    };
  }, [authReady, firebaseConfigured, retryToken, saveLocal, userUid, writeRemote]);

  const completeLevel = useCallback((id) => {
    if (DEBUG_UNLOCK_LEVELS) {
      const next = completeDebugProgress(debugRef.current, id);
      if (next !== debugRef.current) commitDebug(next);
      return { completed: next.completedLevels.includes(id), allLevelsCompleted: completionSummary(next.completedLevels).allLevelsCompleted };
    }
    const previous = progressRef.current;
    const next = completeProgress(previous, id);
    if (next !== previous) commit(next);
    return { completed: next.completedLevels.includes(id), allLevelsCompleted: completionSummary(next.completedLevels).allLevelsCompleted };
  }, [commit, commitDebug]);

  const saveCheckpoint = useCallback((id, stage) => {
    if (DEBUG_UNLOCK_LEVELS) {
      const next = checkpointDebugProgress(debugRef.current, id, stage);
      if (next !== debugRef.current) commitDebug(next);
      return;
    }
    const next = checkpointProgress(progressRef.current, id, stage);
    if (next !== progressRef.current) commit(next);
  }, [commit, commitDebug]);

  const resetExperience = useCallback(async () => {
    if (DEBUG_UNLOCK_LEVELS) {
      commitDebug({ ...emptyDebugProgress(), startAtCover: true });
      return;
    }
    const reset = emptyProgress(Math.max(Date.now(), progressRef.current.resetAt + 1), true, createGameId());
    commit(reset);
  }, [commit, commitDebug]);

  const rememberInitialFilm = useCallback(() => {
    if (DEBUG_UNLOCK_LEVELS) {
      if (!debugRef.current.initialFilmSeen) commitDebug({ ...debugRef.current, initialFilmSeen: true });
      return;
    }
    const next = markInitialFilmSeen(progressRef.current);
    if (next !== progressRef.current) commit(next);
  }, [commit, commitDebug]);

  const confirmAccountMerge = useCallback(async () => {
    transferRef.current = { sourceUid: storageUidRef.current, progress: progressRef.current };
    try { return await confirmExistingAccount(); }
    catch (error) { transferRef.current = null; throw error; }
  }, [confirmExistingAccount]);

  const importLegacyProgress = useCallback(() => {
    if (!legacyProgress || DEBUG_UNLOCK_LEVELS) return;
    const merged = mergeTransferredProgress(progressRef.current, legacyProgress);
    commit(merged);
    try { finishLegacyMigration(window.localStorage, `imported:${storageUidRef.current}`); } catch { /* Ya quedó importado en memoria. */ }
    setLegacyProgress(null);
  }, [commit, legacyProgress]);

  const dismissLegacyProgress = useCallback(() => {
    try { finishLegacyMigration(window.localStorage, "dismissed"); } catch { /* No bloquea el juego. */ }
    setLegacyProgress(null);
  }, []);

  const retrySync = useCallback(() => setRetryToken((value) => value + 1), []);
  const mapCompletedLevels = DEBUG_UNLOCK_LEVELS ? debugProgress.completedLevels : progress.completedLevels;
  const { allLevelsCompleted } = useMemo(() => completionSummary(mapCompletedLevels), [mapCompletedLevels]);
  const discovered = useMemo(() => new Set(collectedClues({ completedLevels: mapCompletedLevels })), [mapCompletedLevels]);

  return {
    adventureComplete: allLevelsCompleted,
    authError,
    canEnterLevel: (id) => canVisitLevel(id, mapCompletedLevels),
    checkpoints: DEBUG_UNLOCK_LEVELS ? debugProgress.checkpoints : progress.checkpoints,
    completedLevels: mapCompletedLevels,
    completeLevel,
    confirmAccountMerge,
    currentLevel: levels[mapCompletedLevels.length] || null,
    dismissLegacyProgress,
    discovered,
    firebaseConfigured,
    hasGuestProgress: hasProgress(progress),
    hasPendingWrites,
    importLegacyProgress,
    initialFilmSeen: DEBUG_UNLOCK_LEVELS ? debugProgress.initialFilmSeen : progress.initialFilmSeen,
    legacyProgressAvailable: Boolean(legacyProgress),
    mapCompletedLevels,
    rememberInitialFilm,
    ready: ready && (DEBUG_UNLOCK_LEVELS ? loadedUid === "debug" : loadedUid === (userUid || LOCAL_DEVICE_UID)),
    resetExperience,
    retrySync,
    saveCheckpoint,
    startAtCover: DEBUG_UNLOCK_LEVELS ? debugProgress.startAtCover : progress.startAtCover,
    storageAvailable,
    syncError,
    syncState,
  };
}

export function ProgressProvider({ children }) {
  const progress = useProgressState();
  return createElement(ProgressContext.Provider, { value: progress }, children);
}

export function useProgress() {
  const progress = useContext(ProgressContext);
  if (!progress) throw new Error("useProgress requiere ProgressProvider");
  return progress;
}
