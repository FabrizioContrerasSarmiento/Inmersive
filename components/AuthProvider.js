"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithCredential,
  linkWithPopup,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInAnonymously,
  signInWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import { getFirebaseServices, hasFirebaseConfig } from "@/lib/firebase";

const AuthContext = createContext(null);
const EXISTING_ACCOUNT_CODES = new Set([
  "auth/account-exists-with-different-credential",
  "auth/credential-already-in-use",
  "auth/email-already-in-use",
]);

function errorCode(error, fallback) {
  return typeof error?.code === "string" ? error.code : fallback;
}

export default function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!hasFirebaseConfig);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [pendingExisting, setPendingExisting] = useState(null);
  const pendingSecret = useRef(null);

  useEffect(() => {
    if (!hasFirebaseConfig) return;
    const services = getFirebaseServices();
    if (!services) {
      const timeout = window.setTimeout(() => setReady(true), 0);
      return () => window.clearTimeout(timeout);
    }
    const { auth } = services;
    let disposed = false, signingAnonymous = false;
    void setPersistence(auth, browserLocalPersistence).catch(() => {});
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (disposed) return;
      if (nextUser) {
        signingAnonymous = false;
        setUser(nextUser);
        setReady(true);
        return;
      }
      setUser(null);
      setReady(false);
      if (signingAnonymous) return;
      signingAnonymous = true;
      try {
        await signInAnonymously(auth);
      } catch (error) {
        if (!disposed) {
          setAuthError(errorCode(error, "auth/anonymous-sign-in-failed"));
          setReady(true);
        }
      } finally {
        signingAnonymous = false;
      }
    }, (error) => {
      if (!disposed) {
        setAuthError(errorCode(error, "auth/session-failed"));
        setReady(true);
      }
    });
    return () => { disposed = true; unsubscribe(); };
  }, []);

  const clearAuthError = useCallback(() => setAuthError(""), []);
  const cancelExistingAccount = useCallback(() => {
    pendingSecret.current = null;
    setPendingExisting(null);
  }, []);

  const stageExisting = useCallback((secret, details) => {
    pendingSecret.current = secret;
    setPendingExisting(details);
    return { requiresConfirmation: true };
  }, []);

  const linkGoogle = useCallback(async () => {
    const services = getFirebaseServices();
    if (!services) return { localOnly: true };
    setLoading(true); setAuthError("");
    const provider = new GoogleAuthProvider();
    try {
      const current = services.auth.currentUser;
      const result = current?.isAnonymous ? await linkWithPopup(current, provider) : await signInWithPopup(services.auth, provider);
      cancelExistingAccount();
      return result;
    } catch (error) {
      const code = errorCode(error, "auth/google-sign-in-failed");
      if (EXISTING_ACCOUNT_CODES.has(code)) {
        const credential = GoogleAuthProvider.credentialFromError(error);
        return stageExisting(
          { kind: "google", credential },
          { provider: "Google", email: error.customData?.email || "" },
        );
      }
      setAuthError(code);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [cancelExistingAccount, stageExisting]);

  const submitEmail = useCallback(async ({ email, password, mode, confirmMerge = false }) => {
    const services = getFirebaseServices();
    if (!services) return { localOnly: true };
    setLoading(true); setAuthError("");
    try {
      const current = services.auth.currentUser;
      if (mode === "signin" && current?.isAnonymous && confirmMerge) {
        return stageExisting({ kind: "email", email, password }, { provider: "email", email });
      }
      if (mode === "signin") return await signInWithEmailAndPassword(services.auth, email, password);
      if (current?.isAnonymous) {
        const credential = EmailAuthProvider.credential(email, password);
        return await linkWithCredential(current, credential);
      }
      return await createUserWithEmailAndPassword(services.auth, email, password);
    } catch (error) {
      const code = errorCode(error, "auth/email-sign-in-failed");
      if (mode === "signup" && EXISTING_ACCOUNT_CODES.has(code)) {
        return stageExisting({ kind: "email", email, password }, { provider: "email", email });
      }
      setAuthError(code);
      throw error;
    } finally {
      setLoading(false);
    }
  }, [stageExisting]);

  const confirmExistingAccount = useCallback(async () => {
    const services = getFirebaseServices(), pending = pendingSecret.current;
    if (!services || !pending) throw new Error("No hay una cuenta pendiente para vincular.");
    setLoading(true); setAuthError("");
    try {
      const result = pending.kind === "email"
        ? await signInWithEmailAndPassword(services.auth, pending.email, pending.password)
        : pending.credential
          ? await signInWithCredential(services.auth, pending.credential)
          : await signInWithPopup(services.auth, new GoogleAuthProvider());
      cancelExistingAccount();
      return result;
    } catch (error) {
      setAuthError(errorCode(error, "auth/account-merge-failed"));
      throw error;
    } finally {
      setLoading(false);
    }
  }, [cancelExistingAccount]);

  const resetPassword = useCallback(async (email) => {
    const services = getFirebaseServices();
    if (!services) throw new Error("Firebase no está configurado.");
    setLoading(true); setAuthError("");
    try { await sendPasswordResetEmail(services.auth, email); }
    catch (error) { setAuthError(errorCode(error, "auth/password-reset-failed")); throw error; }
    finally { setLoading(false); }
  }, []);

  const signOutAccount = useCallback(async () => {
    const services = getFirebaseServices();
    if (!services) return;
    setLoading(true); setAuthError("");
    try { await signOut(services.auth); }
    catch (error) { setAuthError(errorCode(error, "auth/sign-out-failed")); throw error; }
    finally { setLoading(false); }
  }, []);

  const value = useMemo(() => ({
    authError, cancelExistingAccount, clearAuthError, confirmExistingAccount,
    firebaseConfigured: hasFirebaseConfig, linkGoogle, loading, pendingExisting,
    ready, resetPassword, signOutAccount, submitEmail, user,
  }), [authError, cancelExistingAccount, clearAuthError, confirmExistingAccount, linkGoogle, loading, pendingExisting, ready, resetPassword, signOutAccount, submitEmail, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth requiere AuthProvider");
  return auth;
}
