import test from 'node:test';
import assert from 'node:assert/strict';
import { acceptsRoyalPhrase, acceptsRoyalSeal, createRoyalCipher, DIRECTION_ANGLES, directionForAngle, rotateAngle, royalPhrase, royalPhraseText } from '../lib/royalCipher.js';
import { advanceSession, initialSession } from '../lib/levelSession.js';

const correctPhrase = [
  { id: 'runa', angle: 270 },
  { id: 'bosque', angle: 90 },
  { id: 'corona', angle: 0 },
];
const rules = { phases: 3, attempts: 3, marksByStage: [4, 4, 1] };

test('MEMORIA/oeste, CAMINO/este y REINO/norte completan la fase 3', () => {
  assert.deepEqual(royalPhrase, correctPhrase);
  assert.equal(royalPhraseText(), 'LA MEMORIA ABRE EL CAMINO AL REINO');
  for (const seed of [0, 1, 1234, 86421]) {
    const puzzle = createRoyalCipher(seed, 2);
    assert.ok(puzzle.pieces.some((piece) => piece.id === 'runa'));
    assert.ok(acceptsRoyalPhrase(correctPhrase));
    const playing = advanceSession(initialSession(2), { type: 'start', seed }, rules);
    const completed = advanceSession(playing, { type: 'correct' }, rules);
    assert.equal(completed.status, 'complete');
    assert.equal(completed.stage, 2);
  }
});

test('el orden, los símbolos y las orientaciones incorrectos no avanzan', () => {
  const incorrect = [
    [correctPhrase[1], correctPhrase[0], correctPhrase[2]],
    correctPhrase.map((piece, index) => index === 0 ? { ...piece, angle: 0 } : piece),
    correctPhrase.map((piece, index) => index === 1 ? { ...piece, id: 'cebolla' } : piece),
    correctPhrase.map((piece, index) => index === 2 ? { ...piece, angle: 180 } : piece),
    correctPhrase.map((piece, index) => index === 0 ? { ...piece, angle: 'west' } : piece),
    correctPhrase.slice(0, 2),
  ];
  const playing = advanceSession(initialSession(2), { type: 'start', seed: 1234 }, rules);
  for (const answer of incorrect) {
    assert.equal(acceptsRoyalPhrase(answer), false);
    const rejected = advanceSession(playing, { type: 'wrong' }, rules);
    assert.equal(rejected.status, 'playing');
    assert.equal(rejected.stage, 2);
  }
});

test('la flecha, el nombre, el giro y la validación usan los mismos grados', () => {
  assert.deepEqual(DIRECTION_ANGLES, { north: 0, east: 90, south: 180, west: 270 });
  const expected = [
    ['north', 0, 'norte', '↑'],
    ['east', 90, 'este', '→'],
    ['south', 180, 'sur', '↓'],
    ['west', 270, 'oeste', '←'],
  ];
  for (const [code, angle, name, arrow] of expected) {
    assert.deepEqual(directionForAngle(angle), { code, angle, name, arrow });
    assert.equal(rotateAngle(angle), (angle + 90) % 360);
  }
  const puzzle = createRoyalCipher(34, 1);
  puzzle.sealOrder.forEach((id, slot) => {
    assert.ok(acceptsRoyalSeal(puzzle, slot, id, puzzle.sealAngles[slot]));
    assert.ok(!acceptsRoyalSeal(puzzle, slot, id, rotateAngle(puzzle.sealAngles[slot])));
  });
});
