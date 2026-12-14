import { NPC_PROFILES, formatCityTime } from '../data/npcs';
import type {
  GroupChatResponse,
  NpcChatResponse,
  NpcId,
  NpcRuntimeState,
  WorldState,
} from '../types/simulation';

const OFFLINE_CLUES: Record<NpcId, readonly [number, string, string]> = {
  "marco": [
    70,
    "Getaway Car: Matte-Black Turbo Banshee",
    "Viper Rohan Khanna paid me to change the plates on the getaway coupe; the driver was headed to Harbor Pier 9."
  ],
  "elena": [
    55,
    "Undercover Stakeout & Freq 154.82 MHz",
    "Inspector Arjun was watching the street from my cafe and his radio mentioned a dock-bound getaway coupe."
  ],
  "marcus": [
    60,
    "Heist Extraction: Pier 9 at 02:30 AM",
    "Our task force expects the heist crew to attempt a boat extraction at Harbor Pier 9."
  ],
  "meera": [
    60,
    "ER Patient Drop: Pier 9 SLIP-09 Tag",
    "A frightened runner dropped a slip tag connecting the heist to Pier 9."
  ],
  "aarav": [
    60,
    "Drone Footage: Pier 9 Locker #4",
    "My drone filmed a silver lockbox being hidden in Blue Boathouse Locker #4."
  ],
  "zoya": [
    0,
    "Marina VIP Gossip: Pier 9 Boat Key",
    "I overheard Viper Rohan bragging about a spare boat key near the blue boathouse."
  ],
  "rohan": [
    60,
    "Casino Cage Alert: Marked Bank Bills",
    "A snake-ring courier tried to exchange marked bank bills and left a Pier 9 valet stub."
  ],
  "nisha": [
    60,
    "CyberTech Log: Harbor Camera Blackout",
    "A CyberTech traffic-grid override concealed the heist car's route to the harbor."
  ],
  "kabir": [
    65,
    "Night Market Order: Pier 9 Safehouse Crates",
    "Two mysterious customers ordered provisions for the blue boathouse at Pier 9."
  ],
  "maya": [
    60,
    "35mm Cinema Reel: Viper Rohan’s Keycard",
    "My night footage shows Viper Rohan handing a blue dock keycard to the driver."
  ],
  "devika": [
    60,
    "Resort Manifest: Stealth Catamaran Mirage",
    "The resort manifest links the S.S. Mirage to the heist crew's Pier 9 extraction."
  ],
  "tariq": [
    60,
    "Pier 9 Signal: Three Foghorn Blasts",
    "The getaway crew was arranging a secret signal at Pier 9."
  ],
  "sid": [
    65,
    "Apex Audit: $4.2M Pier 9 Shell Wire",
    "The audit links a flagged shell-company wire to Harbor Logistics and the bank vault."
  ]
};

/**
 * Generates a character- and context-aware offline NPC response so Hack City
 * can provide local dialogue on static hosts like GitHub Pages without a backend.
 */
export function buildOfflineNpcReply(params: {
  npcId: NpcId;
  userMessage: string;
  runtime: NpcRuntimeState;
  world: WorldState;
  allowClueReveal?: boolean;
}): NpcChatResponse {
  const { npcId, userMessage, runtime, world } = params;
  const profile = NPC_PROFILES[npcId];
  const lower = userMessage.toLowerCase();
  const cityTime = formatCityTime(world.clockMinutes);
  const firstName = profile.shortName.split(' ')[0];
  const [clueTrust, clueTitle, clueDetail] = OFFLINE_CLUES[npcId];
  const canReveal = params.allowClueReveal !== false;

  let reply = '';
  let trustChange = 1;
  let emotion = runtime.emotion;
  let newMemoryFact: string | null = null;
  let discoveredClue: NpcChatResponse['discoveredClue'] = null;
  let secretRevealed = false;
  let reputationDelta = 0;

  if (/heist|bank|vault|rohan|pier|banshee|viper|clue|alibi|154\.82/.test(lower)) {
    if (runtime.secretUnlocked) {
      reply = `I already told you what I know about ${clueTitle}. Check your clues tab and cross-reference the others in ${profile.districtTag}.`;
    } else if (!canReveal) {
      reply = `Let's talk about that privately at ${profile.location}. I won't share sensitive leads in a group.`;
    } else if (runtime.trust >= clueTrust) {
      secretRevealed = true;
      discoveredClue = {
        title: clueTitle,
        detail: clueDetail,
      };
      reply = `Alright, keep your voice down. You've earned enough trust around ${profile.location}—here's the real intel: ${clueDetail}`;
      trustChange = 3;
      emotion = 'Neutral';
      newMemoryFact = `Shared secret intel (${clueTitle}) with the player at ${cityTime}.`;
    } else {
      reply = `Whoa, throwing around heist talk at ${cityTime} in ${profile.location}? Build some trust with me first before expecting me to burn my sources.`;
      trustChange = 1;
      emotion = 'Suspicious';
    }
  } else if (/police|cop|heat|wanted|marcus|siren|lockdown/.test(lower)) {
    reply =
      world.cityEvent === 'Quiet Night'
        ? `Patrols are light right now (${cityTime}), but HCPD drones still sweep ${profile.districtTag} if you push your luck.`
        : `City alert is active: ${world.cityEvent}. Keep your head low around ${profile.location} and watch the intersections.`;
    emotion = 'Suspicious';
    trustChange = 1;
  } else if (/weather|rain|heat|night|time|sky/.test(lower)) {
    reply = `${world.weather} at ${cityTime} changes how the whole strip moves. ${profile.location} always gets interesting when the neon hits the pavement.`;
    emotion = 'Friendly';
    trustChange = 1;
  } else if (/help|quest|job|mission|work|credits|pay/.test(lower)) {
    reply = `If you're looking for work or credits, open AI Missions in the top bar—or cruise ${profile.districtTag} and watch for live street ops.`;
    emotion = 'Neutral';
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

/** Offline group chat does not unlock clues: that remains a private NPC conversation. */
export function buildOfflineGroupReply(params: {
  primary: NpcRuntimeState;
  partner: NpcRuntimeState;
  userMessage: string;
  world: WorldState;
}): GroupChatResponse {
  const { primary, partner, userMessage, world } = params;
  const a = buildOfflineNpcReply({ npcId: primary.id, runtime: primary, userMessage, world, allowClueReveal: false });
  const b = buildOfflineNpcReply({ npcId: partner.id, runtime: partner, userMessage, world, allowClueReveal: false });
  return {
    replyA: a.reply, replyB: b.reply, replyLang: a.replyLang,
    emotionA: a.emotion, emotionB: b.emotion,
    trustChangeA: a.trustChange, trustChangeB: b.trustChange,
    pairAffinityDelta: 0, lieExposed: null,
    newMemoryForA: a.newMemoryFact, newMemoryForB: b.newMemoryFact,
    reputationDelta: (a.reputationDelta ?? 0) + (b.reputationDelta ?? 0),
  };
}
