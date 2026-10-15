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
import { chapters } from "@/data/chapters";
import { getFirebaseServices, hasFirebaseConfig } from "@/lib/firebase";

const STORAGE_KEY = "signal-88-progress";
const ProgressContext = createContext(null);

// Only a complete prefix of the story can be restored from local or cloud data.
function normalizeClues(value) {
  if (!Array.isArray(value)) return [];
  const saved = new Set(value);
  const clues = [];
  for (const chapter of chapters) {
    if (!saved.has(chapter.clueId)) break;
    clues.push(chapter.clueId);
  }
  return clues;
}

function readLocal() {
  try { return normalizeClues(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]")); }
  catch { return []; }
}

function saveLocal(clues) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clues));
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
  const [clues, setClues] = useState([]);
  const cluesRef = useRef([]);
  const [ready, setReady] = useState(false);
  const [startAtCover, setStartAtCover] = useState(false);
  const [syncState, setSyncState] = useState(hasFirebaseConfig ? "connecting" : "local");
  const remoteUserRef = useRef(null);
  const writeQueue = useRef(Promise.resolve());
  const generation = useRef(0);
  const pendingRemoteReset = useRef(false);
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const saveRemote = useCallback((user, nextClues, replace = false) => {
    const { db } = getFirebaseServices();
    const write = writeQueue.current.catch(() => {}).then(() => setDoc(
      doc(db, "progress", user.uid),
      { userId: user.uid, authProvider: getProvider(user), clues: nextClues, updatedAt: serverTimestamp() },
      { merge: !replace },
    ));
    writeQueue.current = write;
    return write;
  }, []);

  useEffect(() => {
    if (previousPath.current === "/prologo" && pathname !== "/prologo") setStartAtCover(false);
    previousPath.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const localClues = readLocal();
    cluesRef.current = localClues;
    saveLocal(localClues);
    const hydrateLocal = window.setTimeout(() => {
      setClues(cluesRef.current);
      setReady(true);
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
        await saveUserProfile(user, db);
        if (disposed) return;
        if (pendingRemoteReset.current) {
          await saveRemote(user, [], true);
          pendingRemoteReset.current = false;
          if (disposed) return;
          setSyncState("cloud");
          return;
        }
        const snapshot = await getDoc(doc(db, "progress", user.uid));
        if (disposed || observedGeneration !== generation.current || pendingRemoteReset.current) return;
        const remoteClues = snapshot.exists() ? snapshot.data().clues : [];
        const merged = normalizeClues([...cluesRef.current, ...(Array.isArray(remoteClues) ? remoteClues : [])]);
        cluesRef.current = merged;
        setClues(merged);
        saveLocal(merged);
        if (JSON.stringify(merged) !== JSON.stringify(remoteClues)) await saveRemote(user, merged);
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

  const discover = useCallback((clueId) => {
    const nextChapter = chapters[cluesRef.current.length];
    if (!nextChapter || nextChapter.clueId !== clueId) return false;
    const nextClues = [...cluesRef.current, clueId];
    cluesRef.current = nextClues;
    saveLocal(nextClues);
    setClues(nextClues);
    const user = remoteUserRef.current;
    if (user) saveRemote(user, nextClues).catch((error) => console.warn("No se pudo sincronizar el progreso.", error));
    return true;
  }, [saveRemote]);

  const resetExperience = useCallback(async () => {
    generation.current += 1;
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
        await saveRemote(user, [], true);
        pendingRemoteReset.current = false;
      } catch (error) { pendingRemoteReset.current = false; throw error; }
    }
    window.localStorage.removeItem(STORAGE_KEY);
    cluesRef.current = [];
    setClues([]);
    setStartAtCover(true);
  }, [saveRemote]);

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

  const discovered = useMemo(() => new Set(clues), [clues]);
  return {
    authError, authLoading, authUser, continueAsGuest, discover, discovered,
    firebaseConfigured: hasFirebaseConfig, ready, resetExperience, startAtCover,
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
