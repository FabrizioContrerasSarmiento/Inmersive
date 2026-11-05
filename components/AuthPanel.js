"use client";

import { useEffect, useRef, useState } from "react";

const ERROR_MESSAGES = {
  "auth/account-exists-with-different-credential": "Ese email ya usa otro método de acceso. Ingresá con email y contraseña para combinar la aventura.",
  "auth/anonymous-sign-in-failed": "No se pudo abrir la sesión de invitado. El progreso continuará guardándose en este dispositivo.",
  "auth/credential-already-in-use": "Esa cuenta ya existe. Confirmá si querés incorporar el progreso invitado.",
  "auth/email-already-in-use": "El email ya tiene una cuenta. Podés ingresar y combinar el progreso invitado.",
  "auth/invalid-credential": "El email o la contraseña no son correctos.",
  "auth/invalid-email": "El formato del email no es válido.",
  "auth/network-request-failed": "No hay conexión. Tu progreso sigue guardado en este dispositivo.",
  "auth/popup-blocked": "El navegador bloqueó la ventana de Google. Habilitá ventanas emergentes e intentá otra vez.",
  "auth/popup-closed-by-user": "La ventana de Google se cerró antes de completar el acceso.",
  "auth/too-many-requests": "Hubo demasiados intentos. Esperá unos minutos antes de volver a probar.",
  "auth/weak-password": "La contraseña debe tener al menos seis caracteres.",
};

function getErrorMessage(code) {
  return ERROR_MESSAGES[code] || (code ? `No se pudo completar la operación (${code}).` : "");
}

export default function AuthPanel({
  authError,
  authLoading,
  firebaseConfigured,
  hasGuestProgress,
  hasPendingWrites,
  onCancelExisting,
  onClose,
  onConfirmExisting,
  onGoogle,
  onResetPassword,
  onSignOut,
  onSubmitEmail,
  pendingExisting,
  user,
}) {
  const overlay = useRef(null);
  const closeButton = useRef(null);
  const [mode, setMode] = useState("menu");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const linked = user && !user.isAnonymous;

  useEffect(() => {
    const element = overlay.current, former = document.activeElement;
    const background = [...element.parentElement.children].filter((node) => node !== element);
    const inert = background.map((node) => node.inert);
    background.forEach((node) => { node.inert = true; });
    closeButton.current?.focus();
    function keydown(event) {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab") return;
      const controls = [...element.querySelectorAll('button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])')];
      if (!controls.length) return;
      const index = controls.indexOf(document.activeElement);
      event.preventDefault();
      controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus();
    }
    function containFocus(event) { if (!element.contains(event.target)) closeButton.current?.focus(); }
    document.addEventListener("keydown", keydown);
    document.addEventListener("focusin", containFocus);
    return () => {
      document.removeEventListener("keydown", keydown);
      document.removeEventListener("focusin", containFocus);
      background.forEach((node, index) => { node.inert = inert[index]; });
      former?.focus?.();
    };
  }, [onClose]);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    try {
      const result = await onSubmitEmail({ email, password, mode, confirmMerge: mode === "signin" && hasGuestProgress });
      if (!result?.requiresConfirmation) onClose();
    } catch { /* El provider expone el error traducible. */ }
  }

  async function handleGoogle() {
    setMessage("");
    try {
      const result = await onGoogle();
      if (!result?.requiresConfirmation) onClose();
    } catch { /* El provider expone el error traducible. */ }
  }

  async function handleReset() {
    if (!email) { setMessage("Escribí tu email para enviarte el enlace de recuperación."); return; }
    try {
      await onResetPassword(email);
      setMessage("Te enviamos un enlace para restablecer la contraseña.");
    } catch { /* El provider expone el error traducible. */ }
  }

  async function handleConfirmExisting() {
    try { await onConfirmExisting(); onClose(); }
    catch { /* La sesión invitada permanece activa si falla. */ }
  }

  async function handleSignOut() {
    if (hasPendingWrites && !confirmSignOut) { setConfirmSignOut(true); return; }
    try { await onSignOut(); onClose(); }
    catch { /* El provider expone el error traducible. */ }
  }

  return <section ref={overlay} className="auth-overlay" role="dialog" aria-modal="true" aria-labelledby="auth-title" aria-describedby="auth-description">
    <div className="auth-panel">
      <button ref={closeButton} className="auth-close" onClick={onClose} aria-label="Cerrar">&times;</button>
      <p className="kicker">LIBRO DE LOS VIAJEROS</p>
      <h2 id="auth-title">Guardá tu aventura</h2>
      <p id="auth-description" className="auth-description">Vinculá tu progreso para continuar desde otro dispositivo.</p>

      {!firebaseConfigured ? <div className="auth-current">
        <small>MODO LOCAL</small>
        <strong>Firebase todavía no está configurado</strong>
        <p>Podés seguir jugando: la aventura se guarda solamente en este dispositivo. Cuando completes las variables de entorno, vas a poder vincular una cuenta.</p>
        <button type="button" onClick={onClose}>SEGUIR COMO INVITADO</button>
      </div> : linked ? <div className="auth-current">
        <small>AVENTURA VINCULADA</small>
        <strong>{user.displayName || user.email || "Viajero del reino"}</strong>
        {user.email && <span>{user.email}</span>}
        {confirmSignOut && <p className="auth-warning" role="alert">Todavía hay cambios pendientes. Si salís ahora, quedarán guardados localmente para esta cuenta y podrían tardar en llegar a la nube.</p>}
        <button type="button" onClick={handleSignOut} disabled={authLoading}>{confirmSignOut ? "SALIR DE TODOS MODOS" : "CERRAR SESIÓN"}</button>
        {confirmSignOut && <button type="button" className="auth-text-button" onClick={() => setConfirmSignOut(false)}>Cancelar</button>}
      </div> : pendingExisting ? <div className="auth-current">
        <small>CUENTA EXISTENTE</small>
        <strong>{pendingExisting.email || pendingExisting.provider}</strong>
        <p>Esta cuenta ya existe. Si continuás, primero iniciaremos sesión y después incorporaremos el progreso invitado de forma explícita.</p>
        <button type="button" onClick={handleConfirmExisting} disabled={authLoading}>{authLoading ? "COMPROBANDO…" : "INGRESAR Y COMBINAR"}</button>
        <button type="button" className="auth-text-button" onClick={onCancelExisting} disabled={authLoading}>Conservar la sesión invitada</button>
      </div> : mode === "menu" ? <div className="auth-options">
        <button className="auth-google" type="button" onClick={handleGoogle} disabled={authLoading}>{authLoading ? "ABRIENDO GOOGLE…" : "CONTINUAR CON GOOGLE"}</button>
        <button className="auth-primary" type="button" onClick={() => setMode("signup")}>CREAR CUENTA CON EMAIL</button>
        <button className="auth-secondary" type="button" onClick={() => setMode("signin")}>YA TENGO UNA CUENTA</button>
        <button className="auth-text-button" type="button" onClick={onClose}>Seguir como invitado</button>
        <p className="auth-note">Tu sesión invitada puede guardar en la nube, pero necesitás vincular una cuenta para recuperar esta aventura en otro dispositivo.</p>
      </div> : <>
        <button className="auth-back" type="button" onClick={() => { setMode("menu"); setMessage(""); }}>&larr; Volver</button>
        <form onSubmit={handleSubmit} className="auth-form">
          <label htmlFor="adventure-email"><span>EMAIL</span></label>
          <input id="adventure-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
          <label htmlFor="adventure-password"><span>CONTRASEÑA</span></label>
          <input id="adventure-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={6} required />
          <button className="auth-primary" type="submit" disabled={authLoading}>{authLoading ? "PROCESANDO…" : mode === "signup" ? "CREAR Y VINCULAR CUENTA" : hasGuestProgress ? "INGRESAR Y REVISAR COMBINACIÓN" : "INGRESAR"}</button>
          {mode === "signin" && <button className="auth-text-button" type="button" onClick={handleReset} disabled={authLoading}>Olvidé mi contraseña</button>}
        </form>
      </>}

      {message && <p className="auth-message" role="status">{message}</p>}
      {authError && <p className="auth-error" role="alert">{getErrorMessage(authError)}</p>}
    </div>
  </section>;
}
