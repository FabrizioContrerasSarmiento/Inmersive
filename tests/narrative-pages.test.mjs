import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { narrativePages } from '../data/narrativePages.js';
import { danceBones } from '../lib/storyModel.js';
import { levels } from '../data/levels.js';
import { completeDebugProgress, emptyDebugProgress } from '../lib/debugProgress.js';
import { completionSummary } from '../lib/levelCompletion.js';

test('all seven rewards have real pages and use the animated Donkey GLB', () => {
 for(const level of levels){const page=narrativePages[level.id];assert.ok(existsSync('public'+page.image));const bytes=readFileSync('public'+page.model);assert.equal(bytes.toString('utf8',0,4),'glTF');const json=JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)));const names=new Set(json.nodes.map(n=>n.name));
 assert.equal(page.character,'Burro');assert.equal(page.model,'/3d/donkey_pocket_shrek_and_animations.glb');assert.equal(page.rig,'donkey');
 for(const [name] of danceBones[page.rig]||[])assert.ok(names.has(name),name);
 for(const clip of ['m_Donkey_int_footTap1','m_Donkey_gift_mexican','m_Donkey_tickleLoop'])assert.ok(json.animations.some(a=>a.name===clip));
 assert.ok(page.placement.left>=65);assert.ok(page.placement.top+page.placement.height<=100);
 }
});
test('the narrative destination still requires all seven victories, in any test order',()=>{
 let progress=emptyDebugProgress();const order=['castillo','pantano','duloc','bosque','torre','luciernagas','guardias'];
 order.forEach((id,index)=>{progress=completeDebugProgress(progress,id);assert.equal(completionSummary(progress.completedLevels).allLevelsCompleted,index===6);});
});
