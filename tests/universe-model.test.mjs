import { createHash } from "node:crypto";
import { closeSync, createReadStream, openSync, readFileSync, readSync, statSync } from "node:fs";
import { once } from "node:events";
import test from "node:test";
import assert from "node:assert/strict";

const PARTS = [
  "public/quiz/fountain_of_benzaiten_and_world_women_statues.glb.part-01",
  "public/quiz/fountain_of_benzaiten_and_world_women_statues.glb.part-02",
];
const EXPECTED_SIZE = 120634744;
const EXPECTED_SHA256 = "87dfb2b8eeb67399dee645c5cafb1f72cda0ba8ab93c413a9eb01a8d97e922cb";

test("the deployable model parts reconstruct the original textured GLB", async () => {
  const sizes = PARTS.map((part) => statSync(part).size);
  assert.deepEqual(sizes, [67108864, 53525880]);
  assert.equal(sizes.reduce((total, size) => total + size, 0), EXPECTED_SIZE);
  sizes.forEach((size) => assert.ok(size < 100 * 1024 * 1024));

  const header = Buffer.alloc(12);
  const descriptor = openSync(PARTS[0], "r");
  assert.equal(readSync(descriptor, header, 0, header.length, 0), header.length);
  closeSync(descriptor);
  assert.equal(header.readUInt32LE(0), 0x46546c67);
  assert.equal(header.readUInt32LE(4), 2);
  assert.equal(header.readUInt32LE(8), EXPECTED_SIZE);

  const hash = createHash("sha256");
  for (const part of PARTS) {
    const stream = createReadStream(part);
    stream.on("data", (chunk) => hash.update(chunk));
    await once(stream, "end");
  }
  assert.equal(hash.digest("hex"), EXPECTED_SHA256);
});

test("the 3D world loads both deployable parts and falls back after model errors", () => {
  const worldSource = readFileSync("components/universe/UniverseWorld.js", "utf8");
  const experienceSource = readFileSync("components/universe/UniverseExperience.js", "utf8");
  PARTS.forEach((part) => assert.match(worldSource, new RegExp(part.split("/").at(-1))));
  assert.match(experienceSource, /onModelError=\{\(\) => setFallback2d\(true\)\}/);
});
