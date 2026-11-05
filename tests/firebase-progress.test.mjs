import test from 'node:test';
import assert from 'node:assert/strict';
import { completeProgress, emptyProgress, gameStateToProgress, markInitialFilmSeen, mergeProgress, mergeTransferredProgress, pendingTransferProgress, progressToGameState } from '../lib/progressModel.js';
import { finishLegacyMigration, localIndexKey, localProgressKey, readLegacyProgress, readScopedProgress, writeScopedProgress } from '../lib/progressStorage.js';

class MemoryStorage {
  constructor(entries = []) { this.values = new Map(entries); }
  getItem(key) { return this.values.has(key) ? this.values.get(key) : null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

test('el respaldo local queda aislado por UID y por identificador de partida', () => {
  const storage = new MemoryStorage();
  const alice = completeProgress(emptyProgress(0, false, 'alice-game'), 'luciernagas');
  const bob = emptyProgress(0, false, 'bob-game');
  writeScopedProgress(storage, 'alice', alice);
  writeScopedProgress(storage, 'bob', bob);
  assert.equal(storage.getItem(localIndexKey('alice')), 'alice-game');
  assert.ok(storage.getItem(localProgressKey('alice', 'alice-game')));
  assert.deepEqual(readScopedProgress(storage, 'alice'), alice);
  assert.deepEqual(readScopedProgress(storage, 'bob'), bob);
});

test('la migración legacy se ofrece una sola vez y nunca se importa automáticamente', () => {
  const legacy = completeProgress(emptyProgress(), 'luciernagas');
  const storage = new MemoryStorage([['signal-88-progress', JSON.stringify(legacy)]]);
  assert.deepEqual(readLegacyProgress(storage).completedLevels, ['luciernagas']);
  finishLegacyMigration(storage, 'dismissed');
  assert.equal(readLegacyProgress(storage), null);
});

test('el estado remoto conserva solo el esquema necesario y el reset más nuevo gana', () => {
  const old = completeProgress(emptyProgress(0, false, 'old-game'), 'luciernagas');
  const reset = emptyProgress(100, true, 'new-game');
  assert.deepEqual(mergeProgress(old, reset), reset);
  const state = progressToGameState(old);
  assert.deepEqual(Object.keys(state).sort(), ['book', 'checkpoints', 'completedLevels', 'decisions', 'gameId', 'pieces', 'resetAt', 'schemaVersion'].sort());
  assert.deepEqual(state.book, { startAtCover: false, initialFilmSeen: true });
  assert.deepEqual(gameStateToProgress(state), old);
});

test('la escena inicial vista persiste, se combina y vuelve a pendiente al reiniciar', () => {
  const viewed = markInitialFilmSeen(emptyProgress(0, false, 'viewed-game'));
  assert.equal(gameStateToProgress(progressToGameState(viewed)).initialFilmSeen, true);
  assert.equal(mergeProgress(emptyProgress(0, false, 'shared-game'), { ...viewed, gameId: 'shared-game' }).initialFilmSeen, true);
  assert.equal(emptyProgress(100, true, 'reset-game').initialFilmSeen, false);
});

test('una transferencia confirmada une logros sin cambiar el identificador de la cuenta destino', () => {
  const account = completeProgress(emptyProgress(0, false, 'account-game'), 'luciernagas');
  let guest = completeProgress(emptyProgress(0, false, 'guest-game'), 'luciernagas');
  guest = completeProgress(guest, 'pantano');
  const merged = mergeTransferredProgress(account, guest);
  assert.equal(merged.gameId, 'account-game');
  assert.deepEqual(merged.completedLevels, ['luciernagas', 'pantano']);
  assert.equal(merged.initialFilmSeen, true);
});

test('iniciar una sesiÃ³n sin transferencia pendiente no intenta leer progreso de null', () => {
  const guest = completeProgress(emptyProgress(), 'luciernagas');
  assert.equal(pendingTransferProgress(null, 'account-uid', 'account-uid'), null);
  assert.equal(pendingTransferProgress({ sourceUid: 'account-uid', progress: guest }, 'account-uid', 'account-uid'), null);
  assert.equal(pendingTransferProgress({ sourceUid: 'guest-uid', progress: guest }, null, 'account-uid'), null);
  assert.equal(pendingTransferProgress({ sourceUid: 'guest-uid', progress: guest }, 'account-uid', 'account-uid'), guest);
});

test('un dispositivo nuevo conserva desde la nube que la escena inicial ya fue vista', () => {
  const local = emptyProgress(0, false, 'new-device');
  const remote = markInitialFilmSeen(emptyProgress(0, false, 'cloud-story'));
  const merged = mergeProgress(local, remote);
  assert.equal(merged.gameId, 'cloud-story');
  assert.equal(merged.initialFilmSeen, true);
});
