"use client";

import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { levels, canVisitLevel } from "@/data/levels";
import { STORAGE_KEY, emptyProgress, normalizeProgress, mergeProgress, collectedClues, completeProgress, checkpointProgress } from "@/lib/progressModel";
import { DEBUG_UNLOCK_LEVELS } from "@/lib/debugMode";
import { DEBUG_PROGRESS_KEY, emptyDebugProgress, normalizeDebugProgress, completeDebugProgress, checkpointDebugProgress } from "@/lib/debugProgress";
import { completionSummary } from "@/lib/levelCompletion";
import { getFirebaseServices, hasFirebaseConfig } from "@/lib/firebase";

const ProgressContext = createContext(null);
function readLocal() {
  try { return normalizeProgress(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null")); }
  catch { return emptyProgress(); }
}
function saveLocal(progress) {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); return true; }
  catch { return false; }
}
function readDebug() {
  try { return normalizeDebugProgress(JSON.parse(window.sessionStorage.getItem(DEBUG_PROGRESS_KEY) || "null")); }
  catch { return emptyDebugProgress(); }
}

function getProvider(user) {
  if (user.isAnonymous) return "anonymous";
  return user.providerData[0]?.providerId || "password";
}

async function saveUserProfile(user, db) {
  const userRef = doc(db, "users", user.uid);
  const snapshot = await getDoc(userRef);
  const profile = {
    userId: user.uid,
    email: user.email || null,
    displayName: user.displayName || null,
    photoURL: user.photoURL || null,
    isAnonymous: user.isAnonymous,
    authProvider: getProvider(user),
    lastLoginAt: serverTimestamp(),
  };
  if (!snapshot.exists()) profile.createdAt = serverTimestamp();
  await setDoc(userRef, profile, { merge: true });
}

function useProgressState() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const [progress, setProgress] = useState(emptyProgress);
  const progressRef = useRef(emptyProgress());
  const [debugProgress, setDebugProgress] = useState(emptyDebugProgress);
  const debugRef = useRef(emptyDebugProgress());
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [ready, setReady] = useState(false);
  const [syncState, setSyncState] = useState(hasFirebaseConfig ? "connecting" : "local");
  const remoteUserRef = useRef(null);
  const writeQueue = useRef(Promise.resolve());
  const generation = useRef(0);
  const pendingRemoteReset = useRef(false);
  const resetSnapshot = useRef(null);
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const saveRemote = useCallback((user, nextProgress, replace = false) => {
    const { db } = getFirebaseServices();
    const write = writeQueue.current.catch(() => {}).then(() => setDoc(
      doc(db, "progress", user.uid),
      { userId: user.uid, authProvider: getProvider(user), ...nextProgress, clues: collectedClues(nextProgress), updatedAt: serverTimestamp() },
      { merge: !replace },
    ));
    writeQueue.current = write;
    return write;
  }, []);

  const commit = useCallback((next) => {
    progressRef.current = next;
    setProgress(next);
    setStorageAvailable(saveLocal(next));
    const user = remoteUserRef.current;
    if (user) saveRemote(user, next).catch(() => setSyncState("local"));
  }, [saveRemote]);

  const commitDebug = useCallback((next) => {
    debugRef.current = next;
    setDebugProgress(next);
    try { window.sessionStorage.setItem(DEBUG_PROGRESS_KEY, JSON.stringify(next)); }
    catch { /* The current tab still keeps the test state in memory. */ }
  }, []);

  useEffect(() => {
    if (previousPath.current === "/prologo" && pathname !== "/prologo") {
      if (DEBUG_UNLOCK_LEVELS && debugRef.current.startAtCover) commitDebug({ ...debugRef.current, startAtCover: false });
      else if (!DEBUG_UNLOCK_LEVELS && progressRef.current.startAtCover) commit({ ...progressRef.current, startAtCover: false });
    }
    previousPath.current = pathname;
  }, [pathname, commit, commitDebug]);

  useEffect(() => {
    const savedDebug = DEBUG_UNLOCK_LEVELS ? readDebug() : null;
    if (savedDebug) debugRef.current = savedDebug;
    const localProgress = DEBUG_UNLOCK_LEVELS ? emptyProgress() : readLocal();
    progressRef.current = localProgress;
    const stored = DEBUG_UNLOCK_LEVELS || saveLocal(localProgress);
    const hydrateLocal = window.setTimeout(() => {
      if (savedDebug) setDebugProgress(savedDebug);
      setProgress(progressRef.current);
      setReady(true);
      setStorageAvailable(stored);
    }, 0);
    if (!hasFirebaseConfig) return () => window.clearTimeout(hydrateLocal);

    const { auth, db } = getFirebaseServices();
    let disposed = false;
    const connectionTimeout = window.setTimeout(() => {
      if (!disposed) setSyncState((current) => current === "connecting" ? "local" : current);
    }, 8000);
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (disposed) return;
      if (!user) {
        remoteUserRef.current = null;
        setAuthUser(null);
        try {
          setSyncState("connecting");
          await signInAnonymously(auth);
        } catch (error) {
          console.warn("No se pudo iniciar la sesion anonima.", error);
          setAuthError(error.code || "auth/anonymous-sign-in-failed");
          setSyncState("local");
        }
        return;
      }

      const observedGeneration = generation.current;
      remoteUserRef.current = user;
      setAuthUser(user);
      try {
        setSyncState("connecting");
        if (DEBUG_UNLOCK_LEVELS) {
          setAuthError("");
          setSyncState("cloud");
          return;
        }
        await saveUserProfile(user, db);
        if (disposed) return;
        if (pendingRemoteReset.current) {
          await saveRemote(user, resetSnapshot.current, true);
          pendingRemoteReset.current = false;
          if (disposed) return;
          setSyncState("cloud");
          return;
        }
        const snapshot = await getDoc(doc(db, "progress", user.uid));
        if (disposed || observedGeneration !== generation.current || pendingRemoteReset.current) return;
        const remoteProgress = snapshot.exists() ? snapshot.data() : emptyProgress();
        const merged = mergeProgress(progressRef.current, remoteProgress);
        progressRef.current = merged;
        setProgress(merged);
        setStorageAvailable(saveLocal(merged));
        if (JSON.stringify(merged) !== JSON.stringify(remoteProgress)) await saveRemote(user, merged);
        if (disposed || observedGeneration !== generation.current) return;
        setAuthError("");
        setSyncState("cloud");
      } catch (error) {
        if (disposed) return;
        console.warn("No se pudo sincronizar con Firebase.", error);
        setAuthError(error.code || "firestore/sync-failed");
        setSyncState("local");
      }
    });
    return () => { disposed = true; window.clearTimeout(hydrateLocal); window.clearTimeout(connectionTimeout); unsubscribe(); };
  }, [saveRemote]);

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
    generation.current += 1;
    const reset = emptyProgress(Math.max(Date.now(), progressRef.current.resetAt + 1), true);
    resetSnapshot.current = reset;
    pendingRemoteReset.current = hasFirebaseConfig;
    if (hasFirebaseConfig) {
      try {
        let user = remoteUserRef.current;
        if (!user) {
          const { auth } = getFirebaseServices();
          user = auth.currentUser || await new Promise((resolve, reject) => {
            let unsubscribe = () => {};
            const timeout = window.setTimeout(() => { unsubscribe(); reject(new Error("No se pudo conectar con el guardado remoto.")); }, 8000);
            unsubscribe = onAuthStateChanged(auth, (nextUser) => {
              if (!nextUser) return;
              window.clearTimeout(timeout); unsubscribe(); resolve(nextUser);
            }, (error) => { window.clearTimeout(timeout); unsubscribe(); reject(error); });
          });
        }
        await saveRemote(user, resetSnapshot.current, true);
        pendingRemoteReset.current = false;
      } catch (error) { pendingRemoteReset.current = false; throw error; }
    }
    progressRef.current = reset;
    setProgress(reset);
    setStorageAvailable(saveLocal(reset));
  }, [saveRemote, commitDebug]);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true); setAuthError("");
    try { const { auth } = getFirebaseServices(); await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch (error) { setAuthError(error.code || "auth/google-sign-in-failed"); throw error; }
    finally { setAuthLoading(false); }
  }, []);

  const submitEmail = useCallback(async ({ email, password, mode }) => {
    setAuthLoading(true); setAuthError("");
    try {
      const { auth } = getFirebaseServices();
      const action = mode === "signup" ? createUserWithEmailAndPassword : signInWithEmailAndPassword;
      await action(auth, email, password);
    } catch (error) { setAuthError(error.code || "auth/email-sign-in-failed"); throw error; }
    finally { setAuthLoading(false); }
  }, []);

  const continueAsGuest = useCallback(async () => {
    setAuthLoading(true); setAuthError("");
    try { const { auth } = getFirebaseServices(); await signOut(auth); }
    catch (error) { setAuthError(error.code || "auth/sign-out-failed"); throw error; }
    finally { setAuthLoading(false); }
  }, []);

  const mapCompletedLevels = DEBUG_UNLOCK_LEVELS ? debugProgress.completedLevels : progress.completedLevels;
  const { allLevelsCompleted } = useMemo(() => completionSummary(mapCompletedLevels), [mapCompletedLevels]);
  const discovered = useMemo(() => new Set(collectedClues({ completedLevels: mapCompletedLevels })), [mapCompletedLevels]);
  return {
    authError, authLoading, authUser, continueAsGuest, discovered, completeLevel, saveCheckpoint,
    completedLevels: mapCompletedLevels, mapCompletedLevels, checkpoints: DEBUG_UNLOCK_LEVELS ? debugProgress.checkpoints : progress.checkpoints,
    currentLevel: levels[mapCompletedLevels.length] || null,
    canEnterLevel: (id) => canVisitLevel(id, mapCompletedLevels),
    adventureComplete: allLevelsCompleted, storageAvailable,
    firebaseConfigured: hasFirebaseConfig, ready, resetExperience, startAtCover: DEBUG_UNLOCK_LEVELS ? debugProgress.startAtCover : progress.startAtCover,
    signInWithGoogle, submitEmail, syncState,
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
