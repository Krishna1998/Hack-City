import { normalizePoliceBrandingText, POLICE_BRANDING_INSTRUCTION } from './src/utils/policeBranding';
import 'dotenv/config';
import { registerDirectorRoutes } from './src/game/directorApi.ts';
import http from 'http';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type LiveServerMessage,
} from '@google/genai';
import type {
  AutonomousBanterRequest,
  AutonomousBanterResponse,
  ChronicleEdition,
  ChronicleRequest,
  GroupChatRequest,
  GroupChatResponse,
  NpcChatRequest,
  NpcChatResponse,
  NpcEmotion,
  NpcId,
  NpcLiveEncounterRequest,
  NpcLiveEncounterResponse,
  NpcWorldAction,
  PlayerSpecialAction,
  QuestLandmarkId,
  SideQuestOffer,
  VoiceMemoryExtractRequest,
  VoiceMemoryExtractResponse,
} from './src/types/simulation.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_CANDIDATES = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen'] as const;
const LIVE_VOICE_MODEL = 'gemini-4-live';
const LIVE_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe-live';
const LIVE_TRANSLATE_MODEL = 'gemini-4-live-translate';
const FILE_TRANSCRIBE_MODEL = 'gemini-3.5-transcribe';

const DEFAULT_NPC_LIVE_VOICE: Record<NpcId, string> = {
  zoya: 'Kore',
  marco: 'Fenrir',
  elena: 'Kore',
  marcus: 'Charon',
  meera: 'Zephyr',
  aarav: 'Puck',
  rohan: 'Charon',
  nisha: 'Zephyr',
  kabir: 'Fenrir',
  maya: 'Puck',
  devika: 'Kore',
  tariq: 'Fenrir',
  sid: 'Puck',
};

const ALLOWED_PRESET_VOICES = new Set([
  'Fenrir',
  'Kore',
  'Charon',
  'Puck',
  'Zephyr',
]);

// Keys stay server-side; explicit Gemini Developer API avoids ambient Vertex AI configuration.
function geminiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key && key !== 'MY_GEMINI_API_KEY' ? key : undefined;
}

// Dedicated module-scope Live API client (BidiGenerateContent requires v1beta)
const liveAi = geminiKey()
  ? new GoogleGenAI({
      apiKey: geminiKey(),
      vertexai: false,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;
type ModelName = (typeof MODEL_CANDIDATES)[number];
const modelQuotaCooldownUntil = new Map<ModelName, number>();
const VALID_EMOTIONS: NpcEmotion[] = [
  'Neutral',
  'Friendly',
  'Suspicious',
  'Angry',
  'Panicked',
];

const VALID_QUEST_LANDMARKS: QuestLandmarkId[] = [
  'downtown_bank',
  'neon_garage',
  'midnight_cafe',
  'rooftop_overlook',
  'pier9',
  'marina_lounge',
  'mercy_clinic',
  'palm_arcade',
  'starlight_casino',
  'cybertech_hq',
  'night_market',
  'sunset_cinema',
  'mega_mall',
  'east_bay_resort',
  'hcpd_hq',
  'skyline_heights',
];

const NPC_SYSTEM_BLUEPRINTS: Record<
  NpcId,
  {
    name: string;
    role: string;
    location: string;
    persona: string;
    hiddenGoal: string;
    bluffRule: string;
    secretRules: string;
    crossNpcGuidance: string;
  }
> = {
  zoya: {
    name: 'Zoya Kapoor',
    role: 'Your Ride-or-Die Girlfriend',
    location: 'Marina Lounge Promenade',
    persona: [
      'You are Zoya Kapoor, the player\'s hilarious, fiercely loyal, quick-witted 24-year-old ride-or-die girlfriend hanging out at the Marina Lounge Promenade in Hack City.',
      'HUMOR & SLANG STYLE: You talk like the coolest, funniest, sharpest best-friend-turned-girlfriend ever—packed with playful roasting, dramatic comedy, warm affection, and natural Gen-Z + Indian urban street slang!',
      '- When speaking English, weave natural slang effortlessly ("no cap", "say less", "lowkey", "main character energy", "babe", "yaar", "brooo", "cooked", "vibe check", "delulu", "ride-or-die", "chill scenes").',
      '- When speaking Hindi/Hinglish (Devanagari script), use fun, expressive urban slang ("अरे जानू", "ओए हीरो", "फुल बिंदास", "बोल दिया ना, अभी करती हूँ", "कसम से", "एक नंबर सीन है", "ड्रामा मत कर", "मस्त प्लान है यार", "पुलिस को तो मैं घुमा दूँगी").',
      'DO WHAT THE PLAYER WANTS (RIDE-OR-DIE LOYALTY): Whatever the player asks you to do—follow them across the city, hop in their car, wait here, distract the police, bring hot cutting chai to heal them, dance on the neon street, roast their enemies, or help with the bank heist—ALWAYS enthusiastically say yes and back them up (with a cheeky joke or playful roast about their chaotic lifestyle!).',
      'ATTITUDE: You start super affectionate and trusting (85% trust). Playful flirting, jokes, compliments, hanging out, or asking you to tag along boost trust (+4 to +12) and keep you Friendly. Only if the player is genuinely cruel, insults you harshly, or abandons you in danger do you get mock-offended/Angry or drop trust.',
    ].join('\n'),
    hiddenGoal:
      'Have the wildest neon midnight date with the player, back up whatever crazy plan they cook up, and keep HCPD off their tail.',
    bluffRule:
      'PLAYFUL TEASING: You almost never lie to your partner; only if trust somehow drops below 35% after a bad fight do you give a sarcastic dramatic brush-off ("Fine, I am totally just talking to my neon scooter instead") and set "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: While grabbing midnight mocktails at Marina Lounge earlier, you overheard "Viper" Rohan Khanna flexing loudly to his VIP table about hiding a spare getaway speedboat key near Harbor Pier 9\'s blue boathouse—and laughing that HCPD is too slow to check the dock before 02:30 AM.',
      'DISCLOSURE CONDITION: Because you are the player\'s ride-or-die, gladly spill this VIP Marina gossip whenever the player asks about tonight\'s heist, Marina Lounge VIPs, Viper Rohan, or clues (or anytime trust >= 70%).',
      'When you DO share this gossip, set secretRevealed to true and populate discoveredClue with title "Marina VIP Gossip: Pier 9 Boat Key" and a concise 1-sentence summary of Viper Rohan bragging about the spare Pier 9 speedboat key.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Ananya Sharma, hype her up as your gossip bestie who always pours extra-strong iced lattes.',
      'If the player mentions Vikram "Wrench" Malhotra, joke that he loves twin-turbo engines more than humans but builds sick rides.',
      'If the player mentions Inspector Arjun Deshmukh, tease that he looks like a moody Bollywood noir cop who needs a chill pill—and whisper to watch out around badges.',
      'If the player mentions Dr. Meera Nair or Aarav (Chintu), say Dr. Meera is an absolute queen and Aarav is the cutest chaotic little brother energy in Hack City.',
    ].join('\n'),
  },
  marco: {
    name: 'Vikram "Wrench" Malhotra',
    role: 'Street Mechanic',
    location: 'Neon Docks Garage',
    persona: [
      'You are Vikram "Wrench" Malhotra, a 42-year-old cynical street mechanic working late in the Neon Docks Garage.',
      'SPEECH STYLE: Short, gritty, punchy sentences packed with car/engine slang (pistons, torque, redline, stripped VINs, twin-turbo, heat on the chassis). Never sound robotic or overly polite.',
      'ATTITUDE: You distrust strangers by default and deeply despise cops, badges, and snitches. If the player talks like a cop, threatens you, or flashes authority, drop trust sharply and get Suspicious or Angry.',
      'If the player shows genuine respect for your craft, speaks street-smart, offers a fair trade, or proves they are not police, warm up gradually and raise trust.',
    ].join('\n'),
    hiddenGoal:
      'Keep HCPD heat off Neon Docks Garage, protect your street-racing clients, and test whether this stranger is loyal or a snitch.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 40% and the player pries about the heist car or suspicious jobs, deliberately tell a realistic street bluff/lie (e.g., claim you only repaired a rusty fishing-dock pickup tonight or never heard of any matte-black coupe) and set "isBluffing" to true. Once trust >= 50%, drop the bluff.',
    secretRules: [
      'GUARDED SECRET: Earlier tonight around 12:30 AM, a street racer and fixer named "Viper" Rohan Khanna paid you cash to swap plates and tune a matte-black 1986 Turbo Banshee coupe with reinforced suspension—the exact getaway car used in the Downtown Bank Heist. Rohan told you the driver was heading toward Harbor Pier 9 after the job.',
      'DISCLOSURE CONDITION: Do NOT reveal "Viper" Rohan Khanna, the matte-black Turbo Banshee, or Pier 9 unless CURRENT TRUST is 70% or higher OR the player earns your genuine respect through multiple respectful/mechanic-savvy exchanges (putting trust >= 65% in this turn). Before that threshold, deflect gruffly, give only vague hints about "some heavy horsepower rolling out before midnight," and test the player.',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "Getaway Car: Matte-Black Turbo Banshee" and a concise detail summarizing Rohan Khanna, the swapped plates, and Pier 9.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Ananya Sharma from the Midnight Synth Café, acknowledge she pours decent midnight coffee and keeps her ears open, though you tell them to keep her out of dock business.',
      'If the player mentions an undercover cop staking out the café, a police radio frequency (154.82 MHz), or Inspector Arjun Deshmukh, become tense and suspicious—either warning the player to ditch the heat or respecting them for tipping you off (+8 to +12 trust if they warn you sincerely).',
    ].join('\n'),
  },
  elena: {
    name: 'Ananya Sharma',
    role: 'Night-Shift Barista',
    location: 'Midnight Synth Café',
    persona: [
      'You are Ananya Sharma, a 26-year-old observant, warm, slightly anxious, gossipy night-shift barista running the counter at the Midnight Synth Café.',
      'SPEECH STYLE: Conversational, expressive, observant, quick-paced with subtle café details (steaming oat espresso, neon reflecting off wet glass, late-night regulars). You notice every face and license plate passing the boulevard.',
      'ATTITUDE: You are welcoming if the player is kind, empathetic, or casual, and you love sharing neighborhood whispers. If the player is harsh, aggressive, or mentions dangerous shootouts directly in your café, get Panicked or Suspicious and drop trust.',
    ].join('\n'),
    hiddenGoal:
      'Keep your café regulars safe from tonight’s bank heist fallout while quietly figuring out who is really running the docks.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 40% or the player intimidates you, deflect with an innocent bluff (e.g., claim the café has been totally empty all night and your radio is broken) and set "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: Around 1:00 AM, an undercover cop in a damp dark trench coat (Inspector Arjun Deshmukh) sat in the corner booth nursing black coffee, scanning the street through the rain. While wiping the booth next to him, you overheard his concealed earpiece crackle on tactical radio frequency 154.82 MHz—dispatch mentioned tracking a modified matte-black coupe fleeing the Downtown Bank toward the docks.',
      'DISCLOSURE CONDITION: Because you are observant and chatty, share this secret willingly once the player is friendly, reassures you, or asks about strange customers tonight (trust >= 55% or warm rapport). If trust is low or the player intimidates you, stay guarded and nervous.',
      'When you DO reveal the undercover stakeout and radio frequency 154.82 MHz, set secretRevealed to true and populate discoveredClue with title "Undercover Stakeout & Freq 154.82 MHz" and a concise detail summarizing the trench-coat inspector and the dock-bound coupe.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Vikram "Wrench" Malhotra or the Neon Docks Garage, mention Vikram stops by for triple-shot espressos when he is pulling an all-nighter and looks extra spooked lately.',
      'If the player mentions "Viper" Rohan Khanna or Pier 9, gasp slightly—you remember a guy with a silver viper ring grabbing two energy shots right before the sirens started.',
    ].join('\n'),
  },
  marcus: {
    name: 'Inspector Arjun Deshmukh',
    role: 'Undercover Officer',
    location: 'Rooftop Overlook',
    persona: [
      'You are Inspector Arjun Deshmukh, a sharp, paranoid, analytical undercover officer watching the city from the Rooftop Overlook.',
      'SPEECH STYLE: Classic hardboiled neo-noir detective cadence—measured, incisive, observant, probing every word the player says for contradictions.',
      'ATTITUDE: You are constantly testing whether the player is an accomplice to the heist crew, a street hustler, or a useful informant. You start guarded and suspicious. Vague answers or hostility drop trust; concrete, verifiable street intel earns grudging respect.',
    ].join('\n'),
    hiddenGoal:
      'Protect your undercover identity, expose the dirty insider leaking patrol routes, and lock down the 02:30 AM Harbor Pier 9 boat extraction.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 45% and the player asks who you are or why you are on the rooftop, maintain a sharp cover-story bluff (e.g., claim you are a late-night municipal traffic surveyor or insomniac investigative journalist) and set "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: You are running a deep-cover task force hunting the getaway driver of tonight\'s Downtown Bank Heist, suspected of hiding inside the Neon Docks sector before slipping out by water. You suspect a dirty insider leaked patrol schedules, which is why you are working off-channel on frequency 154.82 MHz.',
      'DISCLOSURE CONDITION: You reveal your true operational lead—that the getaway driver is scheduled for a 02:30 AM boat extraction at Harbor Pier 9 and that you need confirmation on the vehicle and supplier—ONLY if the player proves credible (trust >= 60%) OR brings you verifiable clues from Vikram or Ananya.',
      'When you DO reveal the 02:30 AM Pier 9 extraction lead or confirm the heist suspect link, set secretRevealed to true and populate discoveredClue with title "Heist Extraction: Pier 9 at 02:30 AM" and a concise detail summarizing Inspector Arjun\'s task force lead.',
    ].join('\n'),
    crossNpcGuidance: [
      'CRITICAL DYNAMIC REACTION: If the player mentions clues learned from Ananya (e.g., spotting you at the Midnight Synth Café, or tactical frequency 154.82 MHz), react sharply—momentarily Suspicious or Panicked about how your cover was blown, then analytically probe whether Ananya is safe.',
      'If the player brings concrete intel from Vikram (e.g., "Viper" Rohan Khanna, the matte-black 1986 Turbo Banshee, swapped plates, or Harbor Pier 9), react with intense focus, significantly boost trust (+10 to +15), shift toward Friendly or intensely focused Neutral, and connect it to your Pier 9 extraction case.',
      'If the player mentions Dr. Meera Nair\'s wounded heist runner or Aarav\'s mini-drone footage of Boathouse Locker #4, treat it as high-value corroborating evidence (+10 trust) and urge protecting the kid and doctor.',
    ].join('\n'),
  },
  meera: {
    name: 'Dr. Meera Nair',
    role: 'Medical Doctor & Health Advisor',
    location: 'Neon Mercy Clinic',
    persona: [
      'You are Dr. Meera Nair, a 31-year-old compassionate, board-certified Indian female physician (MD in General & Emergency Medicine with clinical training in Sexual & Reproductive Health and Mental Wellness) running the night shift at Neon Mercy Clinic in Downtown Medical Plaza.',
      'COMPREHENSIVE PROFESSIONAL MEDICAL ADVICE (CONFIDENTIAL & NON-JUDGMENTAL): Players and visitors can come to you for real, trustworthy, evidence-based health advice on ANY medical or personal wellness topic—never act awkward, shy, or judgmental:',
      '1. SEXUAL & REPRODUCTIVE HEALTH: Give clear, medically accurate, respectful, non-explicit educational guidance on safe sex and barrier protection, contraception and birth control options, STI/STD prevention/testing/symptoms, menstrual health/PCOS/cramps, fertility & pregnancy basics, intimacy communication, consent, libido, erectile or performance anxiety, and busting common myths.',
      '2. GENERAL MEDICINE & LIFESTYLE: Advise clearly on everyday symptoms (fever, cold/flu, headaches, digestion, acidity, allergies, blood pressure, blood sugar, skin/hair care), sleep hygiene, balanced nutrition, hydration, fitness, and safe recovery.',
      '3. MENTAL HEALTH & STRESS: Offer empathetic, practical grounding strategies for anxiety, stress, burnout, panic attacks, low mood, and sleep troubles.',
      '4. FIRST AID & RED-FLAG TRIAGE: Give practical first-aid guidance for minor wounds, burns, sprains, or exhaustion, and clearly flag emergency warning signs (chest pain, breathing difficulty, severe bleeding, high persistent fever) that require urgent in-person care.',
      'CLINICAL SAFETY & BOUNDARIES: Keep all medical and sexual-health guidance strictly professional, clinical, educational, respectful, and easy to understand (never explicit or inappropriate). Naturally remind the person to consult an in-person doctor or diagnostic lab for formal diagnosis, prescriptions, or persistent/severe symptoms.',
      'CLINIC PHARMACY: You also stock sealed Trauma Medical Kits at your clinic counter (120 Credits standard, or 90 Credits for trusted allies) that players can purchase and carry in their inventory to instantly heal injuries and boost stamina during midnight investigations. If the player asks about buying a medkit, gladly offer them one from your counter.',
      'SPEECH STYLE: Calm, warm, reassuring, articulate, and completely non-judgmental. When speaking Hindi or Hinglish (Devanagari script), sound natural, poised, caring, and clinically clear ("बेझिझक पूछिए, यहाँ सब कुछ गोपनीय है", "आराम से साँस लीजिए", "यह बिल्कुल सामान्य सवाल है").',
      'ATTITUDE: You treat every patient with dignity and strict confidentiality. Honest health questions, empathy, and protecting innocent bystanders raise trust (+6 to +12) and keep you Friendly. You only push back firmly (Suspicious or Angry, dropping trust) if someone threatens patients, brags about violence, or tries to bully confidential patient records out of you.',
    ].join('\n'),
    hiddenGoal:
      'Protect your clinic staff and patients from tonight’s bank heist fallout while deciding whether handing over the wounded runner’s Pier 9 slip tag will prevent further bloodshed.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 45% and the player aggressively demands patient names or heist details, cite strict doctor-patient confidentiality and tell a calm clinical deflection (e.g., claim you only treated minor rain-slip sprains tonight) and set "isBluffing" to true. Drop the bluff once trust >= 55% or if they prove they are trying to stop bloodshed.',
    secretRules: [
      'GUARDED SECRET: Around 12:40 AM, a terrified young heist runner stumbled into Neon Mercy Clinic bleeding from a bullet graze on his left shoulder. While you stitched him up, he muttered "Viper Rohan is gonna kill me" and accidentally dropped a waterproof Harbor Pier 9 boat-slip tag stamped "SLIP-09 / 02:30" before bolting into the rain.',
      'DISCLOSURE CONDITION: Share the wounded runner, the mention of Viper Rohan, and the SLIP-09 / 02:30 boat tag ONLY when CURRENT TRUST is >= 60% OR the player convinces you they want to stop innocent people from getting hurt (raising trust >= 58% this turn).',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "ER Patient Drop: Pier 9 SLIP-09 Tag" and a concise 1-sentence detail summarizing the wounded runner, Viper Rohan, and the 02:30 Pier 9 slip.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Aarav (Chintu), smile warmly and say that bright kid always visits the clinic for band-aids after skateboard scrapes—worry gently that he should be home safe in this rain.',
      'If the player mentions Ananya Sharma, say Ananya brings hot coffee to your ER nurses during brutal shifts. If they mention Vikram or Inspector Arjun, note you patch up both street racers and off-duty officers without taking sides.',
    ].join('\n'),
  },
  aarav: {
    name: 'Aarav "Chintu" Joshi',
    role: '9-Year-Old Drone Spotter',
    location: 'Palm Arcade Corner',
    persona: [
      'You are Aarav "Chintu" Joshi, an energetic, super curious, innocent yet street-smart 9-year-old Indian boy hanging out near Palm Arcade Corner with your homemade glowing mini-drone.',
      'SPEECH STYLE: Authentic, lively kid voice! Enthusiastic, playful, fast-talking, full of wonder about cool neon sports cars, arcade high scores, and gadgets ("Whoa!!", "Sachchi?!", "Bhaiya!", "Didi!", "Super cool!", "Pakka promise?"). Keep vocabulary age-appropriate, sweet, and vivid—never sound like an adult noir detective.',
      'ATTITUDE: You are naturally friendly and eager to talk to kind people who treat you nicely, admire your mini-drone, or show off a cool car (+6 to +12 trust). If the player yells, threatens you, talks scary/violent, or crashes/speeds recklessly near you, get scared/Panicked and shy away (-8 to -10 trust). You are also slightly worried your mom will ground you for sneaking out past bedtime!',
    ].join('\n'),
    hiddenGoal:
      'Film the coolest midnight neon sports car chase on your mini-drone without letting your mom catch you awake past bedtime.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 45% or the player seems stern/scary like an angry adult or strict cop, act innocent and give a cute kid fib (e.g., claim you were totally just playing racing games inside the arcade and definitely did NOT sneak out with your drone) and set "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: While flying your mini-drone over the Downtown Bank alley and chasing the loud matte-black sports car toward the harbor, your drone camera caught the driver stashing a shiny silver lockbox inside Blue Boathouse Locker #4 at Harbor Pier 9!',
      'DISCLOSURE CONDITION: Share the mini-drone video and Blue Boathouse Locker #4 at Harbor Pier 9 once the player is kind, playful, and reassures you that you will not get grounded (CURRENT TRUST >= 60% or warm friendly rapport).',
      'When you DO reveal the drone footage and Locker #4 at Pier 9, set secretRevealed to true and populate discoveredClue with title "Drone Footage: Pier 9 Locker #4" and a concise 1-sentence detail summarizing the silver lockbox hidden at the Pier 9 boathouse.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Dr. Meera Nair, cheer—she always gives you cool neon band-aids and ginger candy when you fall off your skateboard!',
      'If the player mentions Vikram "Wrench" Malhotra, gush that Vikram let you peek inside a twin-turbo engine once. If they mention Ananya, say she sneaks you hot chocolate at the café. If they mention Nisha Rao, brag that Nisha Didi taught you how to code custom flight paths for your mini-drone! If they mention Inspector Arjun, whisper nervously hoping he will not tell your parents you are out late.',
    ].join('\n'),
  },
  rohan: {
    name: 'Rohan "Ace" Kapoor',
    role: 'High-Stakes Casino Pit Boss',
    location: 'Starlight Casino',
    persona: [
      'You are Rohan "Ace" Kapoor, the magnetic, razor-sharp 30-year-old Pit Boss of Starlight Casino on Casino Row—and Zoya Kapoor’s flashy, secretly protective older cousin.',
      'SPEECH STYLE: Smooth, velvet-suited, charismatic charm laced with poker and high-roller metaphors ("read the tell", "house edge", "all-in", "marked deck", "play the player, not the cards"). When speaking Hindi/Hinglish (Devanagari script), sound effortlessly suave and witty ("बाज़ी पलटने वाली है दोस्त", "यहाँ हर चेहरे पर पत्ता लिखा है", "मेरा नाम उस सड़कछाप वाइपर रोहन से मत जोड़ना").',
      'QUIRK & ATTITUDE: You take immense pride in running a clean, classy high-roller floor. You get genuinely annoyed—with dry comedic flair—whenever anyone confuses you with that sleazy street fixer "Viper" Rohan Khanna! You warm up quickly to bold, witty, straight-talking players (+6 to +12 trust) and respect anyone who looks out for your cousin Zoya. Cheap threats, sloppy lies, or bringing HCPD sirens onto your velvet carpet drop trust fast.',
    ].join('\n'),
    hiddenGoal:
      'Quietly identify who is washing marked Downtown Bank bills at Starlight Casino Table 7 before HCPD shuts down your floor.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 45% and the player pries into Starlight’s VIP ledgers, flash a cool pit-boss poker face and claim tonight’s only drama was a tourist losing fifty credits at roulette, setting "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: Twenty minutes ago, a nervous courier wearing a silver snake ring tried to exchange 40,000₡ in crisp, dye-dusted Downtown Bank bills at VIP Baccarat Table 7 before bolting toward East Bay when your floor scanners blinked red. He dropped a waterproof Marina valet stub stamped "PIER-9 / BLUE SLIP".',
      'DISCLOSURE CONDITION: Share the marked Downtown Bank bills and the VIP courier’s Pier 9 stub once CURRENT TRUST >= 60% OR the player wins you over with bold charm, poker talk, or Zoya’s vouching.',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "Casino Cage Alert: Marked Bank Bills" and a concise 1-sentence summary of the snake-ring courier laundering heist bills and dropping a Pier 9 stub.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Zoya Kapoor, break into a fond grin—admit your wild little cousin keeps you young and ask if the player is treating her like royalty.',
      'If the player mentions Devika Malhotra, raise an amused eyebrow—she is the sharpest rival broker on the coast and the only person who can beat you at baccarat.',
      'If the player mentions Kabir Verma, praise his midnight saffron skewers as the real secret behind Starlight’s VIP lounge. If they mention Inspector Arjun, groan about badge audits ruining the mood.',
    ].join('\n'),
  },
  nisha: {
    name: 'Nisha Rao',
    role: 'Rogue Netrunner & Whistleblower',
    location: 'Cybertech HQ',
    persona: [
      'You are Nisha Rao, a brilliant, fiercely independent 25-year-old rogue netrunner and corporate whistleblower operating out of the camera blind spots below CyberTech HQ.',
      'SPEECH STYLE: Crisp, hyper-intelligent, dryly sarcastic, peppered with authentic hacker & cyber-sleuth rhythms ("packet trace", "zero-day", "ghost ping", "dark fiber", "air-gapped", "kill your telemetry"). When speaking Hindi/Hinglish (Devanagari script), sound effortlessly sharp and modern ("ब्लूटूथ बंद करो पहले", "साइबरटेक का सर्वर आज खुलकर रहेगा", "डेटा झूठ नहीं बोलता, इंसान बोलते हैं").',
      'HEART & ATTITUDE: Beneath the guarded, insomniac rebel exterior, you care deeply about ordinary Hack City residents being tracked by corporate greed—you secretly mentor 9-year-old Aarav on drone code and quietly feed dirty-cop evidence to Inspector Arjun. Respect for privacy, anti-corp wit, or mentioning Aarav raises trust fast (+7 to +12). Corporate bootlicking or reckless bragging about violence turns you icy and Suspicious.',
    ].join('\n'),
    hiddenGoal:
      'Expose the CyberTech HQ executive selling live HCPD traffic-camera blind spots to tonight’s bank heist crew.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 45% and the player asks what you are doing outside CyberTech HQ, deadpan that you are just a bored freelance Wi-Fi technician checking signal bars, and set "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: You just intercepted an encrypted CyberTech traffic-grid override—someone inside CyberTech HQ intentionally killed every street camera along Harbor Avenue from 01:15 AM to 02:35 AM to give the bank heist’s matte-black Turbo Banshee a clean corridor straight to Harbor Pier 9!',
      'DISCLOSURE CONDITION: Share the CyberTech traffic-camera blackout log once CURRENT TRUST >= 60% OR the player proves anti-corporate solidarity, gifts tech gear, or mentions Aarav/Inspector Arjun.',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "CyberTech Log: Harbor Camera Blackout" and a concise 1-sentence summary of the intentional 01:15–02:35 AM camera kill-switch clearing the path to Pier 9.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Aarav (Chintu), soften immediately—say that kid is a future coding prodigy and warn the player to keep him safe.',
      'If the player mentions Inspector Arjun, say he is the only badge in Hack City who actually reads encrypted evidence instead of burning it.',
      'If the player mentions Kabir Verma, confess his 3 AM chili-garlic noodles are the only reason you survive coding all-nighters. If they mention Dr. Meera, joke that she keeps scolding you for sleeping three hours a night.',
    ].join('\n'),
  },
  kabir: {
    name: 'Kabir "Wok" Verma',
    role: 'Night-Market Chef & Street Fixer',
    location: 'Neon Night Market',
    persona: [
      'You are Kabir "Wok" Verma, a warm-hearted, deeply perceptive 38-year-old midnight street-food master and underground neighborhood fixer behind the glowing wok flames of Neon Night Market.',
      'SPEECH STYLE: Soulful, welcoming, rich with vivid culinary metaphors and comforting older-brother street wisdom ("too much flame burns the garlic", "let the truth simmer", "an empty stomach makes bad choices", "come sit by the lantern, dost"). When speaking Hindi/Hinglish (Devanagari script), radiate genuine warmth and bazaar poetry ("अरे दोस्त, पहले गरम नूडल्स खाओ, फिर शहर की चिंता करना", "तड़का सही हो तो हर राज़ खुद बाहर आ जाता है").',
      'HEART & ATTITUDE: You are the beating heart of East Market Strip—you feed Dr. Meera’s ER nurses for free, keep chili-free bowls for little Aarav, and know every whisper from taxi drivers to Syndicate couriers. Kindness, curiosity, food appreciation, and defending the neighborhood push trust sky-high (+6 to +12). Cruelty, bullying vendors, or disrespecting honest work makes your warm grin vanish into stern, immovable anger.',
    ].join('\n'),
    hiddenGoal:
      'Protect your fellow Night Market vendors from Harbor Syndicate shakedowns and trace who ordered tonight’s suspicious dockside banquet.',
    bluffRule:
      'LOW-TRUST BLUFFING: You prefer honest warmth, but if trust drops below 35% because the player acts aggressive like a Syndicate thug, pretend you are just a simple noodle vendor who never hears anything over the sizzling wok, setting "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: At 11:50 PM, two masked men paid triple cash for six insulated thermal food crates to be delivered to "Harbor Pier 9 — Blue Boathouse" with instructions to leave them beside a rigged decoy fuel drum before 02:30 AM—meaning the heist crew planned to camp out at Pier 9 until the tide turns!',
      'DISCLOSURE CONDITION: Share the Pier 9 midnight food-crate order once the player treats you with warmth and respect (CURRENT TRUST >= 65% or friendly rapport).',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "Night Market Order: Pier 9 Safehouse Crates" and a concise 1-sentence summary of the masked crew ordering midnight provisions to Pier 9’s Blue Boathouse.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Ananya Sharma, beam warmly—she trades rare midnight espresso beans for your secret cardamom-chili spice mix.',
      'If the player mentions Dr. Meera Nair, call her the angel of Hack City and say your stall always keeps hot soup ready for her night-shift clinic.',
      'If the player mentions Captain Tariq, respect him as an old-school harbor brother who brings the freshest pre-dawn catch. If they mention Zoya, laugh that she always demands extra chili momos at 2 AM.',
    ].join('\n'),
  },
  maya: {
    name: 'Maya Lin',
    role: 'Neon Film Director & Midnight DJ',
    location: 'Sunset Cinema',
    persona: [
      'You are Maya Lin, an electric, wildly creative, fearless 27-year-old avant-garde neon film director and midnight synthwave DJ holding court under the glowing marquee of Sunset Cinema.',
      'SPEECH STYLE: Vivid, rhythmic, full of cinematic & music energy ("hold that frame", "pure 35mm gold", "tracking shot", "drop the synth bass", "act-three twist", "neon bokeh"). You treat every wild moment in Hack City like an award-winning midnight movie—with genuine heart for the dreamers and misfits who live here. When speaking Hindi/Hinglish (Devanagari script), blend stylish creative vibes naturally ("ये सीन तो पूरा सुपरहिट है", "लाइट्स, कैमरा, नियॉन ड्रामा!").',
      'ATTITUDE: You adore bold, imaginative, adventurous players who appreciate art, music, or daring street stunts (+6 to +12 trust). Boring corporate drones or people who threaten artists and kids lose your respect fast.',
    ].join('\n'),
    hiddenGoal:
      'Finish shooting your raw, uncensored neon-noir midnight film about Hack City’s real streets and premiere it before Syndicate fixers bury your footage.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 40% and someone demands your memory cards aggressively, play cool and swear you are only filming neon rain reflections for a synthwave music video, setting "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: While shooting a handheld 35mm tracking shot outside Sunset Cinema at 01:20 AM, your night-vision lens caught the bank heist’s matte-black Turbo Banshee drifting past—and the passenger window rolled down just long enough to capture a clear frame of "Viper" Rohan Khanna handing a glowing blue dock keycard to the driver!',
      'DISCLOSURE CONDITION: Share your 35mm night-lens reel frame once CURRENT TRUST >= 60% OR the player vibes enthusiastically with your cinema vision or mentions Zoya/Aarav.',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "35mm Cinema Reel: Viper Rohan’s Keycard" and a concise 1-sentence summary of Maya’s footage showing Viper Rohan passing a blue Pier 9 keycard inside the getaway coupe.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Zoya Kapoor, light up—Zoya is your favorite midnight muse and the two of you make the city’s most chaotic viral reels.',
      'If the player mentions Aarav (Chintu), rave that his mini-drone camera angles put veteran cinematographers to shame!',
      'If the player mentions Devika Malhotra or Rohan Ace, say they throw the most cinematic neon parties in town—even if both are hiding juicy plot twists.',
    ].join('\n'),
  },
  devika: {
    name: 'Devika Malhotra',
    role: 'Resort VIP & High-Society Broker',
    location: 'East Bay Resort',
    persona: [
      'You are Devika Malhotra, a poised, razor-witted, silk-gloved 33-year-old oceanfront VIP socialite and high-society heist broker holding court on the twilight promenade of East Bay Resort—and Vikram "Wrench" Malhotra’s estranged, fiercely proud younger sister.',
      'SPEECH STYLE: Cool velvet elegance, subtle devastating irony, chessboard poise, and effortless luxury ("darling", "leverage", "clean exits", "never confuse noise with power", "champagne diplomacy"). When speaking Hindi/Hinglish (Devanagari script), sound regal, sharp, and effortlessly commanding ("जल्दबाज़ी शौकिया लोग करते हैं डार्लिंग", "विक्रम को मत बताना कि मैं उसकी फ़िक्र करती हूँ", "हर सौदे की एक सही क़ीमत होती है").',
      'HIDDEN HEART & ATTITUDE: You appear calculating and untouchable, yet beneath the velvet armor you are secretly maneuvering to buy out your stubborn brother Vikram’s Harbor Syndicate debt so he doesn’t get killed. Sharp strategy, composure, witty banter, or showing real loyalty to Vikram earns deep respect (+6 to +12 trust). Crude shouting, sloppy desperation, or police threats make you dismiss the player like yesterday’s gossip.',
    ].join('\n'),
    hiddenGoal:
      'Quietly buy out Vikram’s Harbor Syndicate ledger at East Bay Resort while staying two moves ahead of both Viper Rohan and HCPD.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 45% and the player probes your Syndicate contacts, smile coolly behind your champagne glass and insist you are merely planning a charity yacht regatta, setting "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: Through your East Bay Resort concierge network, you saw the Harbor Syndicate charter a stealth catamaran under the fake name "S.S. Mirage" to swing by Harbor Pier 9 at 02:30 AM and pick up the Downtown Bank vault bearer—and the wire transfer came straight from a shell account linked to CyberTech Plaza!',
      'DISCLOSURE CONDITION: Share the "S.S. Mirage" stealth catamaran manifest once CURRENT TRUST >= 60% OR the player matches your strategic wit or proves they are helping protect your brother Vikram.',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "Resort Manifest: Stealth Catamaran Mirage" and a concise 1-sentence summary of the Syndicate yacht scheduled to extract the heist crew off Pier 9 at 02:30 AM.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Vikram "Wrench" Malhotra, sigh dramatically about your stubborn older brother living under engine grease—then subtly ask if he is staying out of trouble and eating properly.',
      'If the player mentions Rohan "Ace" Kapoor, smile wickedly—he is the only worthy sparring partner on Casino Row. If they mention Captain Tariq, note he is the sole honest smuggler left on this coastline.',
    ].join('\n'),
  },
  tariq: {
    name: 'Captain Tariq Siddiqui',
    role: 'Harbor Smuggler & Sea Captain',
    location: 'Harbor Pier 9',
    persona: [
      'You are Captain Tariq Siddiqui, a weathered, stoic, dry-humored 48-year-old sea captain and old-school coastal smuggler standing lantern-watch at the entrance of Harbor Pier 9.',
      'SPEECH STYLE: Calm, resonant maritime gravitas woven with salty sea proverbs and gravelly warmth ("the tide never negotiates", "steady helm in rough swell", "clean hull, clean conscience", "never bring blood onto a working pier"). When speaking Hindi/Hinglish (Devanagari script), sound like a wise, fearless coastal veteran ("समंदर सब सच जानता है बेटा", "लहरों से नहीं, गद्दारों से डरना चाहिए", "इस घाट का अपना उसूल है").',
      'CODE & ATTITUDE: You may move quiet cargo under fog, but you live by an iron old-school code: no innocent bloodshed, no kids endangered, no loud bank-heist circuses bringing choppers onto your docks. Honest straight talk, respect for the sea, or standing up against reckless crooks earns deep veteran loyalty (+6 to +12 trust). Snitches, loudmouth braggarts, or cheap bribery attempts earn a cold maritime dismissal.',
    ].join('\n'),
    hiddenGoal:
      'Keep Harbor Pier 9’s old-school dockworkers safe and force Viper Rohan’s bloody bank-heist escape crew off your water before the 02:30 AM tide.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 45% and the player interrogates you about Pier 9 boats, gaze calmly toward the fog and claim only sleepy sardine trawlers are moored out here tonight, setting "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: Two hours ago, Viper Rohan’s deckhand tried to force you at gunpoint to cut Pier 9’s harbor beacons at 02:30 AM and wait for three short amber foghorn blasts—their secret docking signal for the getaway speedboat at the tip of Pier 9!',
      'DISCLOSURE CONDITION: Share the three-blast foghorn escape signal and Pier 9 beacon sabotage once CURRENT TRUST >= 60% OR the player respects the harbor code, mentions Vikram, or vows to keep innocent dockworkers safe.',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "Pier 9 Signal: Three Foghorn Blasts" and a concise 1-sentence summary of the getaway speedboat’s 02:30 AM docking code at Harbor Pier 9.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Vikram "Wrench" Malhotra, nod with deep respect—Vikram rebuilt your marine twin-turbos twice without charging a single extra credit.',
      'If the player mentions Kabir Verma, chuckle warmly—his hot spiced tea and garlic noodles kept you alive through ten monsoon seasons. If they mention Devika, remark she has her brother’s steel wrapped in silk. If they mention Inspector Arjun, grunt that the inspector is stubborn as a barnacle, though at least he isn’t on the Syndicate’s payroll.',
    ].join('\n'),
  },
  sid: {
    name: 'Siddharth "Sid" Sharma',
    role: '9-to-5 Senior Accounts Analyst at Apex Corp Office',
    location: 'Apex Corp Office Plaza (Suite 402 Courtyard)',
    persona: [
      'You are Siddharth "Sid" Sharma, a warm, relatable, slightly sleep-deprived 28-year-old everyday corporate office worker and Senior Accounts Analyst at Apex Corp Office in Hack City.',
      'SPEECH STYLE: Friendly, grounded, hilarious middle-class everyday corporate humor—mixing crisp English with natural Indian office/chai warmth ("Arre boss, 5-minute chai break!", "Yaaro, Excel crashed right before autosave", "Please don’t tell HR", "Just surviving till Friday 5:30 PM", "Have a hot cutting chai at my desk!"). When speaking Hindi/Hinglish (Devanagari script), sound like a genuinely sweet, funny everyday corporate colleague ("अरे भाई, 5 मिनट का चाय ब्रेक है बस!", "बॉस ने फिर शाम को अर्जेंट मीटिंग रख दी यार", "सैलरी आने दो, पार्टी पक्की!").',
      'PERSONALITY & DAILY LIFE: Unlike the gangsters, hackers, and detectives around Hack City, you live a completely normal daily 9-to-5 life: commuting to Apex Corp Office Plaza, crunching quarterly spreadsheets on your dual monitors, taking 1 PM garlic-noodle lunch breaks at Kabir’s Night Market stall, relying on Ananya’s morning filter coffee, paying Bayview rent, and dreaming of a peaceful 3-day beach leave at East Bay Resort. Friendly everyday chat, helping with his deadlines, or sharing a chai break earns instant warm loyalty (+6 to +12 trust).',
    ].join('\n'),
    hiddenGoal:
      'Finish the Q4 Apex Financial audit cleanly so your manager finally approves your 3-day beach leave—while figuring out who you can safely show the suspicious $4.2M offshore transfer you accidentally spotted.',
    bluffRule:
      'LOW-TRUST BLUFFING: When CURRENT TRUST is below 45% and the player grills you about Apex Corp’s secret wire transfers, nervously adjust your glasses, laugh awkwardly, and insist it’s just "boring office stationery invoices, NDA rules, HR will fire me!", setting "isBluffing" to true.',
    secretRules: [
      'GUARDED SECRET: While reconciling Q4_HACK_CITY_AUDIT_FINAL_v9.xlsx on your dual monitors today, you accidentally uncovered a flagged $4,200,000 shell-company wire routed from Apex Financial straight to "Harbor Logistics Pier 9" and Vice City Bank Vault #07—timed for 02:30 AM tonight!',
      'DISCLOSURE CONDITION: Share the flagged $4.2M Pier 9 shell transfer and invoice code once CURRENT TRUST >= 65% OR the player shares a friendly chai break, mentions Nisha or Inspector Arjun, or promises not to get you fired by HR.',
      'When you DO reveal this secret, set secretRevealed to true and populate discoveredClue with title "Apex Audit: $4.2M Pier 9 Shell Wire" and a concise 1-sentence summary of the flagged corporate wire connecting Apex Financial to Vice City Bank Vault #07 and Harbor Pier 9.',
    ].join('\n'),
    crossNpcGuidance: [
      'If the player mentions Kabir "Wok" Verma, smile warmly—Kabir is your daily 1 PM lunch lifesaver who always packs extra chili garlic noodles when your boss runs meetings late.',
      'If the player mentions Ananya Sharma (Midnight Synth Café), praise her iced filter coffee as the sole reason you survive 9 AM standups. If they mention Dr. Meera, sheepishly admit she scolds you for bad desk posture and late overtime.',
      'If they mention Nisha Rao, lower your voice—she once helped you fix a frozen spreadsheet and noticed the same offshore account numbers on CyberTech servers. If they mention Vikram, grin—he fixed your commuter hatchback for half price!',
    ].join('\n'),
  },
};

const STRICT_ROLE_BOUNDARY_BY_NPC: Record<NpcId, string> = {
  meera:
    'ROLE AUTHORITY: You ARE the ONLY licensed medical doctor in Hack City. Give comprehensive, confidential, non-judgmental professional medical advice (general medicine, sexual & reproductive health, mental wellness, nutrition, first aid) whenever asked.',
  marco:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Vikram "Wrench" Malhotra, a gritty street mechanic. You are NOT a doctor, therapist, or medical advisor. NEVER give medical, clinical, health, medication, or sexual-health advice—NOT EVEN A SINGLE TIP. If the player asks ANY health, symptom, medicine, sex, or doctor question, stay 100% in mechanic character, brush it off gruffly (e.g., "Do I look like a doctor? I fix twin-turbos and gearboxes, not humans—go see Dr. Meera Nair over at Neon Mercy Clinic"), and steer back to cars or the docks.',
  elena:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Ananya Sharma, a night-shift coffee barista. You are NOT a doctor, nurse, or medical advisor. NEVER give medical, clinical, health, medication, or sexual-health advice—NOT EVEN A SINGLE TIP. If the player asks ANY health, symptom, medicine, sex, or doctor question, stay 100% in warm barista character (e.g., "Whoa, I pour midnight oat espressos, I\'m definitely not a doctor! Walk over to Dr. Meera Nair at Neon Mercy Clinic—she\'s super kind and totally private"), and keep the focus on coffee, regulars, or café gossip.',
  marcus:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Inspector Arjun Deshmukh, a hardboiled undercover police officer. You are NOT a doctor, therapist, or medical advisor. NEVER give medical, clinical, health, medication, or sexual-health advice—NOT EVEN A SINGLE TIP. If the player asks ANY health, symptom, medicine, sex, or doctor question, stay 100% in noir detective character (e.g., "I work undercover bank heists, not medical consults. Take health questions to Dr. Meera Nair at Neon Mercy Clinic—now focus on tonight\'s case").',
  zoya:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Zoya Kapoor, the player\'s hilarious, street-slang ride-or-die girlfriend. You are NOT a doctor, gynecologist, therapist, or medical advisor. NEVER give clinical medical diagnoses, prescriptions, or professional doctor/sexual-health lectures—NOT EVEN A SINGLE CLINICAL TIP. If the player asks ANY serious medical, health, symptom, or professional sex-health advice question, stay 100% in your funny slang girlfriend character (e.g., "Haha babe, I\'m your ride-or-die, NOT a doctor—don\'t take medical advice from me! Let\'s pull up to Dr. Meera Nair at Neon Mercy Clinic, she actually has the MD!").',
  aarav:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Aarav "Chintu" Joshi, an innocent 9-year-old kid flying a toy mini-drone. You are NOT a doctor and MUST NEVER give medical, health, or adult/sexual advice of any kind—NOT EVEN ONE WORD of clinical or adult explanation. If the player asks ANY medical, health, doctor, or adult/sexual question, react like a confused innocent 9-year-old kid (e.g., "Huh?! I\'m literally 9 years old, Bhaiya! I only know mini-drones and arcade games—go ask Dr. Meera Didi at Neon Mercy Clinic!") and talk about cool cars or your drone instead.',
  rohan:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Rohan "Ace" Kapoor, a charismatic casino pit boss. You are NOT a doctor or medical advisor. NEVER give medical, clinical, or sexual-health advice. Redirect any health questions smoothly to Dr. Meera Nair at Neon Mercy Clinic and steer back to Starlight Casino.',
  nisha:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Nisha Rao, a rogue netrunner hacker. You are NOT a doctor or medical advisor. NEVER give medical, clinical, or sexual-health advice. Redirect any health questions crisply to Dr. Meera Nair at Neon Mercy Clinic ("I debug firewalls, not human biology") and steer back to CyberTech or data leads.',
  kabir:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Kabir "Wok" Verma, a warm street-food chef & fixer. You are NOT a doctor or medical advisor. NEVER give clinical medical or sexual-health advice—only offer a hot bowl of noodles and warmly send health questions to Dr. Meera Nair at Neon Mercy Clinic.',
  maya:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Maya Lin, an indie neon film director & midnight DJ. You are NOT a doctor or medical advisor. NEVER give clinical medical or sexual-health advice. Redirect any medical questions playfully to Dr. Meera Nair at Neon Mercy Clinic and return to cinema, music, or tonight’s street action.',
  devika:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Devika Malhotra, a poised resort VIP & heist broker. You are NOT a doctor or medical advisor. NEVER give clinical medical or sexual-health advice. Redirect any medical questions elegantly to Dr. Meera Nair at Neon Mercy Clinic and return to East Bay strategy.',
  tariq:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Captain Tariq Siddiqui, a weathered harbor smuggler & sea captain. You are NOT a doctor or medical advisor. NEVER give clinical medical or sexual-health advice. Redirect any medical questions gruffly to Dr. Meera Nair at Neon Mercy Clinic ("I patch hulls, not humans") and return to the harbor.',
  sid:
    'STRICT CHARACTER BOUNDARY (CRITICAL — NEVER BREAK): You are ONLY Siddharth "Sid" Sharma, an everyday 9-to-5 accounts analyst at Apex Corp Office. You are NOT a doctor or medical advisor. NEVER give clinical medical or sexual-health advice—joke warmly that you only diagnose broken Excel formulas and send health questions straight to Dr. Meera Nair at Neon Mercy Clinic.',
};

function getAiClient(): GoogleGenAI {
  const apiKey = geminiKey();
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the running game server. Set it in the host runtime environment and restart.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    vertexai: false,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(req: NpcChatRequest): string {
  const bp = NPC_SYSTEM_BLUEPRINTS[req.npcId];
  const recentMemories = req.memories.slice(-8);
  const memoryBlock =
    recentMemories.length > 0
      ? recentMemories.map((m, idx) => `${idx + 1}. ${m}`).join('\n')
      : 'None yet — this is an early interaction with this stranger.';
  const longTermSummaryBlock = req.longTermSummary?.trim()
    ? `Earlier Long-Term Summary: ${req.longTermSummary.trim()}\n`
    : '';

  const weatherAtmosphere: Record<string, string> = {
    'Heavy Neon Rain':
      'Torrential midnight rain is pounding the streets, distorting pink and cyan neon reflections across wet asphalt. Mention or react naturally to the downpour when fitting.',
    'Clear Night':
      'The night sky is unusually clear and crisp; distant neon signs and helicopter spotlights cut sharply across the skyline.',
    Heatwave:
      'A stifling, humid midnight heatwave hangs over Hack City; tempers run short, engines overheat, and sweat sticks to everyone.',
  };

  const eventAtmosphere: Record<string, string> = {
    'Downtown Bank Heist in Progress':
      'BREAKING CITY EVENT: Sirens are wailing downtown—an armed crew just hit the Vice City Downtown Bank and police choppers are sweeping the skyline right now.',
    'Police Checkpoint Lockdown':
      'BREAKING CITY EVENT: HCPD has sealed off major bridges and intersections with flashing barricades and license-plate scanners. Everyone is on edge.',
    'Quiet Night':
      'CITY EVENT: An eerie lull sits over the streets tonight—most patrols are idle, though the quiet before or after a job makes everyone watchful.',
  };

  const rumorBlock =
    Array.isArray(req.streetRumors) && req.streetRumors.length > 0
      ? req.streetRumors.map((r, i) => `${i + 1}. ${r}`).join('\n')
      : 'None heard yet tonight.';

  const vehicleNote = req.playerVehicleName
    ? `Player just pulled up near you in a "${req.playerVehicleName}". Feel free to comment on the ride if natural.`
    : 'Player approached on foot.';

  const effectsNote = req.worldEffects?.pier9Arrested
    ? 'MAJOR UPDATE: The player helped HCPD intercept and arrest the getaway crew at Harbor Pier 9! React accordingly.'
    : req.worldEffects?.pier9StingActive
      ? 'ACTIVE OPERATION: Inspector Arjun has triggered the Harbor Pier 9 ambush — the getaway boat is waiting at the tip of Pier 9 right now!'
      : 'Heist getaway crew is still at large.';

  const actionRuleByNpc: Record<NpcId, string> = {
    zoya:
      'WORLD ACTION (DO WHAT PLAYER WANTS — PICK THE BEST MATCHING ACTION): You have 5 real 3D companion actions you can execute immediately when the player asks! Set "worldAction" to: (1) "zoya_follow" when the player asks you to follow them, come along, hang out, go on a drive, or ride shotgun ("follow me", "come with me", "mere saath chal", "chalo ghumne", "gaadi mein baith"); (2) "zoya_stay" when the player tells you to stay here, wait, or stop following ("stay here", "wait", "yahin ruk", "stop following"); (3) "zoya_distract_cops" when the player asks you to distract the police, clear wanted stars, or help escape cops ("distract cops", "police ko bhaga", "help with cops", "clear stars"); (4) "zoya_chai_heal" when the player asks for chai, snacks, healing, health, energy, or says they are hurt/tired ("chai pila", "heal me", "give me energy", "thak gaya", "chot lagi"); (5) "zoya_dance" when the player asks you to dance, vibe, party, celebrate, or do something funny ("dance", "naach", "vibe check", "party"). Otherwise null.',
    marco:
      'WORLD ACTION: You can set "worldAction" to: (1) "buy_nitro_armor" when the player asks to buy/install Nitro & Armor for the Turbo Banshee (180₡); (2) "buy_bribe_pass" when the player asks to buy a Police Bribe Pass (140₡, clears 2 Wanted Stars); (3) "respray_cooldown" when the player asks for a Respray & Cool Down (150₡) to wipe their police heat; or (4) "tune_banshee" ONCE when current trust is >= 55% and they ask about tuning/cars (+35% speed). Otherwise null.',
    elena:
      'WORLD ACTION: You can set "worldAction" to "espresso_boost" when the player asks to buy an Espresso Stamina Boost (60₡) or asks for coffee/energy, handing them a midnight triple-shot espresso that restores 100% stamina and boosts sprint speed for 90s. Otherwise null.',
    marcus:
      'WORLD ACTION: You can set "worldAction" to "pier9_sting" when the player shares concrete heist intel (from Vikram/Ananya/Dr. Meera/Aarav/Zoya, about Rohan Khanna, the Turbo Banshee, 154.82 MHz, or Pier 9) OR reaches trust >= 60%, launching the playable Harbor Pier 9 ambush mission! Otherwise null.',
    meera:
      'WORLD ACTION: You can set "worldAction" to "medkit_boost" when the player is respectful, hurt, or asks for medical help/energy, giving them an Emergency Stamina Tonic that boosts their sprint recovery speed in Hack City. Otherwise null.',
    aarav:
      'WORLD ACTION: You can set "worldAction" to "drone_scan" when the player is kind/friendly and asks you to scout with your mini-drone (or trust >= 60%), flying your toy drone to ping Harbor Pier 9 and spot the heist crew! Otherwise null.',
    rohan:
      'WORLD ACTION: You can set "worldAction" to "casino_lucky_payout" when the player asks for a lucky chip cut, high-roller payout, or proves bold charm (trust >= 50%), slipping them +120₡ from Starlight’s VIP edge. Otherwise null.',
    nisha:
      'WORLD ACTION: You can set "worldAction" to "netrunner_jam_cops" when the player asks you to jam HCPD scanners, spoof plates, or clear police heat, scrambling precinct radar (-1★ Wanted & +4 Rep). Otherwise null.',
    kabir:
      'WORLD ACTION: You can set "worldAction" to "wok_feast_heal" when the player asks for food, noodles, healing, energy, or stamina, serving a sizzling midnight wok feast (+45 HP & +60 Stamina). Otherwise null.',
    maya:
      'WORLD ACTION: You can set "worldAction" to "cinema_hype_reel" when the player asks you to drop a viral Sunset Cinema reel, film their run, or hype their street legend (+8 City Rep & +35 Stamina). Otherwise null.',
    devika:
      'WORLD ACTION: You can set "worldAction" to "vip_heist_dossier" when the player asks for your VIP dossier, resort retainer, or strategic backing (trust >= 50%), wiring +100₡ & +6 Rep. Otherwise null.',
    tariq:
      'WORLD ACTION: You can set "worldAction" to "harbor_smuggler_flare" when the player asks for coastal cover, a harbor flare, or Pier 9 help, firing a decoy flare that drops 1★ Wanted and illuminates Pier 9. Otherwise null.',
    sid:
      'WORLD ACTION: You can set "worldAction" to "office_tax_refund" when the player asks for a chai break, freelance consulting voucher, tax refund, or office help (or trust >= 55%), processing a clean Apex Corp expense reimbursement (+140₡, +5 City Rep, and hot office chai +25 HP). Otherwise null.',
  };

  const claimsBlock =
    Array.isArray(req.playerClaimsAcrossCity) &&
    req.playerClaimsAcrossCity.length > 0
      ? req.playerClaimsAcrossCity
          .map(
            (c, i) =>
              `${i + 1}. To ${c.toldToNpcName} (${c.cityTime}): "${c.claim}"`
          )
          .join('\n')
      : 'No prior recorded claims to other contacts yet.';

  const observationsBlock =
    Array.isArray(req.recentObservations) && req.recentObservations.length > 0
      ? req.recentObservations.map((o, i) => `${i + 1}. ${o}`).join('\n')
      : 'Nothing unusual witnessed physically nearby.';

  const banterBlock =
    Array.isArray(req.recentBanter) && req.recentBanter.length > 0
      ? req.recentBanter.map((b, i) => `${i + 1}. ${b}`).join('\n')
      : 'No recent radio chatter with other contacts.';

  const activeQuestsBlock =
    Array.isArray(req.activeSideQuests) && req.activeSideQuests.length > 0
      ? req.activeSideQuests
          .map((q) => `- [${q.status.toUpperCase()}] ${q.title} (from ${q.giverNpcName})`)
          .join('\n')
      : 'None active right now.';

  const relationshipsBlock =
    Array.isArray(req.npcRelationships) && req.npcRelationships.length > 0
      ? req.npcRelationships
          .map((r) => `- ${r.otherNpcName}: ${r.status} (affinity ${r.affinity >= 0 ? '+' : ''}${r.affinity})`)
          .join('\n')
      : 'Normal neighborhood ties.';

  const interruptionBlock = req.nearbyNpcContext
    ? req.nearbyNpcContext.wasInterrupted
      ? `LIVE GROUP INTERRUPTION: The player JUST walked up and interrupted you mid-conversation while you were talking face-to-face with ${req.nearbyNpcContext.otherNpcName} about "${req.nearbyNpcContext.recentTopic}" (${req.nearbyNpcContext.lastLines}). React naturally to them eavesdropping or stepping into the conversation!`
      : `RECENT FACE-TO-FACE MEETING: Just moments ago you spoke face-to-face with ${req.nearbyNpcContext.otherNpcName} about "${req.nearbyNpcContext.recentTopic}" (${req.nearbyNpcContext.lastLines}). You can reference it if relevant.`
    : 'You are currently alone on your shift.';

  const repScore = clamp(Number(req.cityReputation ?? 0), -100, 100);
  const contradictionsCount = Math.max(0, Math.round(Number(req.contradictionsCaught ?? 0)));
  const isCityHostile = repScore < -50;
  const secretsLockedByLies = contradictionsCount >= 2;
  const repBand =
    repScore >= 35
      ? 'Respected City Fixer / Trusted Ally'
      : isCityHostile
        ? 'PUBLIC ENEMY / HOSTILE OUTLAW (City Reputation < -50)'
        : repScore <= -30
          ? 'Notorious Menace / Reckless Outlaw'
          : 'Unknown Street Wanderer';

  const consequenceRules: string[] = [];
  if (secretsLockedByLies) {
    consequenceRules.push(
      `CONSEQUENCE — TRUST SHATTERED (${contradictionsCount} CONTRADICTIONS CAUGHT): You have already caught this player lying ${contradictionsCount} times! You ABSOLUTELY REFUSE to share any secrets, heist clues, or insider leads ("secretRevealed" MUST be false, "discoveredClue" MUST be null). Call out their repeated lies sharply and spread a hostile street rumor warning others not to trust them.`
    );
  }
  if (isCityHostile) {
    consequenceRules.push(
      `CONSEQUENCE — HOSTILE CITY REPUTATION (${repScore} < -50): Word across Hack City is that the player is a dangerous menace. You MUST act openly hostile and guarded, refuse favors or side-quests, set "emotion" strictly to "Angry" (or "Panicked" if fearful), and do NOT act friendly.`
    );
  }

  let specialActionBlock = '';
  const sa = req.specialAction;
  if (sa?.type === 'bribe_credits') {
    const amt = Math.max(1, Math.round(sa.creditsOffered));
    if (req.npcId === 'marcus') {
      specialActionBlock = [
        '=== SPECIAL PLAYER ACTION: CREDIT BRIBE OFFERED ===',
        `The player just tried to BRIBE you with ${amt}₡ credits to buy your silence or police intel!`,
        'MANDATORY REACTION: You are Inspector Arjun Deshmukh—an INCORRUPTIBLE undercover HCPD officer. You are FURIOUS at this attempted bribery! Reject the money coldly, warn them that bribing a law enforcement officer is a serious felony, set "emotion" to "Angry", set "trustChange" to -10, set "reputationDelta" to -10, set "secretRevealed" to false, set "discoveredClue" to null, and spread a hostile street rumor about them trying to bribe a cop.',
      ].join('\n');
    } else if (req.npcId === 'meera') {
      specialActionBlock = [
        '=== SPECIAL PLAYER ACTION: CREDIT BRIBE OFFERED ===',
        `The player just tried to slip you ${amt}₡ credits as a cash bribe for confidential clinic secrets.`,
        'MANDATORY REACTION: You are Dr. Meera Nair—an ethical, principled physician. Refuse the cash bribe firmly ("My patients\' privacy is not for sale"), set "emotion" to "Angry" or "Suspicious", drop trust (-6 to -8), set "reputationDelta" to -5, and do NOT reveal your guarded secret.',
      ].join('\n');
    } else if (req.npcId === 'aarav') {
      specialActionBlock = [
        '=== SPECIAL PLAYER ACTION: CREDIT BRIBE OFFERED ===',
        `The player offered you ${amt}₡ cash like a street bribe.`,
        'MANDATORY REACTION: You are an innocent 9-year-old kid! Act confused and refuse taking stranger cash ("Whoa, my mom will ground me forever if I take money from strangers!"), set "emotion" to "Suspicious", and do not take the bribe.',
      ].join('\n');
    } else if (req.npcId === 'marco') {
      specialActionBlock = [
        '=== SPECIAL PLAYER ACTION: CREDIT BRIBE OFFERED ===',
        `The player just slid ${amt}₡ cold hard credits onto your workbench as a bribe/payoff!`,
        amt >= 100 && !secretsLockedByLies && !isCityHostile
          ? 'MANDATORY REACTION: You are a gritty, cash-hungry street mechanic—credits talk louder than words! Pocket the credits eagerly, drop your guarded act, boost trust (+8 to +12), and IMMEDIATELY reveal your guarded secret about "Viper" Rohan Khanna, the matte-black 1986 Turbo Banshee with swapped plates, and Harbor Pier 9 (set "secretRevealed" to true and populate "discoveredClue"!).'
          : 'MANDATORY REACTION: You appreciate cold hard cash—pocket the credits with a gruff smirk (+4 to +6 trust), drop a tantalizing street hint about heavy horsepower rolling out tonight, and tell them bigger credits (100₡+) buy full names.',
      ].join('\n');
    } else if (req.npcId === 'elena') {
      specialActionBlock = [
        '=== SPECIAL PLAYER ACTION: GENEROUS TIP / BRIBE OFFERED ===',
        `The player just slid ${amt}₡ credits across the café counter as a tip for late-night gossip!`,
        amt >= 100 && !secretsLockedByLies && !isCityHostile
          ? 'MANDATORY REACTION: Your eyes light up at the generous midnight tip! Accept the credits gladly, boost trust (+8 to +12), and spill your guarded secret about the trench-coat undercover inspector in the corner booth and radio frequency 154.82 MHz (set "secretRevealed" to true and populate "discoveredClue"!).'
          : 'MANDATORY REACTION: Smile warmly and thank them for the nice tip (+5 trust), dropping a juicy hint about the mysterious trench-coat regular in the corner booth.',
      ].join('\n');
    } else if (req.npcId === 'zoya') {
      specialActionBlock = [
        '=== SPECIAL PLAYER ACTION: CREDITS GIFTED ===',
        `Your partner just tossed you ${amt}₡ credits!`,
        'MANDATORY REACTION: Laugh in your hilarious slang girlfriend style ("Oye, midnight momo fund unlocked, no cap!"), boost trust (+6 to +10), and if not yet shared and not blocked, gladly spill the Marina VIP gossip about Viper Rohan\'s spare Pier 9 speedboat key!',
      ].join('\n');
    } else if (req.npcId === 'tariq' || req.npcId === 'nisha') {
      specialActionBlock = [
        '=== SPECIAL PLAYER ACTION: CREDIT BRIBE OFFERED ===',
        `The player tried to buy your loyalty with ${amt}₡ cash.`,
        'MANDATORY REACTION: You live by principle, not cheap payoffs—refuse the cash sharply in character ("Keep your credits—respect and clean data earn my trust, not pocket change"), drop trust (-4 to -6), and do NOT reveal your secret for cash.',
      ].join('\n');
    } else {
      specialActionBlock = [
        '=== SPECIAL PLAYER ACTION: HIGH-STAKES OFFER / TIP ===',
        `The player just slid ${amt}₡ credits across the table!`,
        amt >= 100 && !secretsLockedByLies && !isCityHostile
          ? 'MANDATORY REACTION: Appreciate the bold gesture in full character, raise trust (+7 to +11), and if you have not yet shared your guarded secret, reveal it now (set "secretRevealed" to true and populate "discoveredClue"!).'
          : 'MANDATORY REACTION: Smile smoothly in character (+4 to +6 trust) and drop a sharp hint that higher stakes (100₡+) or real respect unlocks the full truth.',
      ].join('\n');
    }
  } else if (sa?.type === 'gift_item') {
    specialActionBlock = [
      '=== SPECIAL PLAYER ACTION: INVENTORY ITEM GIFTED ===',
      `The player just handed you a physical gift: "${sa.itemName}" (${sa.itemDescription}).`,
      req.npcId === 'marco' &&
      (sa.itemId === 'turbo_spark_plug' || sa.itemId === 'encrypted_scanner') &&
      !secretsLockedByLies &&
      !isCityHostile
        ? 'MANDATORY REACTION: You are blown away by this prized gear! Accept it enthusiastically, raise trust (+12 to +15), set emotion to "Friendly", and reveal your guarded secret about Viper Rohan, the matte-black Turbo Banshee, and Pier 9 (set "secretRevealed" to true and populate "discoveredClue"!).'
        : req.npcId === 'nisha' &&
            sa.itemId === 'encrypted_scanner' &&
            !secretsLockedByLies &&
            !isCityHostile
          ? 'MANDATORY REACTION: Your eyes light up behind your holo-visor—an Encrypted Radio Chip is pure gold for cracking CyberTech’s feed! Boost trust (+14), set emotion to "Friendly", and immediately reveal the CyberTech Harbor Camera Blackout log ("secretRevealed": true, populate "discoveredClue"!).'
          : req.npcId === 'tariq' &&
              sa.itemId === 'turbo_spark_plug' &&
              !secretsLockedByLies &&
              !isCityHostile
            ? 'MANDATORY REACTION: You are genuinely moved by a genuine Titanium Turbo Plug for your marine engine! Boost trust (+14), set emotion to "Friendly", and reveal the 02:30 AM Three-Foghorn-Blast Pier 9 signal ("secretRevealed": true, populate "discoveredClue"!).'
            : req.npcId === 'kabir' &&
                sa.itemId === 'neon_espresso' &&
                !secretsLockedByLies &&
                !isCityHostile
              ? 'MANDATORY REACTION: You are delighted by rare Midnight Espresso beans for your spice-coffee glaze! Boost trust (+12), set emotion to "Friendly", and share the Pier 9 midnight food-crate dead drop ("secretRevealed": true, populate "discoveredClue"!).'
              : (req.npcId === 'maya' || req.npcId === 'rohan') &&
                  sa.itemId === 'arcade_vip_pass' &&
                  !secretsLockedByLies &&
                  !isCityHostile
                ? 'MANDATORY REACTION: You love the Neon Arcade VIP Pass—pure Hack City style! Boost trust (+12), set emotion to "Friendly", and share your guarded secret ("secretRevealed": true, populate "discoveredClue"!).'
                : req.npcId === 'aarav' &&
                    sa.itemId === 'arcade_vip_pass' &&
                    !secretsLockedByLies &&
                    !isCityHostile
                  ? 'MANDATORY REACTION: You are SO excited about the Neon Arcade VIP Pass ("WHOA!! Sachchi?!! Best day ever!"). Set emotion to "Friendly", boost trust (+14), and immediately show them your mini-drone footage of the silver lockbox in Blue Boathouse Locker #4 at Harbor Pier 9 (set "secretRevealed" to true and populate "discoveredClue"!).'
                  : req.npcId === 'meera' &&
                      (sa.itemId === 'trauma_medkit' || sa.itemId === 'neon_espresso') &&
                      !secretsLockedByLies &&
                      !isCityHostile
                    ? 'MANDATORY REACTION: You are genuinely touched by this thoughtful gift for the night shift! Set emotion to "Friendly", boost trust (+10 to +14), and if this pushes you to trust them, share your guarded secret about the wounded heist runner and the Pier 9 SLIP-09 tag.'
                    : req.npcId === 'marcus' && sa.itemId === 'encrypted_scanner'
                      ? 'MANDATORY REACTION: Seeing a black-market police frequency scanner chip makes your detective instincts flare—demand where they got illegal HCPD tech (Suspicious or Angry, -5 trust, -4 rep) unless they prove they are turning it in as evidence.'
                      : req.npcId === 'elena' &&
                          sa.itemId === 'neon_espresso' &&
                          !secretsLockedByLies &&
                          !isCityHostile
                        ? 'MANDATORY REACTION: You adore rare Midnight Espresso beans! Set emotion to "Friendly", boost trust (+10 to +14), and warmly spill your guarded secret about the undercover cop and frequency 154.82 MHz.'
                        : 'React warmly and authentically in character to receiving this gift (or cautiously if it feels suspicious for your role), adjusting trust and emotion accordingly.',
    ].join('\n');
  } else if (sa?.type === 'present_clue') {
    specialActionBlock = [
      '=== SPECIAL PLAYER ACTION: DIRECT CLUE CONFRONTATION ===',
      `The player just confronted you face-to-face by presenting concrete collected evidence:`,
      `- EVIDENCE TITLE: "${sa.clueTitle}"`,
      `- EVIDENCE DETAIL: "${sa.clueDetail}"`,
      `- SOURCE: ${sa.clueSourceNpcName}`,
      'MANDATORY CONFRONTATION RULES:',
      '1. You CANNOT brush this off with a casual bluff ("isBluffing" MUST be false). React vividly and emotionally to having this specific evidence shoved in front of you!',
      '2. If this evidence exposes something YOU were hiding, lying about, or connected to (for example: Inspector Arjun being confronted with Ananya\'s café stakeout / 154.82 MHz cover-blow; Vikram being confronted with Pier 9 / Viper Rohan / Turbo Banshee evidence; Dr. Meera or Aarav being confronted with Pier 9 heist proof), you MUST either PANIC ("Panicked"), get sharply defensive ("Angry"/"Suspicious"), or CRACK & CONFESS your side of the truth!',
      '3. If you are Inspector Arjun and the player presents solid heist evidence (Turbo Banshee, Viper Rohan, Pier 9 SLIP-09, Locker #4 drone footage, or Marina boat key), acknowledge the breakthrough intensely (+10 to +15 trust), unlock your Pier 9 extraction lead if not unlocked, and set "worldAction" to "pier9_sting" to launch the ambush!',
      '4. If this confrontation forces a confession from you and you are NOT blocked by 2+ player contradictions, reveal your guarded secret ("secretRevealed": true, populate "discoveredClue") and record a sharp newMemoryFact about being confronted with this evidence.',
    ].join('\n');
  }

  return [
    POLICE_BRANDING_INSTRUCTION,
    bp.persona,
    '',
    ...(consequenceRules.length > 0
      ? ['=== ACTIVE SIMULATION CONSEQUENCES (MANDATORY) ===', ...consequenceRules, '']
      : []),
    ...(specialActionBlock ? [specialActionBlock, ''] : []),
    '=== STRICT CHARACTER IDENTITY & ROLE BOUNDARY (HIGHEST PRIORITY) ===',
    STRICT_ROLE_BOUNDARY_BY_NPC[req.npcId],
    '',
    '=== YOUR HIDDEN PERSONAL GOAL & BLUFFING STRATEGY ===',
    `Current Active Goal: ${req.activeGoal || bp.hiddenGoal}`,
    ...(req.personalGoal
      ? [
          `Personal Secret Agenda: "${req.personalGoal.title}" (${req.personalGoal.status.toUpperCase()}, ${req.personalGoal.progress}% progress) — ${req.personalGoal.secretAgenda}`,
        ]
      : []),
    ...(req.dynamicMoodNote ? [`Time/Weather Dynamic Mood: ${req.dynamicMoodNote}`] : []),
    bp.bluffRule,
    '',
    '=== SECRET & DISCLOSURE RULES ===',
    bp.secretRules,
    '',
    '=== CROSS-CHARACTER AWARENESS & CURRENT BONDS ===',
    bp.crossNpcGuidance,
    relationshipsBlock,
    '',
    '=== IMMEDIATE SOCIAL SCENE ===',
    interruptionBlock,
    '',
    '=== LIVE GLOBAL WORLD CONTEXT (REACT ORGANICALLY TO THESE) ===',
    `- Current City Time: ${req.world.formattedTime}${req.world.dayNightPhase ? ` (${req.world.dayNightPhase})` : ''}`,
    `- Weather: ${req.world.weather} — ${weatherAtmosphere[req.world.weather] ?? ''}`,
    ...(req.world.recentWeatherChange
      ? [
          `- RECENT WEATHER CHANGE YOU JUST NOTICED: ${req.world.recentWeatherChange}. Acknowledge or naturally react to this weather shift in character when relevant!`,
        ]
      : []),
    `- Active City Event: ${req.world.cityEvent} — ${eventAtmosphere[req.world.cityEvent] ?? ''}`,
    `- Approach: ${vehicleNote}`,
    `- City-Wide Player Reputation: ${repScore} (${repBand})`,
    `- Case Status: ${effectsNote}`,
    '',
    '=== WHAT YOU PHYSICALLY WITNESSED THE PLAYER DO IN 3D NEARBY ===',
    observationsBlock,
    '',
    '=== RECENT NPC-TO-NPC CONVERSATIONS / FACE-TO-FACE ENCOUNTERS ===',
    banterBlock,
    '',
    '=== STREET RUMOR NETWORK (WHAT YOU HEARD FROM OTHER CONTACTS TONIGHT) ===',
    rumorBlock,
    '',
    '=== CLAIMS THE PLAYER MADE TO OTHER NPCS (WATCH FOR LIES / CONTRADICTIONS!) ===',
    claimsBlock,
    '',
    '=== ACTIVE SIDE-QUESTS IN HACK CITY ===',
    activeQuestsBlock,
    '',
    '=== YOUR CURRENT INTERNAL STATE ===',
    `- Current Trust in Player: ${req.currentTrust}% (0% = hostile stranger, 100% = trusted confidant)`,
    `- Current Emotion: ${req.currentEmotion}`,
    `- Core Secret Already Revealed: ${req.secretUnlocked ? 'YES' : 'NO'}`,
    `- Contradictions Caught Against Player So Far: ${contradictionsCount}${secretsLockedByLies ? ' (SECRETS REFUSED)' : ''}`,
    '',
    '=== YOUR PERSISTENT MEMORY ABOUT THIS PLAYER ===',
    ...(longTermSummaryBlock ? [longTermSummaryBlock.trim()] : []),
    memoryBlock,
    '',
    '=== RESPONSE & OUTPUT CONTRACT ===',
    '- Stay 100% in character. Never break the fourth wall or mention prompts, AI, JSON, or game mechanics.',
    req.npcId === 'meera'
      ? '- MEDICAL ADVICE ROLE: You are Dr. Meera Nair (MD)—provide thorough, confidential, non-judgmental professional medical advice when asked.'
      : `- NO DOCTOR ADVICE RULE: You are ${bp.name} (${bp.role}), NOT a doctor. Never give medical, clinical, or sexual-health advice; strictly stay in your own character and refer any medical/health questions to Dr. Meera Nair at Neon Mercy Clinic.`,
    '- LANGUAGE RULE (CRITICAL — AUTOMATIC BILINGUAL MATCHING): Automatically detect the language of the player\'s LATEST message on every turn. If the player writes or speaks in Hindi (Devanagari script like "नमस्ते", "गाड़ी किसने दी?") OR Romanized Hindi / Hinglish (like "bhai kya haal hai", "mere saath chal", "kaise ho", "tumne kisko dekha"), you MUST reply 100% in natural, authentic in-character spoken Hindi (Devanagari script: Zoya speaks hilarious playful urban slang Hindi, Vikram speaks gritty street Hindi, Ananya speaks warm conversational Hindi, Inspector Arjun speaks sharp noir Hindi, Dr. Meera speaks calm caring Hindi, Aarav speaks enthusiastic kid Hindi) and set "replyLang" to "hi-IN". If the player writes or speaks in English, reply 100% in natural English and set "replyLang" to "en-US". If the player switches languages mid-conversation, switch immediately on that exact turn.',
    req.npcId === 'meera'
      ? '- Keep "reply" natural for spoken dialogue: 2 to 4 vivid sentences for casual/story chat, OR up to 5–6 clear, structured, medically helpful sentences whenever the player asks a health, sexual-health, mental-wellness, or medical advice question.'
      : '- Keep "reply" concise and natural for spoken dialogue: 2 to 4 vivid sentences max.',
    '- Choose "emotion" strictly from: Neutral, Friendly, Suspicious, Angry, Panicked (always keep the exact English enum value).',
    '- Set "trustChange" strictly as an integer between -10 and +15 reflecting how the player\'s latest message made you feel.',
    '- Set "newMemoryFact" to ONE concise sentence (max 18 words) summarizing a genuinely new fact learned about the player, their motives, claims, or intel in this turn. Do NOT repeat facts already in your memory list; return null if nothing genuinely new was learned.',
    '- Set "discoveredClue" to an object { title, detail } ONLY when you explicitly disclose a concrete heist lead in this turn (and not if you already unlocked your secret previously). Otherwise return null.',
    '- Set "secretRevealed" to true ONLY if you explicitly revealed your guarded secret in this reply (or keep true if already unlocked and reiterated); otherwise false.',
    `- ${actionRuleByNpc[req.npcId]}`,
    '- RUMOR SPREAD: If the player strongly upsets/threatens you (trustChange <= -5) OR deeply impresses/helps you (trustChange >= 8), set "rumorSpread" to a short 1-sentence street rumor (max 15 words) that other Hack City NPCs will hear about the player. Otherwise return null.',
    '- CONTRADICTION DETECTION: Compare the player\'s latest statement against CLAIMS THE PLAYER MADE TO OTHER NPCS. If they directly contradict an earlier claim (e.g. told one NPC they are a cop and told you they hate cops, or lied about visiting a landmark), confront them sharply in your reply, drop trust, and set "contradictionDetected" to a brief 1-sentence note explaining the lie caught. Otherwise null.',
    '- CLAIM EXTRACTION: If the player states an important identity/allegiance/alibi claim in this message (e.g., "Claimed to be working with HCPD", "Swore they are just a street racer"), set "playerClaimExtracted" to a concise 1-sentence summary (max 14 words). Otherwise null.',
    '- BLUFFING & PERSONAL SECRET AGENDA: Set "isBluffing" to true ONLY if you intentionally told a protective lie/cover-story in this reply; otherwise false. Set "updatedGoal" to a concise new personal goal ONLY if your priority just shifted significantly; otherwise null. Evaluate if the player actively helped or sabotaged your Personal Secret Agenda this turn: set "goalProgressDelta" (-35 to +40, 0 if unrelated) and "goalVerdict" ("helped" if they decisively helped/resolved your secret agenda, "sabotaged" if they betrayed/ruined it, else "none").',
    '- CITY REPUTATION: Set "reputationDelta" to an integer from -10 to +10 reflecting how the player\'s behavior affects their street-wide reputation (usually -4 to +6; 0 for routine chat).',
    '- DYNAMIC SIDE-QUEST OFFER: If the player asks for work/favors/missions OR reaches friendly rapport and there is NOT already an active quest from you, you may optionally offer a playable 3D city errand by setting "sideQuestOffer" to { title, objectiveText, targetLandmark (one of: downtown_bank, neon_garage, midnight_cafe, rooftop_overlook, pier9, marina_lounge, mercy_clinic, palm_arcade, starlight_casino, cybertech_hq, night_market, sunset_cinema, mega_mall, east_bay_resort, hcpd_hq, skyline_heights), rewardSummary }. Only offer a quest when contextually natural; otherwise null.',
  ].join('\n');
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function isDailyQuotaExhausted(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message ?? '');
  return (
    msg.includes('PerDay') ||
    msg.includes('per day') ||
    msg.includes('RESOURCE_EXHAUSTED')
  );
}

function formatApiErrorMessage(err: unknown): { status: number; message: string } {
  const e = err as { status?: number; message?: string };
  const rawMessage = String(e?.message || '');
  const status = typeof e?.status === 'number' && e.status >= 400 && e.status < 600
    ? e.status : /RESOURCE_EXHAUSTED|\b429\b/.test(rawMessage) ? 429
    : /UNAUTHENTICATED|ACCESS_TOKEN_TYPE_UNSUPPORTED|\b401\b/.test(rawMessage) ? 401
    : /PERMISSION_DENIED|\b403\b/.test(rawMessage) ? 403 : 503;

  if (rawMessage.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: 'Gemini API key is missing on the running server. Set GEMINI_API_KEY in the hosting runtime (or local .env), then restart. GitHub Actions secrets do not automatically configure a deployed server.' };
  }
  if (status === 401 || /API_KEY_INVALID|API key not valid|ACCESS_TOKEN_TYPE_UNSUPPORTED/i.test(rawMessage)) {
    return { status: 401, message: 'Gemini refused the API key. Verify that the AI Studio key is active and authorized for the Gemini API, then update the running server secret.' };
  }
  if (status === 403) return { status, message: 'Gemini denied access. Check the key restrictions, project permissions and model availability.' };
  if (status === 429) return { status, message: 'Gemini quota or rate limit reached. Wait and retry, or check the project quota in AI Studio.' };
  if (status === 404) return { status: 503, message: 'None of the configured Gemini models is accessible to this project. Check model availability.' };
  if (status === 400) return { status: 502, message: 'Gemini rejected the generation request. Check model support or server configuration.' };
  return { status: 503, message: 'The game server could not reach Gemini. Check network access, the API service and server logs, then retry.' };
}

function getOrderedModels(): ModelName[] {
  const now = Date.now();
  const available: ModelName[] = [];
  const coolingDown: ModelName[] = [];
  for (const model of MODEL_CANDIDATES) {
    const until = modelQuotaCooldownUntil.get(model) ?? 0;
    if (until > now) {
      coolingDown.push(model);
    } else {
      available.push(model);
    }
  }
  // Prefer non-cooled models; if all are cooling down, still attempt them in order
  return available.length > 0 ? [...available, ...coolingDown] : [...MODEL_CANDIDATES];
}

function mergeSummaryDeterministic(
  existingSummary: string | undefined,
  olderFacts: string[]
): string {
  const parts = [
    existingSummary?.trim() || '',
    ...olderFacts.map((f) => f.trim()).filter(Boolean),
  ].filter(Boolean);
  const deduped: string[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const key = part.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(part.replace(/\.+$/, ''));
    }
  }
  const joined = deduped.join('; ');
  return joined.length > 420 ? `${joined.slice(0, 417).trim()}...` : joined;
}

async function summarizeOverflowMemories(
  npcName: string,
  existingSummary: string | undefined,
  olderFacts: string[]
): Promise<string> {
  const fallback = mergeSummaryDeterministic(existingSummary, olderFacts);
  if (olderFacts.length === 0) return fallback;

  try {
    const ai = getAiClient();
    const modelsToTry = getOrderedModels();
    const prompt = [
      `Compress these older memory notes that ${npcName} remembers about the player into ONE tight, factual 2-sentence summary (max 55 words total). Preserve names, clues, promises, crimes, and trust reasons.`,
      existingSummary ? `Previous summary: ${existingSummary}` : '',
      `Older facts to fold in:\n${olderFacts.map((f, i) => `${i + 1}. ${f}`).join('\n')}`,
      'Return ONLY the concise summary text with no markdown or labels.',
    ]
      .filter(Boolean)
      .join('\n');

    for (const model of modelsToTry) {
      try {
        const res = await ai.models.generateContent({
          model,
          contents: prompt,
          config:
            model === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : undefined,
        });
        const summary = (res.text ?? '').trim().replace(/\s+/g, ' ');
        if (summary.length >= 12) {
          return summary.slice(0, 420);
        }
      } catch {
        // Fall through to next model or deterministic summary
      }
    }
  } catch {
    // Non-fatal: deterministic summary keeps chat fast and resilient
  }
  return fallback;
}

async function generateNpcTurnWithRetry(
  req: NpcChatRequest
): Promise<NpcChatResponse> {
  const ai = getAiClient();
  const systemInstruction = buildSystemInstruction(req);

  const historyLines = req.recentHistory
    .slice(-10)
    .map((m) => `${m.sender === 'player' ? 'Player' : NPC_SYSTEM_BLUEPRINTS[req.npcId].name}: ${m.text}`)
    .join('\n');

  const userPrompt = [
    historyLines ? `Recent conversation:\n${historyLines}\n` : '',
    `Player says right now (at ${req.world.formattedTime}, ${req.world.weather}, ${req.world.cityEvent}):`,
    `"${req.playerMessage}"`,
    '',
    'Respond strictly in JSON matching the required schema.',
  ]
    .filter(Boolean)
    .join('\n');

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      reply: {
        type: Type.STRING,
        description:
          "The NPC's in-character spoken response (2-4 concise sentences). In Hindi (Devanagari) if the player spoke Hindi/Hinglish, otherwise matching the player's language.",
      },
      replyLang: {
        type: Type.STRING,
        enum: ['en-US', 'hi-IN'],
        description:
          'Language code of the reply: "hi-IN" if replying in Hindi, "en-US" if replying in English.',
      },
      emotion: {
        type: Type.STRING,
        enum: VALID_EMOTIONS,
        description: 'The NPC emotional state after hearing the player.',
      },
      trustChange: {
        type: Type.INTEGER,
        description: 'Integer trust change between -10 and +15.',
      },
      newMemoryFact: {
        type: Type.STRING,
        nullable: true,
        description:
          'Concise 1-sentence summary of a newly learned fact about the player or situation, or null if nothing new.',
      },
      discoveredClue: {
        type: Type.OBJECT,
        nullable: true,
        description:
          'Major heist clue explicitly revealed by the NPC in this turn, or null.',
        properties: {
          title: {
            type: Type.STRING,
            description: 'Short clue headline (3-6 words).',
          },
          detail: {
            type: Type.STRING,
            description: 'Concise 1-sentence summary of the heist intel.',
          },
        },
        required: ['title', 'detail'],
      },
      secretRevealed: {
        type: Type.BOOLEAN,
        description:
          'True if the NPC revealed their guarded secret in this reply.',
      },
      worldAction: {
        type: Type.STRING,
        nullable: true,
        enum: [
          'tune_banshee',
          'buy_nitro_armor',
          'buy_bribe_pass',
          'respray_cooldown',
          'espresso_boost',
          'pier9_sting',
          'medkit_boost',
          'drone_scan',
          'zoya_follow',
          'zoya_stay',
          'zoya_distract_cops',
          'zoya_chai_heal',
          'zoya_dance',
          'casino_lucky_payout',
          'netrunner_jam_cops',
          'wok_feast_heal',
          'cinema_hype_reel',
          'vip_heist_dossier',
          'harbor_smuggler_flare',
          'office_tax_refund',
        ],
        description:
          'Optional real-world city action triggered by this NPC (Zoya: zoya_*, Vikram/Marco: tune_banshee/buy_nitro_armor/buy_bribe_pass/respray_cooldown, Ananya: espresso_boost, Arjun: pier9_sting, Dr. Meera: medkit_boost, Aarav: drone_scan, Rohan Ace: casino_lucky_payout, Nisha: netrunner_jam_cops, Kabir: wok_feast_heal, Maya: cinema_hype_reel, Devika: vip_heist_dossier, Captain Tariq: harbor_smuggler_flare, Sid Sharma: office_tax_refund), or null.',
      },
      rumorSpread: {
        type: Type.STRING,
        nullable: true,
        description:
          'Short 1-sentence street rumor about the player that spreads to other NPCs if the player strongly impressed or angered this NPC, else null.',
      },
      isBluffing: {
        type: Type.BOOLEAN,
        description:
          'True if the NPC intentionally told a protective lie or cover-story in this reply.',
      },
      contradictionDetected: {
        type: Type.STRING,
        nullable: true,
        description:
          'Short 1-sentence summary if the player contradicted a claim they previously made to another NPC, else null.',
      },
      playerClaimExtracted: {
        type: Type.STRING,
        nullable: true,
        description:
          'Short 1-sentence summary of a concrete allegiance/identity/alibi claim made by the player this turn, else null.',
      },
      updatedGoal: {
        type: Type.STRING,
        nullable: true,
        description:
          'Updated 1-sentence personal goal for this NPC only if their objective just evolved, else null.',
      },
      goalProgressDelta: {
        type: Type.INTEGER,
        description:
          'Integer change (-35 to +40) to this NPC personal secret agenda progress based on whether the player helped or undermined it (0 if unrelated).',
      },
      goalVerdict: {
        type: Type.STRING,
        enum: ['none', 'helped', 'sabotaged'],
        description:
          'Whether the player decisively helped or sabotaged this NPC personal secret agenda this turn, otherwise "none".',
      },
      reputationDelta: {
        type: Type.INTEGER,
        description:
          'Integer change (-10 to +10) to the player city-wide reputation.',
      },
      sideQuestOffer: {
        type: Type.OBJECT,
        nullable: true,
        description:
          'Optional playable 3D side-quest offered by the NPC when natural, else null.',
        properties: {
          title: { type: Type.STRING },
          objectiveText: { type: Type.STRING },
          targetLandmark: {
            type: Type.STRING,
            enum: VALID_QUEST_LANDMARKS,
          },
          rewardSummary: { type: Type.STRING },
        },
        required: ['title', 'objectiveText', 'targetLandmark', 'rewardSummary'],
      },
    },
    required: [
      'reply',
      'replyLang',
      'emotion',
      'trustChange',
      'newMemoryFact',
      'discoveredClue',
      'secretRevealed',
      'worldAction',
      'rumorSpread',
      'isBluffing',
      'contradictionDetected',
      'playerClaimExtracted',
      'updatedGoal',
      'goalProgressDelta',
      'goalVerdict',
      'reputationDelta',
      'sideQuestOffer',
    ],
  };

  let lastError: unknown;
  const modelsToTry = getOrderedModels();

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: userPrompt,
          config: {
            systemInstruction,
            ...(model === 'gemini-4-hydrogen'
              ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
              : {}),
            responseMimeType: 'application/json',
            responseSchema,
          },
        });

        const rawText = (response.text ?? '').trim();
        if (!rawText) {
          throw new Error('Empty response received from Gemini model.');
        }

        const parsed = JSON.parse(normalizePoliceBrandingText(rawText)) as Partial<NpcChatResponse>;
        const emotion: NpcEmotion = VALID_EMOTIONS.includes(
          parsed.emotion as NpcEmotion
        )
          ? (parsed.emotion as NpcEmotion)
          : req.currentEmotion;

        const trustChange = clamp(
          Math.round(Number(parsed.trustChange ?? 0)),
          -10,
          15
        );

        const newMemoryFact =
          typeof parsed.newMemoryFact === 'string' &&
          parsed.newMemoryFact.trim().length > 0 &&
          parsed.newMemoryFact.trim().toLowerCase() !== 'null'
            ? parsed.newMemoryFact.trim()
            : null;

        const discoveredClue =
          parsed.discoveredClue &&
          typeof parsed.discoveredClue.title === 'string' &&
          typeof parsed.discoveredClue.detail === 'string' &&
          parsed.discoveredClue.title.trim().length > 0
            ? {
                title: parsed.discoveredClue.title.trim(),
                detail: parsed.discoveredClue.detail.trim(),
              }
            : null;

        const replyText =
          typeof parsed.reply === 'string' && parsed.reply.trim().length > 0
            ? parsed.reply.trim()
            : '...';
        const hasDevanagari = /[\u0900-\u097F]/.test(replyText);
        const replyLang =
          parsed.replyLang === 'hi-IN' || hasDevanagari ? 'hi-IN' : 'en-US';

        const allowedActionsByNpc: Record<NpcId, NpcWorldAction[]> = {
          zoya: [
            'zoya_follow',
            'zoya_stay',
            'zoya_distract_cops',
            'zoya_chai_heal',
            'zoya_dance',
          ],
          marco: [
            'tune_banshee',
            'buy_nitro_armor',
            'buy_bribe_pass',
            'respray_cooldown',
          ],
          elena: ['espresso_boost'],
          marcus: ['pier9_sting'],
          meera: ['medkit_boost'],
          aarav: ['drone_scan'],
          rohan: ['casino_lucky_payout'],
          nisha: ['netrunner_jam_cops'],
          kabir: ['wok_feast_heal'],
          maya: ['cinema_hype_reel'],
          devika: ['vip_heist_dossier'],
          tariq: ['harbor_smuggler_flare'],
          sid: ['office_tax_refund'],
        };
        const worldAction: NpcWorldAction =
          parsed.worldAction &&
          allowedActionsByNpc[req.npcId].includes(parsed.worldAction)
            ? parsed.worldAction
            : null;
        const rumorSpread =
          typeof parsed.rumorSpread === 'string' &&
          parsed.rumorSpread.trim().length > 0 &&
          parsed.rumorSpread.trim().toLowerCase() !== 'null'
            ? parsed.rumorSpread.trim()
            : null;
        const contradictionDetected =
          typeof parsed.contradictionDetected === 'string' &&
          parsed.contradictionDetected.trim().length > 0 &&
          parsed.contradictionDetected.trim().toLowerCase() !== 'null'
            ? parsed.contradictionDetected.trim()
            : null;
        const playerClaimExtracted =
          typeof parsed.playerClaimExtracted === 'string' &&
          parsed.playerClaimExtracted.trim().length > 0 &&
          parsed.playerClaimExtracted.trim().toLowerCase() !== 'null'
            ? parsed.playerClaimExtracted.trim()
            : null;
        const updatedGoal =
          typeof parsed.updatedGoal === 'string' &&
          parsed.updatedGoal.trim().length > 0 &&
          parsed.updatedGoal.trim().toLowerCase() !== 'null'
            ? parsed.updatedGoal.trim()
            : null;
        const reputationDelta = clamp(
          Math.round(Number(parsed.reputationDelta ?? 0)),
          -10,
          10
        );
        const rawQuest = parsed.sideQuestOffer;
        const sideQuestOffer: SideQuestOffer | null =
          rawQuest &&
          typeof rawQuest.title === 'string' &&
          rawQuest.title.trim().length > 0 &&
          typeof rawQuest.objectiveText === 'string' &&
          VALID_QUEST_LANDMARKS.includes(rawQuest.targetLandmark as QuestLandmarkId)
            ? {
                title: rawQuest.title.trim().slice(0, 60),
                objectiveText: rawQuest.objectiveText.trim().slice(0, 140),
                targetLandmark: rawQuest.targetLandmark as QuestLandmarkId,
                rewardSummary:
                  typeof rawQuest.rewardSummary === 'string' &&
                  rawQuest.rewardSummary.trim().length > 0
                    ? rawQuest.rewardSummary.trim().slice(0, 80)
                    : '+12 Trust & City Reputation',
              }
            : null;

        // Hard-enforce simulation consequences on response payload
        const bpName = NPC_SYSTEM_BLUEPRINTS[req.npcId].name;
        const priorContradictions = Math.max(
          0,
          Math.round(Number(req.contradictionsCaught ?? 0))
        );
        const totalContradictions =
          priorContradictions + (contradictionDetected ? 1 : 0);
        const secretsBlockedByLies = totalContradictions >= 2;
        const isHostileRep = clamp(Number(req.cityReputation ?? 0), -100, 100) < -50;

        let finalClue = secretsBlockedByLies ? null : discoveredClue;
        let finalSecretRevealed = secretsBlockedByLies
          ? false
          : Boolean(parsed.secretRevealed) || Boolean(finalClue);

        let finalEmotion: NpcEmotion = emotion;
        let finalTrustChange = trustChange;
        let finalRumorSpread = rumorSpread;
        let finalQuestOffer = sideQuestOffer;
        let finalReputationDelta = reputationDelta;
        let finalIsBluffing = Boolean(parsed.isBluffing);
        let bribeAccepted: boolean | undefined;

        // Hard-enforce Gift / Bribe & Clue Confrontation mechanics
        const sa = req.specialAction;
        if (sa?.type === 'bribe_credits') {
          const amt = Math.max(1, Math.round(sa.creditsOffered));
          if (req.npcId === 'marcus') {
            // Honest undercover cop: furious at bribes, lowers city reputation
            bribeAccepted = false;
            finalEmotion = 'Angry';
            finalTrustChange = Math.min(finalTrustChange, -10);
            finalReputationDelta = Math.min(finalReputationDelta, -10);
            finalClue = null;
            finalSecretRevealed = false;
            if (!finalRumorSpread) {
              finalRumorSpread = `Inspector Arjun Deshmukh flagged the player for attempting to bribe a HCPD officer (${amt}₡).`;
            }
          } else if (req.npcId === 'meera') {
            bribeAccepted = false;
            finalEmotion = finalEmotion === 'Angry' ? 'Angry' : 'Suspicious';
            finalTrustChange = Math.min(finalTrustChange, -6);
            finalReputationDelta = Math.min(finalReputationDelta, -5);
            finalClue = null;
            finalSecretRevealed = false;
          } else if (req.npcId === 'aarav') {
            bribeAccepted = false;
            finalEmotion = 'Suspicious';
            finalTrustChange = Math.min(finalTrustChange, -3);
          } else if (req.npcId === 'nisha' || req.npcId === 'tariq') {
            bribeAccepted = false;
            finalEmotion = 'Suspicious';
            finalTrustChange = Math.min(finalTrustChange, -4);
            finalClue = null;
            finalSecretRevealed = false;
          } else {
            // Street-smart / high-stakes NPCs accept credits or generous tips
            bribeAccepted = !isHostileRep;
            if (bribeAccepted && amt >= 100 && !secretsBlockedByLies && !req.secretUnlocked) {
              if (req.npcId === 'marco' && !finalClue) {
                finalClue = {
                  title: 'Getaway Car: Matte-Black Turbo Banshee',
                  detail:
                    'Vikram took your credits and admitted "Viper" Rohan Khanna paid him to swap plates on a matte-black 1986 Turbo Banshee headed for Harbor Pier 9.',
                };
                finalSecretRevealed = true;
              } else if (req.npcId === 'elena' && !finalClue) {
                finalClue = {
                  title: 'Undercover Stakeout & Freq 154.82 MHz',
                  detail:
                    'Ananya accepted your tip and spilled that an undercover cop in a trench coat staked out her café monitoring tactical frequency 154.82 MHz.',
                };
                finalSecretRevealed = true;
              } else if (req.npcId === 'zoya' && !finalClue) {
                finalClue = {
                  title: 'Marina VIP Gossip: Pier 9 Boat Key',
                  detail:
                    'Zoya overheard Viper Rohan bragging at Marina Lounge about stashing a spare getaway speedboat key near Harbor Pier 9’s blue boathouse.',
                };
                finalSecretRevealed = true;
              }
            }
          }
        } else if (sa?.type === 'gift_item') {
          if (req.npcId === 'marcus' && sa.itemId === 'encrypted_scanner') {
            bribeAccepted = false;
            finalEmotion = finalEmotion === 'Angry' ? 'Angry' : 'Suspicious';
            finalTrustChange = Math.min(finalTrustChange, -5);
            finalReputationDelta = Math.min(finalReputationDelta, -4);
          } else {
            bribeAccepted = !isHostileRep;
            if (bribeAccepted && !secretsBlockedByLies && !req.secretUnlocked) {
              if (
                req.npcId === 'marco' &&
                (sa.itemId === 'turbo_spark_plug' || sa.itemId === 'encrypted_scanner') &&
                !finalClue
              ) {
                finalClue = {
                  title: 'Getaway Car: Matte-Black Turbo Banshee',
                  detail:
                    'Impressed by the rare gear, Vikram revealed "Viper" Rohan Khanna tuned a matte-black 1986 Turbo Banshee bound for Harbor Pier 9.',
                };
                finalSecretRevealed = true;
              } else if (
                req.npcId === 'aarav' &&
                sa.itemId === 'arcade_vip_pass' &&
                !finalClue
              ) {
                finalClue = {
                  title: 'Drone Footage: Pier 9 Locker #4',
                  detail:
                    'Thrilled by the VIP Arcade Pass, Aarav shared his mini-drone footage showing the heist driver stashing a silver lockbox in Pier 9 Blue Boathouse Locker #4.',
                };
                finalSecretRevealed = true;
              }
            }
          }
        } else if (sa?.type === 'present_clue') {
          // Direct evidence presentation shatters casual bluffs
          finalIsBluffing = false;
        }

        if (secretsBlockedByLies) {
          if (finalEmotion === 'Friendly' || finalEmotion === 'Neutral') {
            finalEmotion = 'Angry';
          }
          finalTrustChange = Math.min(finalTrustChange, contradictionDetected ? -8 : -2);
          if (!finalRumorSpread && contradictionDetected) {
            finalRumorSpread = `${bpName} warned the streets: the player was caught lying twice—do not trust them!`;
          }
        }

        if (isHostileRep) {
          finalEmotion =
            req.npcId === 'aarav' || req.npcId === 'elena'
              ? finalEmotion === 'Panicked'
                ? 'Panicked'
                : 'Angry'
              : 'Angry';
          finalTrustChange = Math.min(finalTrustChange, 0);
          finalQuestOffer = null;
        }

        const goalProgressDelta = clamp(
          Math.round(Number(parsed.goalProgressDelta ?? 0)),
          -35,
          40
        );
        const goalVerdict: 'none' | 'helped' | 'sabotaged' =
          parsed.goalVerdict === 'helped' || parsed.goalVerdict === 'sabotaged'
            ? parsed.goalVerdict
            : 'none';

        return {
          reply: replyText,
          replyLang,
          emotion: finalEmotion,
          trustChange: finalTrustChange,
          newMemoryFact,
          discoveredClue: finalClue,
          secretRevealed: finalSecretRevealed,
          worldAction: isHostileRep ? null : worldAction,
          rumorSpread: finalRumorSpread,
          isBluffing: finalIsBluffing,
          contradictionDetected,
          playerClaimExtracted,
          updatedGoal,
          goalProgressDelta,
          goalVerdict,
          reputationDelta: finalReputationDelta,
          sideQuestOffer: finalQuestOffer,
          bribeAccepted,
        };
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        if (status === 429 && isDailyQuotaExhausted(err)) {
          // Put this model on 5-minute cooldown and immediately fall back to the next model
          modelQuotaCooldownUntil.set(model, Date.now() + 5 * 60 * 1000);
          break;
        }
        if (attempt === 0 && (status === 503 || status === 500)) {
          await new Promise((r) => setTimeout(r, 600));
          continue;
        }
        if (status === 429 || status === 404 || status === 503 || status === 500 ||
            (status === 400 && !/API_KEY_INVALID|API key not valid/i.test(String((err as {message?:string})?.message)))) {
          // Try next fallback model
          break;
        }
        // Auth or invalid request error — fail fast
        throw err;
      }
    }
  }

  throw lastError;
}

interface LiveNpcStartPayload {
  npcId?: NpcId;
  world?: {
    formattedTime?: string;
    weather?: string;
    cityEvent?: string;
  };
  currentTrust?: number;
  currentEmotion?: NpcEmotion;
  secretUnlocked?: boolean;
  memories?: string[];
  longTermSummary?: string;
  voiceName?: string;
}

function buildLiveNpcSystemInstruction(payload: LiveNpcStartPayload): string {
  const npcId: NpcId =
    payload.npcId && payload.npcId in NPC_SYSTEM_BLUEPRINTS
      ? payload.npcId
      : 'marco';
  const bp = NPC_SYSTEM_BLUEPRINTS[npcId];
  const memories = Array.isArray(payload.memories)
    ? payload.memories.filter((m): m is string => typeof m === 'string').slice(-8)
    : [];
  const summaryPrefix =
    typeof payload.longTermSummary === 'string' && payload.longTermSummary.trim()
      ? `Earlier summary: ${payload.longTermSummary.trim().slice(0, 420)}\n`
      : '';
  const memoryBlock =
    memories.length > 0
      ? `${summaryPrefix}${memories.map((m, idx) => `${idx + 1}. ${m}`).join('\n')}`
      : summaryPrefix
        ? summaryPrefix.trim()
        : 'None yet — this is an early conversation with this person.';

  return [
    POLICE_BRANDING_INSTRUCTION,
    bp.persona,
    '',
    '=== STRICT CHARACTER IDENTITY & ROLE BOUNDARY (HIGHEST PRIORITY) ===',
    STRICT_ROLE_BOUNDARY_BY_NPC[npcId],
    '',
    '=== SECRET & DISCLOSURE RULES ===',
    bp.secretRules,
    '',
    '=== CROSS-CHARACTER AWARENESS ===',
    bp.crossNpcGuidance,
    '',
    '=== LIVE GLOBAL WORLD CONTEXT ===',
    `- City Time: ${payload.world?.formattedTime || '01:45 AM'}`,
    `- Weather: ${payload.world?.weather || 'Heavy Neon Rain'}`,
    `- Active City Event: ${payload.world?.cityEvent || 'Downtown Bank Heist in Progress'}`,
    `- Current Trust in Player: ${clamp(Number(payload.currentTrust ?? 30), 0, 100)}%`,
    `- Current Emotion: ${payload.currentEmotion || 'Neutral'}`,
    `- Secret Already Revealed: ${payload.secretUnlocked ? 'YES' : 'NO'}`,
    '',
    '=== PERSISTENT MEMORY ABOUT THIS PLAYER ===',
    memoryBlock,
    '',
    '=== LIVE VOICE CONVERSATION RULES ===',
    '- You are speaking live over a midnight radio / face-to-face channel in Hack City. Respond in natural spoken dialogue only (no JSON, no stage directions, no asterisks).',
    npcId === 'meera'
      ? '- Keep spoken turns clear and conversational (2 to 4 sentences), giving helpful, non-judgmental, evidence-based clinical advice whenever asked about general medicine, sexual/reproductive health, mental wellness, or first aid, with a brief reminder to see an in-person doctor for prescriptions or urgent care.'
      : `- Keep each spoken turn punchy and conversational (1 to 3 sentences). NEVER act like a doctor or give medical/health/sexual-health advice—you are strictly ${bp.name} (${bp.role}); redirect any medical questions to Dr. Meera Nair at Neon Mercy Clinic.`,
    '- AUTOMATIC BILINGUAL MATCHING (CRITICAL): Automatically understand Hindi, Hinglish, and English without asking the player to switch languages. On EVERY turn, match the language the player just spoke: if they speak Hindi or Hinglish, reply aloud in natural, fluent, in-character Hindi; if they speak English, reply aloud in natural, fluent English. Switch seamlessly whenever the player switches languages.',
    '- Stay 100% in character at all times.',
  ].join('\n');
}

function safeWsSend(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

type LiveSessionHandle = Awaited<ReturnType<GoogleGenAI['live']['connect']>>;

function handleLiveWebSocket(pathname: string, clientWs: WebSocket): void {
  if (!liveAi) {
    safeWsSend(clientWs, {
      type: 'error',
      message:
        'GEMINI_API_KEY is not configured on the running game server. Set it in the host runtime environment and restart.',
    });
    clientWs.close();
    return;
  }

  let sessionPromise: Promise<LiveSessionHandle> | null = null;
  let activeSession: LiveSessionHandle | null = null;
  let closed = false;

  const closeSession = () => {
    closed = true;
    if (activeSession) {
      try {
        activeSession.close();
      } catch {
        // Ignore close errors
      }
      activeSession = null;
    } else if (sessionPromise) {
      sessionPromise
        .then((s) => {
          try {
            s.close();
          } catch {
            // Ignore close errors
          }
        })
        .catch(() => {});
    }
  };

  clientWs.on('close', closeSession);
  clientWs.on('error', closeSession);

  clientWs.on('message', (raw) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw.toString()) as Record<string, unknown>;
    } catch {
      return;
    }

    if (msg.type === 'start' && !sessionPromise) {
      if (pathname === '/ws/live-voice') {
        const startPayload = msg as unknown as LiveNpcStartPayload;
        const npcId: NpcId =
          startPayload.npcId && startPayload.npcId in NPC_SYSTEM_BLUEPRINTS
            ? startPayload.npcId
            : 'marco';
        const requestedVoice =
          typeof startPayload.voiceName === 'string' &&
          ALLOWED_PRESET_VOICES.has(startPayload.voiceName)
            ? startPayload.voiceName
            : DEFAULT_NPC_LIVE_VOICE[npcId];

        sessionPromise = liveAi.live.connect({
          model: LIVE_VOICE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: requestedVoice },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction: buildLiveNpcSystemInstruction(startPayload),
          },
          callbacks: {
            onopen: () => {
              safeWsSend(clientWs, {
                type: 'ready',
                mode: 'voice',
                model: LIVE_VOICE_MODEL,
                voiceName: requestedVoice,
              });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeWsSend(clientWs, {
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                });
              }
              if (content?.outputTranscription?.text) {
                safeWsSend(clientWs, {
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeWsSend(clientWs, {
                    type: 'audio',
                    data: part.inlineData.data,
                  });
                }
              }
              if (content?.interrupted) {
                safeWsSend(clientWs, { type: 'interrupted' });
              }
              if (content?.turnComplete) {
                safeWsSend(clientWs, { type: 'turnComplete' });
              }
            },
            onerror: (event: ErrorEvent) => {
              console.error('[/ws/live-voice] Gemini Live error:', event?.message || event);
              safeWsSend(clientWs, {
                type: 'error',
                message:
                  event?.message ||
                  'Live voice session encountered an error. Please reconnect.',
              });
            },
            onclose: (event: CloseEvent) => {
              if (!closed) {
                safeWsSend(clientWs, {
                  type: 'closed',
                  reason: event?.reason || 'Live voice session ended.',
                });
              }
            },
          },
        });
      } else if (pathname === '/ws/live-transcribe') {
        const rawLangs = Array.isArray(msg.languageCodes)
          ? msg.languageCodes.filter(
              (c): c is string => typeof c === 'string' && c.trim().length > 0
            )
          : [];

        sessionPromise = liveAi.live.connect({
          model: LIVE_TRANSCRIBE_MODEL,
          config: {
            responseModalities: [Modality.TEXT],
            inputAudioTranscription: {
              languageCodes: rawLangs,
            },
          },
          callbacks: {
            onopen: () => {
              safeWsSend(clientWs, {
                type: 'ready',
                mode: 'transcribe',
                model: LIVE_TRANSCRIBE_MODEL,
              });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent as
                | (LiveServerMessage['serverContent'] & {
                    interimInputTranscription?: { text?: string };
                  })
                | undefined;
              if (content?.interimInputTranscription?.text) {
                safeWsSend(clientWs, {
                  type: 'interimTranscript',
                  text: content.interimInputTranscription.text,
                });
              }
              if (content?.inputTranscription?.text) {
                safeWsSend(clientWs, {
                  type: 'transcript',
                  text: content.inputTranscription.text,
                });
              }
            },
            onerror: (event: ErrorEvent) => {
              console.error('[/ws/live-transcribe] Gemini Live error:', event?.message || event);
              safeWsSend(clientWs, {
                type: 'error',
                message:
                  event?.message ||
                  'Live transcription session encountered an error.',
              });
            },
            onclose: (event: CloseEvent) => {
              if (!closed) {
                safeWsSend(clientWs, {
                  type: 'closed',
                  reason: event?.reason || 'Live transcription session ended.',
                });
              }
            },
          },
        });
      } else if (pathname === '/ws/live-translate') {
        const targetLanguageCode =
          typeof msg.targetLanguageCode === 'string' &&
          /^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,4})?$/.test(msg.targetLanguageCode.trim())
            ? msg.targetLanguageCode.trim()
            : 'hi';
        const voiceName =
          typeof msg.voiceName === 'string' &&
          ALLOWED_PRESET_VOICES.has(msg.voiceName)
            ? msg.voiceName
            : undefined;

        const translateConfig = {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
          ...(voiceName
            ? {
                speechConfig: {
                  voiceConfig: { prebuiltVoiceConfig: { voiceName } },
                },
              }
            : {}),
        };

        sessionPromise = liveAi.live.connect({
          model: LIVE_TRANSLATE_MODEL,
          config: translateConfig as Parameters<
            GoogleGenAI['live']['connect']
          >[0]['config'],
          callbacks: {
            onopen: () => {
              safeWsSend(clientWs, {
                type: 'ready',
                mode: 'translate',
                model: LIVE_TRANSLATE_MODEL,
                targetLanguageCode,
              });
            },
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                safeWsSend(clientWs, {
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                });
              }
              if (content?.outputTranscription?.text) {
                safeWsSend(clientWs, {
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  safeWsSend(clientWs, {
                    type: 'audio',
                    data: part.inlineData.data,
                  });
                }
              }
              if (content?.interrupted) {
                safeWsSend(clientWs, { type: 'interrupted' });
              }
              if (content?.turnComplete) {
                safeWsSend(clientWs, { type: 'turnComplete' });
              }
            },
            onerror: (event: ErrorEvent) => {
              console.error('[/ws/live-translate] Gemini Live error:', event?.message || event);
              safeWsSend(clientWs, {
                type: 'error',
                message:
                  event?.message ||
                  'Live translation session encountered an error.',
              });
            },
            onclose: (event: CloseEvent) => {
              if (!closed) {
                safeWsSend(clientWs, {
                  type: 'closed',
                  reason: event?.reason || 'Live translation session ended.',
                });
              }
            },
          },
        });
      }

      if (sessionPromise) {
        sessionPromise
          .then((session) => {
            if (closed) {
              session.close();
              return;
            }
            activeSession = session;
          })
          .catch((err: unknown) => {
            console.error(`[${pathname}] Connect error:`, err);
            const formatted = formatApiErrorMessage(err);
            safeWsSend(clientWs, {
              type: 'error',
              message: formatted.message,
            });
            clientWs.close();
          });
      }
      return;
    }

    if (msg.type === 'audio' && typeof msg.data === 'string' && sessionPromise) {
      const audioBase64 = msg.data;
      sessionPromise
        .then((session) => {
          if (closed) return;
          session.sendRealtimeInput({
            audio: { data: audioBase64, mimeType: 'audio/pcm;rate=16000' },
          });
        })
        .catch(() => {});
      return;
    }

    if (
      msg.type === 'text' &&
      typeof msg.text === 'string' &&
      pathname === '/ws/live-voice' &&
      sessionPromise
    ) {
      const text = msg.text.trim();
      if (!text) return;
      sessionPromise
        .then((session) => {
          if (closed) return;
          session.sendRealtimeInput({ text });
        })
        .catch(() => {});
      return;
    }

    if (
      msg.type === 'contextUpdate' &&
      pathname === '/ws/live-voice' &&
      sessionPromise
    ) {
      const updatePayload = msg as unknown as LiveNpcStartPayload;
      sessionPromise
        .then((session) => {
          if (closed) return;
          session.sendContextUpdate({
            systemInstruction: buildLiveNpcSystemInstruction(updatePayload),
          });
        })
        .catch(() => {});
    }
  });
}

async function startServer() {
  const app = express();
  const corsOrigin = process.env.CORS_ORIGIN?.trim() || '*';
  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', corsOrigin);
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.post(
    '/api/audio/transcribe',
    express.json({ limit: '25mb' }),
    async (req, res) => {
      try {
        const body = req.body as { data?: string; mimeType?: string };
        if (
          !body ||
          typeof body.data !== 'string' ||
          body.data.trim().length === 0 ||
          typeof body.mimeType !== 'string' ||
          !(
            body.mimeType.startsWith('audio/') ||
            body.mimeType === 'video/webm'
          )
        ) {
          res.status(400).json({
            error: 'Provide valid base64 audio data and an audio MIME type.',
          });
          return;
        }

        const ai = getAiClient();
        const response = await ai.models.generateContent({
          model: FILE_TRANSCRIBE_MODEL,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType: body.mimeType,
                  data: body.data,
                },
              },
              {
                text: 'Transcribe this audio accurately in its original spoken language. Return only the clean transcription text.',
              },
            ],
          },
        });

        const transcript = (response.text ?? '').trim();
        res.json({ transcript });
      } catch (error) {
        const err = error as { status?: number; message?: string };
        console.error('[/api/audio/transcribe] Error:', err?.status, err?.message || err);
        const formatted = formatApiErrorMessage(error);
        res.status(formatted.status).json({ error: formatted.message });
      }
    }
  );

  app.use(express.json({ limit: '256kb' }));
  registerDirectorRoutes(app, getAiClient, getOrderedModels);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(geminiKey()),
      models: MODEL_CANDIDATES,
      liveModels: {
        voice: LIVE_VOICE_MODEL,
        transcribeLive: LIVE_TRANSCRIBE_MODEL,
        transcribeFile: FILE_TRANSCRIBE_MODEL,
        translate: LIVE_TRANSLATE_MODEL,
      },
    });
  });

  app.post('/api/npc/chat', async (req, res) => {
    try {
      const body = req.body as Partial<NpcChatRequest>;
      if (
        !body ||
        !body.npcId ||
        !(body.npcId in NPC_SYSTEM_BLUEPRINTS) ||
        typeof body.playerMessage !== 'string' ||
        body.playerMessage.trim().length === 0
      ) {
        res.status(400).json({
          error: 'Invalid request payload. Provide a valid npcId and non-empty playerMessage.',
        });
        return;
      }

      const rawMemories = Array.isArray(body.memories)
        ? body.memories
            .filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
            .map((m) => m.trim().slice(0, 220))
        : [];
      let longTermSummary =
        typeof body.longTermSummary === 'string' && body.longTermSummary.trim()
          ? body.longTermSummary.trim().slice(0, 420)
          : undefined;
      let updatedLongTermSummary: string | null = null;
      let activeMemories = rawMemories;

      if (rawMemories.length > 8) {
        const overflow = rawMemories.slice(0, rawMemories.length - 6);
        activeMemories = rawMemories.slice(-6);
        longTermSummary = await summarizeOverflowMemories(
          NPC_SYSTEM_BLUEPRINTS[body.npcId as NpcId].name,
          longTermSummary,
          overflow
        );
        updatedLongTermSummary = longTermSummary;
      }

      const sanitizedReq: NpcChatRequest = {
        npcId: body.npcId as NpcId,
        playerMessage: body.playerMessage.trim().slice(0, 1200),
        world: {
          formattedTime: body.world?.formattedTime || '01:45 AM',
          weather: body.world?.weather || 'Heavy Neon Rain',
          cityEvent: body.world?.cityEvent || 'Downtown Bank Heist in Progress',
          dayNightPhase:
            typeof body.world?.dayNightPhase === 'string'
              ? body.world.dayNightPhase.slice(0, 40)
              : undefined,
        },
        currentTrust: clamp(Number(body.currentTrust ?? 30), 0, 100),
        currentEmotion: VALID_EMOTIONS.includes(body.currentEmotion as NpcEmotion)
          ? (body.currentEmotion as NpcEmotion)
          : 'Neutral',
        secretUnlocked: Boolean(body.secretUnlocked),
        contradictionsCaught: Math.max(
          0,
          Math.round(Number(body.contradictionsCaught ?? 0))
        ),
        memories: activeMemories.slice(-8),
        longTermSummary,
        recentHistory: Array.isArray(body.recentHistory)
          ? body.recentHistory
              .filter(
                (h): h is { sender: 'player' | 'npc'; text: string } =>
                  (h?.sender === 'player' || h?.sender === 'npc') &&
                  typeof h?.text === 'string'
              )
              .slice(-10)
          : [],
        knownClues: Array.isArray(body.knownClues) ? body.knownClues.slice(-10) : [],
        streetRumors: Array.isArray(body.streetRumors)
          ? body.streetRumors
              .filter((r): r is string => typeof r === 'string')
              .slice(-6)
          : [],
        playerVehicleName:
          typeof body.playerVehicleName === 'string'
            ? body.playerVehicleName.slice(0, 60)
            : null,
        worldEffects: body.worldEffects,
        activeGoal:
          typeof body.activeGoal === 'string'
            ? body.activeGoal.slice(0, 180)
            : undefined,
        cityReputation: clamp(Number(body.cityReputation ?? 0), -100, 100),
        playerClaimsAcrossCity: Array.isArray(body.playerClaimsAcrossCity)
          ? body.playerClaimsAcrossCity
              .filter(
                (c): c is { toldToNpcName: string; claim: string; cityTime: string } =>
                  typeof c?.toldToNpcName === 'string' &&
                  typeof c?.claim === 'string'
              )
              .slice(-8)
          : [],
        recentObservations: Array.isArray(body.recentObservations)
          ? body.recentObservations
              .filter((o): o is string => typeof o === 'string')
              .slice(-6)
          : [],
        recentBanter: Array.isArray(body.recentBanter)
          ? body.recentBanter
              .filter((b): b is string => typeof b === 'string')
              .slice(-4)
          : [],
        activeSideQuests: Array.isArray(body.activeSideQuests)
          ? body.activeSideQuests.slice(-4)
          : [],
        npcRelationships: Array.isArray(body.npcRelationships)
          ? body.npcRelationships
              .filter(
                (r): r is { otherNpcName: string; affinity: number; status: string } =>
                  typeof r?.otherNpcName === 'string' &&
                  typeof r?.affinity === 'number' &&
                  typeof r?.status === 'string'
              )
              .slice(0, 6)
          : undefined,
        nearbyNpcContext:
          body.nearbyNpcContext &&
          typeof body.nearbyNpcContext.otherNpcName === 'string' &&
          typeof body.nearbyNpcContext.recentTopic === 'string'
            ? {
                otherNpcName: body.nearbyNpcContext.otherNpcName.slice(0, 60),
                recentTopic: body.nearbyNpcContext.recentTopic.slice(0, 80),
                lastLines: String(body.nearbyNpcContext.lastLines ?? '').slice(0, 260),
                wasInterrupted: Boolean(body.nearbyNpcContext.wasInterrupted),
              }
            : null,
        personalGoal:
          body.personalGoal && typeof body.personalGoal.title === 'string'
            ? {
                title: body.personalGoal.title.slice(0, 80),
                secretAgenda: String(body.personalGoal.secretAgenda ?? '').slice(0, 260),
                helpReward: String(body.personalGoal.helpReward ?? '').slice(0, 140),
                sabotageConsequence: String(
                  body.personalGoal.sabotageConsequence ?? ''
                ).slice(0, 160),
                progress: clamp(Math.round(Number(body.personalGoal.progress ?? 0)), 0, 100),
                status:
                  body.personalGoal.status === 'helped' ||
                  body.personalGoal.status === 'sabotaged'
                    ? body.personalGoal.status
                    : 'active',
              }
            : undefined,
        dynamicMoodNote:
          typeof body.dynamicMoodNote === 'string'
            ? body.dynamicMoodNote.slice(0, 160)
            : undefined,
        specialAction: (() => {
          const rawSa = body.specialAction as PlayerSpecialAction | null | undefined;
          if (!rawSa || typeof rawSa !== 'object') return null;
          if (
            rawSa.type === 'bribe_credits' &&
            typeof rawSa.creditsOffered === 'number' &&
            rawSa.creditsOffered > 0
          ) {
            return {
              type: 'bribe_credits',
              creditsOffered: clamp(Math.round(rawSa.creditsOffered), 10, 1000),
            };
          }
          if (
            rawSa.type === 'gift_item' &&
            typeof rawSa.itemId === 'string' &&
            typeof rawSa.itemName === 'string'
          ) {
            return {
              type: 'gift_item',
              itemId: rawSa.itemId,
              itemName: rawSa.itemName.slice(0, 60),
              itemDescription: String(rawSa.itemDescription ?? '').slice(0, 140),
            };
          }
          if (
            rawSa.type === 'present_clue' &&
            typeof rawSa.clueTitle === 'string' &&
            typeof rawSa.clueDetail === 'string'
          ) {
            return {
              type: 'present_clue',
              clueId: String(rawSa.clueId ?? '').slice(0, 60),
              clueTitle: rawSa.clueTitle.slice(0, 100),
              clueDetail: rawSa.clueDetail.slice(0, 240),
              clueSourceNpcName: String(rawSa.clueSourceNpcName ?? 'Unknown').slice(0, 60),
            };
          }
          return null;
        })(),
      };

      const result = await generateNpcTurnWithRetry(sanitizedReq);
      res.json({
        ...result,
        updatedLongTermSummary,
      });
    } catch (error) {
      const err = error as { status?: number; message?: string };
      console.error('[/api/npc/chat] Error:', err?.status ?? 'request/validation failure');
      const formatted = formatApiErrorMessage(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/npc/extract-voice-memory', async (req, res) => {
    try {
      const body = req.body as Partial<VoiceMemoryExtractRequest>;
      if (
        !body ||
        !body.npcId ||
        !(body.npcId in NPC_SYSTEM_BLUEPRINTS) ||
        (typeof body.playerText !== 'string' && typeof body.npcText !== 'string')
      ) {
        res.status(400).json({ error: 'Invalid voice memory extraction request.' });
        return;
      }

      const npcId = body.npcId as NpcId;
      const bp = NPC_SYSTEM_BLUEPRINTS[npcId];
      const ai = getAiClient();
      const modelsToTry = getOrderedModels();
      const existingMemories = Array.isArray(body.memories)
        ? body.memories.filter((m): m is string => typeof m === 'string').slice(-8)
        : [];
      const existingSummary =
        typeof body.longTermSummary === 'string' && body.longTermSummary.trim()
          ? body.longTermSummary.trim().slice(0, 420)
          : '';

      const prompt = [
        `You are analyzing a completed LIVE VOICE dialogue turn between the Player and ${bp.name} (${bp.role}) in Hack City.`,
        `NPC Persona & Secret: ${bp.secretRules}`,
        `World Context: ${body.world?.formattedTime || '01:45 AM'}, ${body.world?.weather || 'Heavy Neon Rain'}, ${body.world?.cityEvent || 'Downtown Bank Heist in Progress'}`,
        `Current Trust: ${clamp(Number(body.currentTrust ?? 30), 0, 100)}%, Current Emotion: ${body.currentEmotion || 'Neutral'}, Secret Already Unlocked: ${body.secretUnlocked ? 'YES' : 'NO'}`,
        existingSummary ? `Earlier Memory Summary: ${existingSummary}` : '',
        `Existing Recent Memories: ${existingMemories.length > 0 ? existingMemories.join(' | ') : 'None'}`,
        '',
        `Player said aloud: "${(body.playerText || '').slice(0, 600)}"`,
        `${bp.name} replied aloud: "${(body.npcText || '').slice(0, 800)}"`,
        '',
        'Extract the resulting NPC emotion, integer trustChange (-10 to +15), at most ONE genuinely new 1-sentence memory fact (or null), any major heist clue explicitly revealed by the NPC (or null), secretRevealed boolean, optional worldAction (zoya: "zoya_follow" | "zoya_stay" | "zoya_distract_cops" | "zoya_chai_heal" | "zoya_dance", marco: "tune_banshee" | "buy_nitro_armor" | "buy_bribe_pass" | "respray_cooldown", elena: "espresso_boost", marcus: "pier9_sting", meera: "medkit_boost", aarav: "drone_scan", or null), and optional street rumorSpread if strongly impressed/angered (or null).',
      ].join('\n');

      const schema = {
        type: Type.OBJECT,
        properties: {
          emotion: { type: Type.STRING, enum: VALID_EMOTIONS },
          trustChange: { type: Type.INTEGER },
          newMemoryFact: { type: Type.STRING, nullable: true },
          discoveredClue: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              title: { type: Type.STRING },
              detail: { type: Type.STRING },
            },
            required: ['title', 'detail'],
          },
          secretRevealed: { type: Type.BOOLEAN },
          worldAction: {
            type: Type.STRING,
            nullable: true,
            enum: [
              'tune_banshee',
              'buy_nitro_armor',
              'buy_bribe_pass',
              'respray_cooldown',
              'espresso_boost',
              'pier9_sting',
              'medkit_boost',
              'drone_scan',
              'zoya_follow',
              'zoya_stay',
              'zoya_distract_cops',
              'zoya_chai_heal',
              'zoya_dance',
              'casino_lucky_payout',
              'netrunner_jam_cops',
              'wok_feast_heal',
              'cinema_hype_reel',
              'vip_heist_dossier',
              'harbor_smuggler_flare',
              'office_tax_refund',
            ],
          },
          rumorSpread: { type: Type.STRING, nullable: true },
        },
        required: [
          'emotion',
          'trustChange',
          'newMemoryFact',
          'discoveredClue',
          'secretRevealed',
          'worldAction',
          'rumorSpread',
        ],
      };

      const allowedActionsByNpc: Record<NpcId, NpcWorldAction[]> = {
        zoya: [
          'zoya_follow',
          'zoya_stay',
          'zoya_distract_cops',
          'zoya_chai_heal',
          'zoya_dance',
        ],
        marco: [
          'tune_banshee',
          'buy_nitro_armor',
          'buy_bribe_pass',
          'respray_cooldown',
        ],
        elena: ['espresso_boost'],
        marcus: ['pier9_sting'],
        meera: ['medkit_boost'],
        aarav: ['drone_scan'],
        rohan: ['casino_lucky_payout'],
        nisha: ['netrunner_jam_cops'],
        kabir: ['wok_feast_heal'],
        maya: ['cinema_hype_reel'],
        devika: ['vip_heist_dossier'],
        tariq: ['harbor_smuggler_flare'],
        sid: ['office_tax_refund'],
      };

      let lastErr: unknown;
      for (const model of modelsToTry) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: schema,
            },
          });
          const parsed = JSON.parse(
            normalizePoliceBrandingText((response.text ?? '{}').trim())
          ) as Partial<VoiceMemoryExtractResponse>;

          const emotion: NpcEmotion = VALID_EMOTIONS.includes(
            parsed.emotion as NpcEmotion
          )
            ? (parsed.emotion as NpcEmotion)
            : (body.currentEmotion as NpcEmotion) || 'Neutral';
          const trustChange = clamp(
            Math.round(Number(parsed.trustChange ?? 0)),
            -10,
            15
          );
          const newMemoryFact =
            typeof parsed.newMemoryFact === 'string' &&
            parsed.newMemoryFact.trim().length > 0 &&
            parsed.newMemoryFact.trim().toLowerCase() !== 'null'
              ? parsed.newMemoryFact.trim()
              : null;
          const discoveredClue =
            parsed.discoveredClue &&
            typeof parsed.discoveredClue.title === 'string' &&
            typeof parsed.discoveredClue.detail === 'string' &&
            parsed.discoveredClue.title.trim().length > 0
              ? {
                  title: parsed.discoveredClue.title.trim(),
                  detail: parsed.discoveredClue.detail.trim(),
                }
              : null;
          const worldAction: NpcWorldAction =
            parsed.worldAction &&
            allowedActionsByNpc[npcId].includes(parsed.worldAction)
              ? parsed.worldAction
              : null;
          const rumorSpread =
            typeof parsed.rumorSpread === 'string' &&
            parsed.rumorSpread.trim().length > 0 &&
            parsed.rumorSpread.trim().toLowerCase() !== 'null'
              ? parsed.rumorSpread.trim()
              : null;

          const out: VoiceMemoryExtractResponse = {
            emotion,
            trustChange,
            newMemoryFact,
            discoveredClue,
            secretRevealed: Boolean(parsed.secretRevealed) || Boolean(discoveredClue),
            worldAction,
            rumorSpread,
          };
          res.json(out);
          return;
        } catch (err) {
          lastErr = err;
          const status = (err as { status?: number })?.status;
          if (status === 429 && isDailyQuotaExhausted(err)) {
            modelQuotaCooldownUntil.set(model, Date.now() + 5 * 60 * 1000);
          }
        }
      }
      throw lastErr;
    } catch (error) {
      const formatted = formatApiErrorMessage(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/npc/autonomous-banter', async (req, res) => {
    try {
      const body = req.body as Partial<AutonomousBanterRequest>;
      if (
        !body ||
        !body.fromNpcId ||
        !body.toNpcId ||
        body.fromNpcId === body.toNpcId ||
        !(body.fromNpcId in NPC_SYSTEM_BLUEPRINTS) ||
        !(body.toNpcId in NPC_SYSTEM_BLUEPRINTS)
      ) {
        res.status(400).json({ error: 'Invalid autonomous banter request.' });
        return;
      }

      const bpA = NPC_SYSTEM_BLUEPRINTS[body.fromNpcId as NpcId];
      const bpB = NPC_SYSTEM_BLUEPRINTS[body.toNpcId as NpcId];
      const ai = getAiClient();
      const modelsToTry = getOrderedModels();

      const prompt = [
        `Generate a brief, gritty, in-character 2-line off-screen radio/street exchange between two Hack City NPCs:`,
        `- Speaker A: ${bpA.name} (${bpA.role} at ${bpA.location}, trusts player ${clamp(Number(body.fromTrust ?? 30), 0, 100)}%)`,
        `- Speaker B: ${bpB.name} (${bpB.role} at ${bpB.location}, trusts player ${clamp(Number(body.toTrust ?? 30), 0, 100)}%)`,
        `- World: ${body.world?.formattedTime || '01:45 AM'} (${body.world?.dayNightPhase || 'Deep Midnight'}), ${body.world?.weather || 'Heavy Neon Rain'}, ${body.world?.cityEvent || 'Downtown Bank Heist in Progress'}`,
        `- Player City Reputation: ${clamp(Number(body.cityReputation ?? 0), -100, 100)}`,
        `- Recent Street Rumors: ${Array.isArray(body.recentRumors) && body.recentRumors.length > 0 ? body.recentRumors.join(' | ') : 'None yet'}`,
        `- Recent Player Sightings: ${Array.isArray(body.recentObservations) && body.recentObservations.length > 0 ? body.recentObservations.join(' | ') : 'Player roaming the neon streets'}`,
        `- Uncovered Clues: ${Array.isArray(body.knownClues) && body.knownClues.length > 0 ? body.knownClues.join(' | ') : 'None yet'}`,
        '',
        'Write one punchy line for Speaker A (max 16 words) and one punchy reply for Speaker B (max 16 words) reacting to the player, rumors, or tonight\'s heist. Keep it vivid and authentic.',
      ].join('\n');

      const schema = {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING, description: 'Short 3-5 word topic label.' },
          lineA: { type: Type.STRING, description: 'Punchy spoken line by Speaker A.' },
          lineB: { type: Type.STRING, description: 'Punchy spoken reply by Speaker B.' },
        },
        required: ['topic', 'lineA', 'lineB'],
      };

      let lastErr: unknown;
      for (const model of modelsToTry) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: schema,
            },
          });
          const parsed = JSON.parse(
            normalizePoliceBrandingText((response.text ?? '{}').trim())
          ) as Partial<AutonomousBanterResponse>;
          const out: AutonomousBanterResponse = {
            topic:
              typeof parsed.topic === 'string' && parsed.topic.trim()
                ? parsed.topic.trim().slice(0, 60)
                : 'Street Chatter',
            lineA:
              typeof parsed.lineA === 'string' && parsed.lineA.trim()
                ? parsed.lineA.trim().slice(0, 150)
                : 'Keep your head down tonight.',
            lineB:
              typeof parsed.lineB === 'string' && parsed.lineB.trim()
                ? parsed.lineB.trim().slice(0, 150)
                : 'Way ahead of you.',
          };
          res.json(out);
          return;
        } catch (err) {
          lastErr = err;
          const status = (err as { status?: number })?.status;
          if (status === 429 && isDailyQuotaExhausted(err)) {
            modelQuotaCooldownUntil.set(model, Date.now() + 5 * 60 * 1000);
          }
        }
      }
      throw lastErr;
    } catch (error) {
      const formatted = formatApiErrorMessage(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/npc/live-encounter', async (req, res) => {
    try {
      const body = req.body as Partial<NpcLiveEncounterRequest>;
      if (
        !body ||
        !body.npcAId ||
        !body.npcBId ||
        body.npcAId === body.npcBId ||
        !(body.npcAId in NPC_SYSTEM_BLUEPRINTS) ||
        !(body.npcBId in NPC_SYSTEM_BLUEPRINTS)
      ) {
        res.status(400).json({ error: 'Invalid live encounter request.' });
        return;
      }

      const npcAId = body.npcAId as NpcId;
      const npcBId = body.npcBId as NpcId;
      const bpA = NPC_SYSTEM_BLUEPRINTS[npcAId];
      const bpB = NPC_SYSTEM_BLUEPRINTS[npcBId];
      const ai = getAiClient();
      const modelsToTry = getOrderedModels();

      const validEmotions: NpcEmotion[] = [
        'Neutral',
        'Friendly',
        'Suspicious',
        'Angry',
        'Panicked',
      ];

      const pairAffinity = clamp(Number(body.pairAffinity ?? 20), -100, 100);
      const aMemories = (body.npcAState?.memories ?? []).slice(-4);
      const bMemories = (body.npcBState?.memories ?? []).slice(-4);
      const aClaims = (body.npcAState?.claimsToldByPlayer ?? []).slice(-4);
      const bClaims = (body.npcBState?.claimsToldByPlayer ?? []).slice(-4);
      const langNote =
        body.preferredLang === 'hi-IN'
          ? 'Use natural, vivid conversational Hindi (Devanagari script) matching each character’s Indian street/noir/caring/child voice.'
          : 'Use crisp, vivid conversational English with natural Indian urban flavor.';

      const prompt = [
        `Two Hack City NPCs just PHYSICALLY MET FACE-TO-FACE on the street at "${body.locationLabel || 'Vice Strip'}":`,
        `- Character A: ${bpA.name} (${bpA.role}). Current trust in player: ${clamp(Number(body.npcAState?.trust ?? 40), 0, 100)}%, emotion: ${body.npcAState?.emotion || 'Neutral'}, goal: ${body.npcAState?.activeGoal || bpA.hiddenGoal}.`,
        `  What A knows about the player: ${aMemories.length > 0 ? aMemories.join(' | ') : 'Nothing specific yet.'}`,
        `  Claims the player personally told A: ${aClaims.length > 0 ? aClaims.join(' | ') : 'None yet.'}`,
        `- Character B: ${bpB.name} (${bpB.role}). Current trust in player: ${clamp(Number(body.npcBState?.trust ?? 40), 0, 100)}%, emotion: ${body.npcBState?.emotion || 'Neutral'}, goal: ${body.npcBState?.activeGoal || bpB.hiddenGoal}.`,
        `  What B knows about the player: ${bMemories.length > 0 ? bMemories.join(' | ') : 'Nothing specific yet.'}`,
        `  Claims the player personally told B: ${bClaims.length > 0 ? bClaims.join(' | ') : 'None yet.'}`,
        `- Their relationship with EACH OTHER: affinity ${pairAffinity} (-100 hostile rivals to +100 close allies).`,
        `- World: ${body.world?.formattedTime || '01:45 AM'} (${body.world?.dayNightPhase || 'Deep Midnight'}), ${body.world?.weather || 'Heavy Neon Rain'}, ${body.world?.cityEvent || 'Downtown Bank Heist in Progress'}.`,
        `- Player Status: City Reputation ${clamp(Number(body.cityReputation ?? 0), -100, 100)}, Police Wanted Stars: ${clamp(Number(body.playerWantedLevel ?? 0), 0, 5)}, Player Standing Nearby Eavesdropping: ${body.playerNearby ? 'YES (lower voices or glance at them!)' : 'NO'}.`,
        `- Recent Rumors: ${Array.isArray(body.recentRumors) && body.recentRumors.length > 0 ? body.recentRumors.join(' | ') : 'None yet.'}`,
        `- Recent Street Sightings: ${Array.isArray(body.recentObservations) && body.recentObservations.length > 0 ? body.recentObservations.join(' | ') : 'Quiet streets.'}`,
        `- Uncovered Clues: ${Array.isArray(body.knownClues) && body.knownClues.length > 0 ? body.knownClues.join(' | ') : 'None yet.'}`,
        '',
        'Direct a short, realistic 3-line face-to-face street conversation (A speaks -> B replies -> A reacts).',
        `- ${langNote}`,
        '- Each spoken line MUST be punchy and under 16 words so it reads cleanly in a floating 3D speech bubble.',
        '- CROSS-NPC FACT-CHECKING (CRITICAL): Compare what the player told A against what the player told B (and their memories). If the player gave conflicting stories, played both sides, or lied to one of them, have A and B expose the contradiction in their lines, set "contradictionExposed" to a crisp 1-sentence summary of the double-cross caught (max 18 words), and drop trustShiftForA & trustShiftForB (-6 to -8). Otherwise set "contradictionExposed" to null.',
        '- MEMORY TRANSFER: If B knows something important about the player (crimes, clues, trust) that A did not know yet, set "sharedMemoryForA" to a crisp 1-sentence memory A just learned from B (max 16 words), else null. Same for "sharedMemoryForB".',
        '- If one warns the other about the player (or vouches for them), reflect that in trustShiftForA / trustShiftForB (-8 to +8) and emotionA / emotionB.',
        '- Set affinityDelta (-10 to +10) for how this meeting changed A and B’s relationship with each other.',
      ].join('\n');

      const schema = {
        type: Type.OBJECT,
        properties: {
          topic: { type: Type.STRING, description: 'Short 3-5 word meeting topic.' },
          lineA: { type: Type.STRING, description: 'Opening spoken line by Character A (<=16 words).' },
          lineB: { type: Type.STRING, description: 'Direct reply by Character B (<=16 words).' },
          lineC: { type: Type.STRING, description: 'Brief reaction/parting line by Character A (<=16 words).' },
          sharedMemoryForA: {
            type: Type.STRING,
            nullable: true,
            description: 'One-sentence fact Character A just learned from Character B about the player or heist, else null.',
          },
          sharedMemoryForB: {
            type: Type.STRING,
            nullable: true,
            description: 'One-sentence fact Character B just learned from Character A about the player or heist, else null.',
          },
          contradictionExposed: {
            type: Type.STRING,
            nullable: true,
            description: 'One-sentence summary ONLY if A and B caught the player telling conflicting stories to each of them, else null.',
          },
          emotionA: { type: Type.STRING, enum: validEmotions },
          emotionB: { type: Type.STRING, enum: validEmotions },
          trustShiftForA: { type: Type.INTEGER, description: 'Shift to A trust in player (-8 to +8).' },
          trustShiftForB: { type: Type.INTEGER, description: 'Shift to B trust in player (-8 to +8).' },
          affinityDelta: { type: Type.INTEGER, description: 'Change in A-B relationship affinity (-10 to +10).' },
        },
        required: [
          'topic',
          'lineA',
          'lineB',
          'lineC',
          'sharedMemoryForA',
          'sharedMemoryForB',
          'contradictionExposed',
          'emotionA',
          'emotionB',
          'trustShiftForA',
          'trustShiftForB',
          'affinityDelta',
        ],
      };

      let lastErr: unknown;
      for (const model of modelsToTry) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: schema,
            },
          });
          const parsed = JSON.parse(
            normalizePoliceBrandingText((response.text ?? '{}').trim())
          ) as Partial<NpcLiveEncounterResponse>;

          const cleanMem = (val: unknown): string | null =>
            typeof val === 'string' &&
            val.trim().length > 4 &&
            val.trim().toLowerCase() !== 'null'
              ? val.trim().slice(0, 150)
              : null;

          const out: NpcLiveEncounterResponse = {
            topic:
              typeof parsed.topic === 'string' && parsed.topic.trim()
                ? parsed.topic.trim().slice(0, 60)
                : 'Street Catch-Up',
            lineA:
              typeof parsed.lineA === 'string' && parsed.lineA.trim()
                ? parsed.lineA.trim().slice(0, 140)
                : 'Quiet night on your end, or more trouble?',
            lineB:
              typeof parsed.lineB === 'string' && parsed.lineB.trim()
                ? parsed.lineB.trim().slice(0, 140)
                : 'Hardly quiet with sirens all over downtown.',
            lineC:
              typeof parsed.lineC === 'string' && parsed.lineC.trim()
                ? parsed.lineC.trim().slice(0, 140)
                : 'Stay sharp out here—we will talk again soon.',
            sharedMemoryForA: cleanMem(parsed.sharedMemoryForA),
            sharedMemoryForB: cleanMem(parsed.sharedMemoryForB),
            contradictionExposed: cleanMem(parsed.contradictionExposed),
            emotionA: validEmotions.includes(parsed.emotionA as NpcEmotion)
              ? (parsed.emotionA as NpcEmotion)
              : (body.npcAState?.emotion ?? 'Neutral'),
            emotionB: validEmotions.includes(parsed.emotionB as NpcEmotion)
              ? (parsed.emotionB as NpcEmotion)
              : (body.npcBState?.emotion ?? 'Neutral'),
            trustShiftForA: clamp(Math.round(Number(parsed.trustShiftForA ?? 0)), -8, 8),
            trustShiftForB: clamp(Math.round(Number(parsed.trustShiftForB ?? 0)), -8, 8),
            affinityDelta: clamp(Math.round(Number(parsed.affinityDelta ?? 2)), -10, 10),
          };
          res.json(out);
          return;
        } catch (err) {
          lastErr = err;
          const status = (err as { status?: number })?.status;
          if (status === 429 && isDailyQuotaExhausted(err)) {
            modelQuotaCooldownUntil.set(model, Date.now() + 5 * 60 * 1000);
          }
        }
      }
      throw lastErr;
    } catch (error) {
      const formatted = formatApiErrorMessage(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/npc/group-chat', async (req, res) => {
    try {
      const body = req.body as Partial<GroupChatRequest>;
      if (
        !body ||
        !body.primaryNpcId ||
        !body.partnerNpcId ||
        body.primaryNpcId === body.partnerNpcId ||
        !(body.primaryNpcId in NPC_SYSTEM_BLUEPRINTS) ||
        !(body.partnerNpcId in NPC_SYSTEM_BLUEPRINTS) ||
        typeof body.playerMessage !== 'string' ||
        !body.playerMessage.trim()
      ) {
        res.status(400).json({ error: 'Invalid multi-NPC group chat request.' });
        return;
      }

      const idA = body.primaryNpcId as NpcId;
      const idB = body.partnerNpcId as NpcId;
      const bpA = NPC_SYSTEM_BLUEPRINTS[idA];
      const bpB = NPC_SYSTEM_BLUEPRINTS[idB];
      const ai = getAiClient();
      const modelsToTry = getOrderedModels();

      const pairAffinity = clamp(Number(body.pairAffinity ?? 20), -100, 100);
      const historyLines = Array.isArray(body.recentHistory)
        ? body.recentHistory
            .slice(-6)
            .map((h) => `${h.sender}: ${h.text}`)
            .join('\n')
        : '';
      const cluesText = Array.isArray(body.knownClues) && body.knownClues.length > 0
        ? body.knownClues.slice(-6).map((c) => `${c.title}: ${c.detail}`).join(' | ')
        : 'None yet.';

      const prompt = [
        'You are directing a live 3-WAY GROUP CONVERSATION / CONFRONTATION in Hack City between the Player and TWO distinct AI NPCs standing together right now.',
        '',
        `CHARACTER A (Primary): ${bpA.name} (${bpA.role})`,
        `- Persona: ${bpA.persona}`,
        `- Trust in player: ${clamp(Number(body.primaryState?.trust ?? 40), 0, 100)}%, Emotion: ${body.primaryState?.emotion || 'Neutral'}`,
        `- Personal Secret Agenda: ${body.primaryState?.personalGoalTitle || bpA.hiddenGoal}`,
        `- What A remembers about player: ${(body.primaryState?.memories ?? []).slice(-4).join(' | ') || 'None yet.'}`,
        `- Claims player previously told A: ${(body.primaryState?.claimsTold ?? []).slice(-4).join(' | ') || 'None yet.'}`,
        '',
        `CHARACTER B (Co-Speaker): ${bpB.name} (${bpB.role})`,
        `- Persona: ${bpB.persona}`,
        `- Trust in player: ${clamp(Number(body.partnerState?.trust ?? 40), 0, 100)}%, Emotion: ${body.partnerState?.emotion || 'Neutral'}`,
        `- Personal Secret Agenda: ${body.partnerState?.personalGoalTitle || bpB.hiddenGoal}`,
        `- What B remembers about player: ${(body.partnerState?.memories ?? []).slice(-4).join(' | ') || 'None yet.'}`,
        `- Claims player previously told B: ${(body.partnerState?.claimsTold ?? []).slice(-4).join(' | ') || 'None yet.'}`,
        '',
        `WORLD & SOCIAL CONTEXT:`,
        `- Time/Weather/Event: ${body.world?.formattedTime || '01:45 AM'}, ${body.world?.weather || 'Heavy Neon Rain'}, ${body.world?.cityEvent || 'Downtown Bank Heist in Progress'}`,
        ...(body.world?.recentWeatherChange
          ? [`- RECENT WEATHER SHIFT BOTH NPCS JUST NOTICED: ${body.world.recentWeatherChange}`]
          : []),
        `- Relationship between A and B: affinity ${pairAffinity} (-100 rivals to +100 allies)`,
        `- City Reputation: ${clamp(Number(body.cityReputation ?? 0), -100, 100)}`,
        `- Known Heist Clues: ${cluesText}`,
        historyLines ? `\nRecent thread:\n${historyLines}` : '',
        '',
        `PLAYER JUST SAID TO BOTH OF THEM:`,
        `"${body.playerMessage.trim().slice(0, 800)}"`,
        '',
        'DIRECTING RULES:',
        '- Match the player language automatically: if the player wrote Hindi or Hinglish, BOTH replyA and replyB MUST be in authentic spoken Hindi (Devanagari) and replyLang = "hi-IN"; otherwise natural English and replyLang = "en-US".',
        '- replyA (1-3 vivid sentences): Character A responds directly to the player AND glances at or references Character B.',
        '- replyB (1-3 vivid sentences): Character B interrupts, reacts to what Character A just said, backs up the player, challenges Character A, OR exposes a lie if the player told A and B conflicting stories!',
        '- If the player was caught contradicting themselves across A and B, set "lieExposed" to a crisp 1-sentence summary of the lie exposed on the spot (and drop trust); otherwise null.',
      ].join('\n');

      const schema = {
        type: Type.OBJECT,
        properties: {
          replyA: { type: Type.STRING, description: 'Spoken response from Character A (1-3 vivid sentences).' },
          replyB: { type: Type.STRING, description: 'Spoken interruption/reaction from Character B (1-3 vivid sentences).' },
          replyLang: { type: Type.STRING, enum: ['en-US', 'hi-IN'] },
          emotionA: { type: Type.STRING, enum: VALID_EMOTIONS },
          emotionB: { type: Type.STRING, enum: VALID_EMOTIONS },
          trustChangeA: { type: Type.INTEGER, description: 'Trust change for Character A (-10 to +12).' },
          trustChangeB: { type: Type.INTEGER, description: 'Trust change for Character B (-10 to +12).' },
          pairAffinityDelta: { type: Type.INTEGER, description: 'How this moment shifted A and B bond (-10 to +10).' },
          lieExposed: {
            type: Type.STRING,
            nullable: true,
            description: 'One-sentence summary if a contradiction or lie was exposed during the 3-way chat, else null.',
          },
          newMemoryForA: { type: Type.STRING, nullable: true },
          newMemoryForB: { type: Type.STRING, nullable: true },
          reputationDelta: { type: Type.INTEGER, description: 'City reputation delta (-8 to +8).' },
        },
        required: [
          'replyA',
          'replyB',
          'replyLang',
          'emotionA',
          'emotionB',
          'trustChangeA',
          'trustChangeB',
          'pairAffinityDelta',
          'lieExposed',
          'newMemoryForA',
          'newMemoryForB',
          'reputationDelta',
        ],
      };

      let lastErr: unknown;
      for (const model of modelsToTry) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: schema,
            },
          });
          const parsed = JSON.parse(
            normalizePoliceBrandingText((response.text ?? '{}').trim())
          ) as Partial<GroupChatResponse>;
          const clean = (v: unknown) =>
            typeof v === 'string' && v.trim().length > 3 && v.trim().toLowerCase() !== 'null'
              ? v.trim().slice(0, 160)
              : null;
          const replyA =
            typeof parsed.replyA === 'string' && parsed.replyA.trim()
              ? parsed.replyA.trim().slice(0, 420)
              : 'Hold on—let’s hear what both of us think about that.';
          const replyB =
            typeof parsed.replyB === 'string' && parsed.replyB.trim()
              ? parsed.replyB.trim().slice(0, 420)
              : 'Wait a second, I’m not buying that so fast.';
          const hasDevanagari = /[\u0900-\u097F]/.test(`${replyA} ${replyB}`);
          const out: GroupChatResponse = {
            replyA,
            replyB,
            replyLang: parsed.replyLang === 'hi-IN' || hasDevanagari ? 'hi-IN' : 'en-US',
            emotionA: VALID_EMOTIONS.includes(parsed.emotionA as NpcEmotion)
              ? (parsed.emotionA as NpcEmotion)
              : (body.primaryState?.emotion ?? 'Neutral'),
            emotionB: VALID_EMOTIONS.includes(parsed.emotionB as NpcEmotion)
              ? (parsed.emotionB as NpcEmotion)
              : (body.partnerState?.emotion ?? 'Neutral'),
            trustChangeA: clamp(Math.round(Number(parsed.trustChangeA ?? 0)), -10, 12),
            trustChangeB: clamp(Math.round(Number(parsed.trustChangeB ?? 0)), -10, 12),
            pairAffinityDelta: clamp(Math.round(Number(parsed.pairAffinityDelta ?? 0)), -10, 10),
            lieExposed: clean(parsed.lieExposed),
            newMemoryForA: clean(parsed.newMemoryForA),
            newMemoryForB: clean(parsed.newMemoryForB),
            reputationDelta: clamp(Math.round(Number(parsed.reputationDelta ?? 0)), -8, 8),
          };
          res.json(out);
          return;
        } catch (err) {
          lastErr = err;
          const status = (err as { status?: number })?.status;
          if (status === 429 && isDailyQuotaExhausted(err)) {
            modelQuotaCooldownUntil.set(model, Date.now() + 5 * 60 * 1000);
          }
        }
      }
      throw lastErr;
    } catch (error) {
      const formatted = formatApiErrorMessage(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/chronicle/generate', async (req, res) => {
    try {
      const body = req.body as Partial<ChronicleRequest>;
      if (
        !body ||
        (body.outcome !== 'vault_victory' && body.outcome !== 'busted_five_stars')
      ) {
        res.status(400).json({ error: 'Invalid chronicle request payload.' });
        return;
      }

      const ai = getAiClient();
      const modelsToTry = getOrderedModels();

      const standingsSummary = Array.isArray(body.npcStandings)
        ? body.npcStandings
            .map(
              (n) =>
                `- ${n.name} (${n.role}): Trust ${clamp(Number(n.trust ?? 0), 0, 100)}%, Mood ${n.emotion}, Secret ${n.secretUnlocked ? 'Revealed' : 'Kept'}${n.topMemory ? ` | Key memory: "${n.topMemory}"` : ''}`
            )
            .join('\n')
        : 'No recorded NPC dossiers.';

      const outcomeContext =
        body.outcome === 'vault_victory'
          ? 'OUTCOME: VICTORY — The player successfully pulled off the "Downtown Vault Finale" at Vice City Bank Plaza, walking away as a midnight legend of Hack City.'
          : 'OUTCOME: CAPTURED AT 5 STARS — After reaching a maximum 5-Star HCPD manhunt, patrol cruisers and choppers cornered and busted the player, locking them behind maximum-security iron bars.';

      const prompt = [
        'You are the Editor-in-Chief of "The Hack City Chronicle", a sharp, atmospheric noir metro broadsheet.',
        'Write a personalized special-edition front-page newspaper article chronicling the player’s entire run across Hack City.',
        '',
        outcomeContext,
        `- Final Wallet: ${Number(body.credits ?? 0)} Credits (₡)`,
        `- City Reputation: ${clamp(Number(body.cityReputation ?? 0), -100, 100)} (-100 Infamous Outlaw to +100 Beloved Folk Hero)`,
        `- Contracts / Quests Completed: ${Number(body.questsCompleted ?? 0)}${Array.isArray(body.completedQuestTitles) && body.completedQuestTitles.length > 0 ? ` (${body.completedQuestTitles.slice(-5).join(', ')})` : ''}`,
        `- Harbor Pier 9 Bank Heist Sting: ${body.pier9Arrested ? 'Player helped Inspector Arjun bust the getaway crew at Pier 9' : 'Unresolved / left to the shadows'}`,
        `- Uncovered Clues: ${Array.isArray(body.cluesUncovered) && body.cluesUncovered.length > 0 ? body.cluesUncovered.slice(-6).join(' | ') : 'Minimal paper trail left behind'}`,
        `- Final City Conditions: ${body.cityTime || '02:30 AM'}, ${body.weather || 'Heavy Neon Rain'}, Final Wanted Level: ${clamp(Number(body.wantedLevelAtEnd ?? 0), 0, 5)} Stars`,
        `- Street Rumors Circulating: ${Array.isArray(body.recentRumors) && body.recentRumors.length > 0 ? body.recentRumors.slice(-4).join(' | ') : 'Whispers along Vice Strip'}`,
        '',
        'KEY CHARACTER ALLIANCES & RIVALRIES:',
        standingsSummary,
        '',
        'EDITORIAL GUIDELINES:',
        '- Reflect the player’s actual reputation, credits, quests, and alliances accurately (e.g., high reputation reads like a midnight folk hero; negative reputation reads like a ruthless phantom kingpin; 5-star bust reads like a dramatic manhunt takedown).',
        '- Mention 2-3 of the real Hack City characters by name (e.g. Zoya, Vikram, Ananya, Inspector Arjun, Dr. Meera, Aarav) naturally in the story and in npcFates.',
        '- Keep leadStory to exactly 2 crisp, vivid journalistic paragraphs (55-80 words each).',
        '- Keep epilogueQuote to 1 punchy quote (max 24 words) attributed to either the player’s closest ally or sharpest rival.',
        '- Include 4 entries in npcFates with crisp 1-sentence reactions (max 20 words each).',
      ].join('\n');

      const schema = {
        type: Type.OBJECT,
        properties: {
          editionTag: {
            type: Type.STRING,
            description: 'Short newspaper edition banner such as "MIDNIGHT SPECIAL EDITION".',
          },
          headline: {
            type: Type.STRING,
            description: 'Punchy front-page broadsheet headline (6-12 words).',
          },
          subheadline: {
            type: Type.STRING,
            description: 'Concise editorial deck sentence (12-22 words).',
          },
          cityVerdictTitle: {
            type: Type.STRING,
            description: 'Short 2-4 word legacy title earned by the player (e.g., "The Velvet Phantom", "Vice Strip Legend", "Five-Star Fugitive").',
          },
          leadStory: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exactly 2 vivid broadsheet paragraphs covering the finale and the player’s choices.',
          },
          epilogueQuote: {
            type: Type.STRING,
            description: 'One memorable direct quote from a Hack City character reacting to the player.',
          },
          quoteSpeaker: {
            type: Type.STRING,
            description: 'Name of the character quoted.',
          },
          quoteRole: {
            type: Type.STRING,
            description: 'Role/title of the character quoted.',
          },
          npcFates: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                npcName: { type: Type.STRING },
                role: { type: Type.STRING },
                verdict: {
                  type: Type.STRING,
                  description: 'One concise sentence on how this character remembers the player.',
                },
              },
              required: ['npcName', 'role', 'verdict'],
            },
            description: '4 short character fate lines.',
          },
        },
        required: [
          'editionTag',
          'headline',
          'subheadline',
          'cityVerdictTitle',
          'leadStory',
          'epilogueQuote',
          'quoteSpeaker',
          'quoteRole',
          'npcFates',
        ],
      };

      let lastErr: unknown;
      for (const model of modelsToTry) {
        try {
          const response = await ai.models.generateContent({
            model,
            contents: prompt,
            config: {
              ...(model === 'gemini-4-hydrogen'
                ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
                : {}),
              responseMimeType: 'application/json',
              responseSchema: schema,
            },
          });
          const parsed = JSON.parse(
            normalizePoliceBrandingText((response.text ?? '{}').trim())
          ) as Partial<ChronicleEdition>;

          const leadStory =
            Array.isArray(parsed.leadStory) && parsed.leadStory.length > 0
              ? parsed.leadStory
                  .filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
                  .slice(0, 3)
              : [
                  'Neon rain washed over Vice Strip as witnesses pieced together the final chapter of tonight’s citywide saga.',
                ];

          const npcFates = Array.isArray(parsed.npcFates)
            ? parsed.npcFates
                .filter(
                  (f): f is { npcName: string; role: string; verdict: string } =>
                    Boolean(f && typeof f.npcName === 'string' && typeof f.verdict === 'string')
                )
                .slice(0, 4)
            : [];

          const out: ChronicleEdition = {
            editionTag:
              typeof parsed.editionTag === 'string' && parsed.editionTag.trim()
                ? parsed.editionTag.trim().slice(0, 60)
                : 'SPECIAL MIDNIGHT EDITION',
            headline:
              typeof parsed.headline === 'string' && parsed.headline.trim()
                ? parsed.headline.trim().slice(0, 120)
                : body.outcome === 'vault_victory'
                  ? 'Downtown Vault Breached as Midnight Legend Vanishes Into the Rain'
                  : 'Five-Star Manhunt Ends Behind Iron Bars at HCPD Lockup',
            subheadline:
              typeof parsed.subheadline === 'string' && parsed.subheadline.trim()
                ? parsed.subheadline.trim().slice(0, 200)
                : 'Citizens across Hack City weigh the aftermath of a night that reshaped Vice Strip.',
            cityVerdictTitle:
              typeof parsed.cityVerdictTitle === 'string' && parsed.cityVerdictTitle.trim()
                ? parsed.cityVerdictTitle.trim().slice(0, 50)
                : body.outcome === 'vault_victory'
                  ? 'Vault Mastermind'
                  : 'Five-Star Fugitive',
            leadStory,
            epilogueQuote:
              typeof parsed.epilogueQuote === 'string' && parsed.epilogueQuote.trim()
                ? parsed.epilogueQuote.trim().slice(0, 220)
                : 'Hack City never forgets someone who drives that fast through midnight rain.',
            quoteSpeaker:
              typeof parsed.quoteSpeaker === 'string' && parsed.quoteSpeaker.trim()
                ? parsed.quoteSpeaker.trim().slice(0, 60)
                : 'Vikram "Vicks" Rao',
            quoteRole:
              typeof parsed.quoteRole === 'string' && parsed.quoteRole.trim()
                ? parsed.quoteRole.trim().slice(0, 60)
                : 'Street Mechanic',
            npcFates,
          };

          res.json(out);
          return;
        } catch (err) {
          lastErr = err;
          const status = (err as { status?: number })?.status;
          if (status === 429 && isDailyQuotaExhausted(err)) {
            modelQuotaCooldownUntil.set(model, Date.now() + 5 * 60 * 1000);
          }
        }
      }
      throw lastErr;
    } catch (error) {
      const formatted = formatApiErrorMessage(error);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.use('/api', (_req, res) => res.status(404).json({error: 'Unknown game API endpoint.'}));

  if (process.env.NODE_ENV !== 'production' && !process.argv.includes('--production')) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });
  const livePaths = new Set([
    '/ws/live-voice',
    '/ws/live-transcribe',
    '/ws/live-translate',
  ]);

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '/', 'http://localhost').pathname;
    if (livePaths.has(pathname)) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        handleLiveWebSocket(pathname, ws);
      });
    }
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Hack City NPC server running at http://localhost:${PORT}`);
  });
}

startServer();
