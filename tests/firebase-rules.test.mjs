import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';

const emulatorAvailable = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
const rulesTest = emulatorAvailable ? test : test.skip;
let environment;

const validState = (overrides = {}) => ({
  schemaVersion: 4,
  gameId: 'test-game-1',
  completedLevels: ['luciernagas', 'pantano'],
  pieces: ['cebolla-encantada'],
  checkpoints: { bosque: 1 },
  decisions: {},
  book: { startAtCover: false, initialFilmSeen: true },
  resetAt: 0,
  updatedAt: serverTimestamp(),
  ...overrides,
});

const validQuizState = (overrides = {}) => ({
  schemaVersion: 1,
  questionVersion: 'universo-shrek-v1',
  movieId: 'shrek',
  attemptId: 'attempt-1',
  answers: { 'shrek-q1': 'a' },
  status: 'in-progress',
  score: 1,
  bestScore: 1,
  revision: 1,
  updatedAt: serverTimestamp(),
  ...overrides,
});

before(async () => {
  if (!emulatorAvailable) return;
  environment = await initializeTestEnvironment({
    projectId: 'demo-shrek-pages',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
beforeEach(async () => { if (environment) await environment.clearFirestore(); });
after(async () => { if (environment) await environment.cleanup(); });

rulesTest('cada usuario autenticado, incluido un invitado, accede solo a su partida válida', async () => {
  const alice = environment.authenticatedContext('alice').firestore();
  const guest = environment.authenticatedContext('guest-anonymous', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
  await assertSucceeds(setDoc(doc(alice, 'users/alice/gameState/main'), validState()));
  await assertSucceeds(getDoc(doc(alice, 'users/alice/gameState/main')));
  await assertSucceeds(setDoc(doc(guest, 'users/guest-anonymous/gameState/main'), validState({ gameId: 'guest-game' })));
  assert.equal((await getDoc(doc(guest, 'users/guest-anonymous/gameState/main'))).data().gameId, 'guest-game');
});

rulesTest('A no puede leer, listar, modificar ni borrar la partida de B', async () => {
  await environment.withSecurityRulesDisabled(async (context) => {
    await setDoc(doc(context.firestore(), 'users/bob/gameState/main'), validState({ gameId: 'bob-game' }));
  });
  const alice = environment.authenticatedContext('alice').firestore();
  await assertFails(getDoc(doc(alice, 'users/bob/gameState/main')));
  await assertFails(getDocs(collection(alice, 'users/bob/gameState')));
  await assertFails(setDoc(doc(alice, 'users/bob/gameState/main'), validState({ gameId: 'stolen' })));
  await assertFails(deleteDoc(doc(alice, 'users/bob/gameState/main')));
});

rulesTest('un usuario sin autenticar no accede a datos privados', async () => {
  const db = environment.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'users/alice/gameState/main')));
  await assertFails(setDoc(doc(db, 'users/alice/gameState/main'), validState()));
});

rulesTest('documentos con campos, tipos o IDs inválidos son rechazados', async () => {
  const db = environment.authenticatedContext('alice').firestore();
  await assertFails(setDoc(doc(db, 'users/alice/gameState/main'), validState({ admin: true })));
  await assertFails(setDoc(doc(db, 'users/alice/gameState/main'), validState({ schemaVersion: 3 })));
  await assertFails(setDoc(doc(db, 'users/alice/gameState/main'), validState({ book: { startAtCover: false } })));
  await assertFails(setDoc(doc(db, 'users/alice/gameState/main'), validState({ completedLevels: ['nivel-inventado'] })));
  await assertFails(setDoc(doc(db, 'users/alice/gameState/main'), validState({ checkpoints: { bosque: 99 } })));
  await assertFails(setDoc(doc(db, 'users/alice/gameState/secondary'), validState()));
});

rulesTest('cada usuario accede solamente a sus propios resultados del quiz', async () => {
  const alice = environment.authenticatedContext('alice').firestore();
  const bob = environment.authenticatedContext('bob').firestore();
  await assertSucceeds(setDoc(doc(alice, 'users/alice/quizProgress/shrek'), validQuizState()));
  await assertSucceeds(getDoc(doc(alice, 'users/alice/quizProgress/shrek')));
  await assertSucceeds(getDocs(collection(alice, 'users/alice/quizProgress')));
  await assertFails(getDoc(doc(bob, 'users/alice/quizProgress/shrek')));
  await assertFails(setDoc(doc(bob, 'users/alice/quizProgress/shrek-2'), validQuizState({ movieId: 'shrek-2' })));
});

rulesTest('el quiz rechaza puntuaciones, preguntas y estructuras inventadas', async () => {
  const db = environment.authenticatedContext('alice').firestore();
  await assertFails(setDoc(doc(db, 'users/alice/quizProgress/shrek'), validQuizState({ score: 0 })));
  await assertFails(setDoc(doc(db, 'users/alice/quizProgress/shrek'), validQuizState({ answers: { 'question-invented': 'a' } })));
  await assertFails(setDoc(doc(db, 'users/alice/quizProgress/shrek'), validQuizState({ movieId: 'shrek-2' })));
  await assertFails(setDoc(doc(db, 'users/alice/quizProgress/inventada'), validQuizState({ movieId: 'inventada' })));
  await assertFails(setDoc(doc(db, 'users/alice/quizProgress/shrek'), validQuizState({ admin: true })));
  await assertFails(setDoc(doc(environment.unauthenticatedContext().firestore(), 'users/alice/quizProgress/shrek'), validQuizState()));
});

rulesTest('las actualizaciones avanzan, transfieren un intento más completo y reinician tras completar', async () => {
  const db = environment.authenticatedContext('alice').firestore();
  const reference = doc(db, 'users/alice/quizProgress/shrek');
  await assertSucceeds(setDoc(reference, validQuizState()));
  await assertSucceeds(setDoc(reference, validQuizState({
    answers: { 'shrek-q1': 'a', 'shrek-q2': 'b' }, score: 2, bestScore: 2, revision: 2,
  })));
  await assertSucceeds(setDoc(reference, validQuizState({
    attemptId: 'guest-attempt',
    answers: { 'shrek-q1': 'a', 'shrek-q2': 'b', 'shrek-q3': 'c' },
    score: 3, bestScore: 3, revision: 5,
  })));
  await assertSucceeds(setDoc(reference, validQuizState({
    attemptId: 'guest-attempt',
    answers: { 'shrek-q1': 'a', 'shrek-q2': 'b', 'shrek-q3': 'c', 'shrek-q4': 'd' },
    score: 4, bestScore: 4, revision: 7,
  })));
  await assertFails(setDoc(reference, validQuizState({
    attemptId: 'guest-attempt',
    answers: { 'shrek-q1': 'd', 'shrek-q2': 'b', 'shrek-q3': 'c', 'shrek-q4': 'd', 'shrek-q5': 'a' },
    status: 'completed', score: 4, bestScore: 4, revision: 8,
  })));
  await assertSucceeds(setDoc(reference, validQuizState({
    attemptId: 'guest-attempt',
    answers: { 'shrek-q1': 'a', 'shrek-q2': 'b', 'shrek-q3': 'c', 'shrek-q4': 'd', 'shrek-q5': 'a' },
    status: 'completed', score: 5, bestScore: 5, revision: 8,
  })));
  await assertSucceeds(setDoc(reference, validQuizState({
    attemptId: 'attempt-2', answers: { 'shrek-q1': 'a', 'shrek-q2': 'd' },
    score: 1, bestScore: 5, revision: 12,
  })));
});
