import { NPC_PROFILES, formatCityTime } from '../data/npcs';
import type {
  NpcChatResponse,
  NpcId,
  NpcRuntimeState,
  WorldState,
} from '../types/simulation';

/**
 * Generates a character- and context-aware offline NPC response so Hack City
 * works 100% client-side on static hosts like GitHub Pages without a backend.
 */
export function buildOfflineNpcReply(params: {
  npcId: NpcId;
  userMessage: string;
  runtime: NpcRuntimeState;
  world: WorldState;
}): NpcChatResponse {
  const { npcId, userMessage, runtime, world } = params;
  const profile = NPC_PROFILES[npcId];
  const lower = userMessage.toLowerCase();
  const cityTime = formatCityTime(world.clockMinutes);
  const firstName = profile.shortName.split(' ')[0];

  let reply = '';
  let trustChange = 1;
  let emotion = runtime.emotion;
  let newMemoryFact: string | null = null;
  let discoveredClue: NpcChatResponse['discoveredClue'] = null;
  let secretRevealed = false;
  let reputationDelta = 0;

  if (/heist|bank|vault|rohan|pier|banshee|viper|clue|alibi|154\.82/.test(lower)) {
    if (runtime.trust >= 55 && !runtime.secretRevealed && profile.secretClueTitle) {
      secretRevealed = true;
      discoveredClue = {
        title: profile.secretClueTitle,
        detail: profile.secretKnowledge,
      };
      reply = `Alright, keep your voice down. You've earned enough trust around ${profile.location}—here's the real intel: ${profile.secretKnowledge}`;
      trustChange = 3;
      emotion = 'Intrigued';
      newMemoryFact = `Shared secret intel (${profile.secretClueTitle}) with the player at ${cityTime}.`;
    } else if (runtime.trust < 55) {
      reply = `Whoa, throwing around heist talk at ${cityTime} in ${profile.location}? Build some trust with me first before expecting me to burn my sources.`;
      trustChange = 1;
      emotion = 'Suspicious';
    } else {
      reply = `I already told you what I know about ${profile.secretClueTitle || 'the heist'}. Check your clues tab and cross-reference the others in ${profile.districtTag}.`;
      trustChange = 1;
    }
  } else if (/police|cop|heat|wanted|marcus|siren|lockdown/.test(lower)) {
    reply =
      world.cityEvent === 'Quiet Night'
        ? `Patrols are light right now (${cityTime}), but VCPD drones still sweep ${profile.districtTag} if you push your luck.`
        : `City alert is active: ${world.cityEvent}. Keep your head low around ${profile.location} and watch the intersections.`;
    emotion = 'Guarded';
    trustChange = 1;
  } else if (/weather|rain|heat|night|time|sky/.test(lower)) {
    reply = `${world.weather} at ${cityTime} changes how the whole strip moves. ${profile.location} always gets interesting when the neon hits the pavement.`;
    emotion = 'Relaxed';
    trustChange = 1;
  } else if (/help|quest|job|mission|work|credits|pay/.test(lower)) {
    reply = `If you're looking for work or credits, open AI Missions in the top bar—or cruise ${profile.districtTag} and watch for live street ops.`;
    emotion = 'Intrigued';
    trustChange = 2;
    reputationDelta = 1;
  } else if (/trust|friend|ally|sorry|thanks|thank/.test(lower)) {
    reply = `Appreciate that. Around ${profile.location}, actions speak louder than words—keep backing me up and I'll have your back too.`;
    emotion = 'Friendly';
    trustChange = 3;
    reputationDelta = 1;
    newMemoryFact = `Player spoke respectfully with ${firstName} at ${cityTime}.`;
  } else if (/threat|lie|liar|stupid|idiot|shut up|kill|fight/.test(lower)) {
    reply = `Watch your tone. Pull that attitude in ${profile.districtTag} again and we're done talking.`;
    emotion = 'Angry';
    trustChange = -5;
    reputationDelta = -2;
    newMemoryFact = `Player was hostile toward ${firstName} at ${cityTime}.`;
  } else {
    reply = `${firstName} here at ${profile.location}. ${world.weather} outside, ${cityTime} on the clock. Ask me about the heist, the streets, or check in when you need backup.`;
    trustChange = 1;
  }

  return {
    reply,
    replyLang: 'en-US',
    emotion,
    trustChange,
    newMemoryFact,
    discoveredClue,
    secretRevealed,
    reputationDelta,
  };
}
