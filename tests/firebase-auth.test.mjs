import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  connectAuthEmulator,
  EmailAuthProvider,
  getAuth,
  linkWithCredential,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';

const emulatorAvailable = Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST);
const authTest = emulatorAvailable ? test : test.skip;
const app = emulatorAvailable ? initializeApp({ apiKey: 'demo-key', projectId: 'demo-shrek-pages' }, 'auth-emulator-tests') : null;
const auth = app ? getAuth(app) : null;
if (auth) connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
after(async () => { if (app) await deleteApp(app); });

authTest('el invitado vincula email sin cambiar UID y puede recuperar la cuenta', async () => {
  const guest = await signInAnonymously(auth);
  const guestUid = guest.user.uid;
  const credential = EmailAuthProvider.credential('viajero@example.com', 'aventura-segura');
  const linked = await linkWithCredential(guest.user, credential);
  assert.equal(linked.user.uid, guestUid);
  assert.equal(linked.user.isAnonymous, false);
  await signOut(auth);
  const recovered = await signInWithEmailAndPassword(auth, 'viajero@example.com', 'aventura-segura');
  assert.equal(recovered.user.uid, guestUid);
});

authTest('una credencial existente no reemplaza silenciosamente al nuevo invitado', async () => {
  await signOut(auth);
  const nextGuest = await signInAnonymously(auth);
  const nextGuestUid = nextGuest.user.uid;
  const existing = EmailAuthProvider.credential('viajero@example.com', 'aventura-segura');
  await assert.rejects(linkWithCredential(nextGuest.user, existing), (error) => ['auth/email-already-in-use', 'auth/credential-already-in-use'].includes(error.code));
  assert.equal(auth.currentUser.uid, nextGuestUid);
  assert.equal(auth.currentUser.isAnonymous, true);
  const confirmed = await signInWithEmailAndPassword(auth, 'viajero@example.com', 'aventura-segura');
  assert.notEqual(confirmed.user.uid, nextGuestUid);
});
