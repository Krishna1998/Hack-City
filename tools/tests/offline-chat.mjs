import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NPC_ORDER, createInitialSimulationState } from '../../src/data/npcs.ts';
import { buildOfflineNpcReply, buildOfflineGroupReply } from '../../src/utils/localNpcFallback.ts';

const sim = createInitialSimulationState();
const validEmotions = new Set(['Neutral', 'Friendly', 'Suspicious', 'Angry', 'Panicked']);
for (const id of NPC_ORDER) {
  const runtime = { ...sim.npcs[id], trust: 100, secretUnlocked: false };
  for (const text of ['hello', 'weather', 'police', 'mission', 'thanks', 'idiot']) {
    const reply = buildOfflineNpcReply({ npcId: id, userMessage: text, runtime, world: sim.world });
    assert.ok(reply.reply.length > 0, id);
    assert.ok(validEmotions.has(reply.emotion), id);
  }
  const ask = (state) => buildOfflineNpcReply({ npcId: id, userMessage: 'Any heist clues?', runtime: state, world: sim.world });
  const clue = ask(runtime);
  assert.ok(clue.secretRevealed && clue.discoveredClue?.title && clue.discoveredClue?.detail, id);
  assert.equal(ask({ ...runtime, secretUnlocked: true }).discoveredClue, null, id);
  if (id !== 'zoya') assert.equal(ask({ ...runtime, trust: 0 }).discoveredClue, null, id);
}
const group = buildOfflineGroupReply({ primary: sim.npcs.marco, partner: sim.npcs.elena, userMessage: 'Any heist clues?', world: sim.world });
assert.ok(group.replyA.includes('privately'));
assert.ok(group.replyB.includes('privately'));
const app = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');
assert.doesNotMatch(app, /userMessage:\s*trimmed\b/, 'Both offline branches must use the in-scope message');
assert.match(app, /buildOfflineGroupReply\(/);
console.log('Offline dialogue: all 13 NPCs, trust gates, clue deduplication, group chat and message wiring passed.');
