"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { collection, doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { useAuth } from "@/components/AuthProvider";
import { DEBUG_UNLOCK_LEVELS } from "@/lib/debugMode";
import { getFirebaseServices } from "@/lib/firebase";
import {
  answerMovieQuestion,
  beginMovieAttempt,
  emptyQuizProgress,
  mergeTransferredQuizProgress,
  normalizeMovieProgress,
  quizProgressToDocument,
  restartMovieAttempt,
} from "@/lib/quizProgress";
import { readQuizProgress, writeMovieQuizProgress } from "@/lib/quizStorage";
import { quizMovies } from "@/data/quizMovies";

const LOCAL_DEVICE_UID = "local-device";

function answeredCount(progress) {
  return Object.keys(progress?.answers || {}).length;
}

function chooseNewest(local, remote) {
  if (remote.revision !== local.revision) return remote.revision > local.revision ? remote : local;
  return answeredCount(remote) >= answeredCount(local) ? remote : local;
}

function sameMovieProgress(first, second) {
  return JSON.stringify(quizProgressToDocument(first)) === JSON.stringify(quizProgressToDocument(second));
}

export function useQuizProgress() {
  const { firebaseConfigured, ready: authReady, user } = useAuth();
  const userUid = user?.uid || null;
  const progressRef = useRef(emptyQuizProgress());
  const storageUidRef = useRef(LOCAL_DEVICE_UID);
  const remoteCollectionRef = useRef(null);
  const authIdentityRef = useRef({ uid: userUid, isAnonymous: Boolean(user?.isAnonymous) });
  const generation = useRef(0);
  const [progress, setProgress] = useState(emptyQuizProgress);
  const [ready, setReady] = useState(false);
  const [loadedUid, setLoadedUid] = useState(null);
  const [storageAvailable, setStorageAvailable] = useState(true);
  const [syncState, setSyncState] = useState(DEBUG_UNLOCK_LEVELS ? "test" : firebaseConfigured ? "connecting" : "local");
  const [syncError, setSyncError] = useState("");
  const [retryToken, setRetryToken] = useState(0);

  const saveLocal = useCallback((movieProgress, uid = storageUidRef.current) => {
    try {
      const storage = DEBUG_UNLOCK_LEVELS ? window.sessionStorage : window.localStorage;
      writeMovieQuizProgress(storage, uid, movieProgress, DEBUG_UNLOCK_LEVELS);
      setStorageAvailable(true);
      return true;
    } catch {
      setStorageAvailable(false);
      return false;
    }
  }, []);

  const writeRemote = useCallback((movieProgress, reference = remoteCollectionRef.current) => {
    if (!reference || DEBUG_UNLOCK_LEVELS) return Promise.resolve();
    setSyncState("saving");
    const payload = { ...quizProgressToDocument(movieProgress), updatedAt: serverTimestamp() };
    return setDoc(doc(reference, movieProgress.movieId), payload, { merge: false }).catch((error) => {
      setSyncError(error?.code || "firestore/quiz-write-failed");
      setSyncState("error");
      throw error;
    });
  }, []);

  const commitMovie = useCallback((movieId, transform) => {
    const current = progressRef.current[movieId];
    if (!current) return null;
    const next = transform(current);
    if (next === current || next.revision === current.revision) return current;
    progressRef.current = { ...progressRef.current, [movieId]: next };
    setProgress(progressRef.current);
    saveLocal(next);
    void writeRemote(next).catch(() => {});
    return next;
  }, [saveLocal, writeRemote]);

  useEffect(() => {
    const previousIdentity = authIdentityRef.current;
    const transfer = previousIdentity.uid
      && previousIdentity.uid !== userUid
      && previousIdentity.isAnonymous
      && userUid
      ? progressRef.current
      : null;
    authIdentityRef.current = { uid: userUid, isAnonymous: Boolean(user?.isAnonymous) };
    generation.current += 1;
    const observedGeneration = generation.current;
    remoteCollectionRef.current = null;
    progressRef.current = emptyQuizProgress();
    queueMicrotask(() => {
      if (generation.current !== observedGeneration) return;
      setProgress(progressRef.current);
      setReady(false);
      setLoadedUid(null);
      setSyncError("");
    });

    if (DEBUG_UNLOCK_LEVELS) {
      const saved = readQuizProgress(window.sessionStorage, "debug", true);
      progressRef.current = saved;
      queueMicrotask(() => {
        if (generation.current !== observedGeneration) return;
        setProgress(saved);
        setStorageAvailable(true);
        setSyncState("test");
        setLoadedUid("debug");
        setReady(true);
      });
      return;
    }

    if (!authReady) {
      queueMicrotask(() => {
        if (generation.current === observedGeneration) setSyncState(firebaseConfigured ? "connecting" : "local");
      });
      return;
    }

    const uid = userUid || LOCAL_DEVICE_UID;
    storageUidRef.current = uid;
    let local;
    try {
      local = readQuizProgress(window.localStorage, uid);
      queueMicrotask(() => { if (generation.current === observedGeneration) setStorageAvailable(true); });
    } catch {
      local = emptyQuizProgress();
      queueMicrotask(() => { if (generation.current === observedGeneration) setStorageAvailable(false); });
    }
    if (transfer) {
      local = mergeTransferredQuizProgress(local, transfer);
      quizMovies.forEach((movie) => saveLocal(local[movie.id], uid));
    }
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
        setSyncState("local");
        setReady(true);
      });
      return;
    }

    const reference = collection(services.db, "users", uid, "quizProgress");
    remoteCollectionRef.current = reference;
    let transferProgress = transfer;
    queueMicrotask(() => { if (generation.current === observedGeneration) setSyncState("connecting"); });
    const fallback = window.setTimeout(() => {
      if (generation.current !== observedGeneration) return;
      setReady(true);
      setSyncState((state) => state === "connecting" ? "offline" : state);
    }, 5000);

    const unsubscribe = onSnapshot(reference, { includeMetadataChanges: true }, (snapshot) => {
      if (generation.current !== observedGeneration) return;
      let next = { ...progressRef.current };
      const found = new Set();
      const pendingUploads = new Map();
      snapshot.docs.forEach((snapshotDocument) => {
        if (!next[snapshotDocument.id]) return;
        found.add(snapshotDocument.id);
        const remote = normalizeMovieProgress(snapshotDocument.data(), snapshotDocument.id);
        const localMovie = next[snapshotDocument.id];
        const selected = chooseNewest(localMovie, remote);
        next[snapshotDocument.id] = selected;
        saveLocal(selected, uid);
        if (selected === localMovie && localMovie.revision > remote.revision) pendingUploads.set(snapshotDocument.id, localMovie);
      });
      quizMovies.forEach((movie) => {
        if (!found.has(movie.id) && next[movie.id].revision > 0) pendingUploads.set(movie.id, next[movie.id]);
      });
      if (transferProgress) {
        const merged = mergeTransferredQuizProgress(next, transferProgress);
        quizMovies.forEach((movie) => {
          if (!sameMovieProgress(next[movie.id], merged[movie.id])) pendingUploads.set(movie.id, merged[movie.id]);
        });
        next = merged;
        transferProgress = null;
      }
      progressRef.current = next;
      setProgress(next);
      setSyncError("");
      setSyncState(snapshot.metadata.hasPendingWrites ? "saving" : snapshot.metadata.fromCache ? "offline" : "saved");
      setReady(true);
      window.clearTimeout(fallback);
      pendingUploads.forEach((movieProgress) => { void writeRemote(movieProgress, reference).catch(() => {}); });
    }, (error) => {
      if (generation.current !== observedGeneration) return;
      window.clearTimeout(fallback);
      setSyncError(error?.code || "firestore/quiz-listen-failed");
      setSyncState("error");
      setReady(true);
    });

    return () => {
      window.clearTimeout(fallback);
      unsubscribe();
      if (remoteCollectionRef.current === reference) remoteCollectionRef.current = null;
    };
  }, [authReady, firebaseConfigured, retryToken, saveLocal, user?.isAnonymous, userUid, writeRemote]);

  const beginMovie = useCallback((movieId) => commitMovie(movieId, beginMovieAttempt), [commitMovie]);
  const answerQuestion = useCallback((movieId, questionId, optionId) => (
    commitMovie(movieId, (current) => answerMovieQuestion(current, questionId, optionId))
  ), [commitMovie]);
  const restartMovie = useCallback((movieId) => commitMovie(movieId, restartMovieAttempt), [commitMovie]);
  const retrySync = useCallback(() => setRetryToken((value) => value + 1), []);
  const expectedUid = DEBUG_UNLOCK_LEVELS ? "debug" : (userUid || LOCAL_DEVICE_UID);

  return {
    answerQuestion,
    beginMovie,
    firebaseConfigured,
    progress,
    ready: ready && loadedUid === expectedUid,
    restartMovie,
    retrySync,
    storageAvailable,
    syncError,
    syncState,
  };
}
