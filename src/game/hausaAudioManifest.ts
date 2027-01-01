/**
 * Phase 3 Hausa Audio Asset Manifest for Kano Run: The Hustle of Life.
 * Maps every authentic Kano voice line and environmental audio clip to its
 * expected prerecorded human audio path under /public/audio/.
 *
 * NOTE: No fake/robotic TTS placeholders are bundled. When a recording file
 * is missing, the voice engine plays silently with timed subtitles and reports
 * the clip ID in getMissingRecordingChecklist() so human recordings can be dropped in.
 */

export type CharacterVoiceRole =
  | 'DRIVER'
  | 'PASSENGER'
  | 'PEDESTRIAN'
  | 'TRADER'
  | 'MECHANIC'
  | 'NARRATOR';

export const VOICE_PRIORITY = {
  AMBIENCE: 1,
  STREET: 2,
  PASSENGER: 3,
  INTERACTION: 4,
  MISSION: 5,
} as const;

export type VoicePriority = (typeof VOICE_PRIORITY)[keyof typeof VOICE_PRIORITY];

export interface HausaAudioEntry {
  id: string;
  characterId: string;
  role: CharacterVoiceRole;
  hausa: string;
  english: string;
  audioPath: string;
  durationSec: number;
  priority: VoicePriority;
  context: 'loading' | 'pickup' | 'dropoff' | 'market' | 'traffic' | 'mechanic' | 'greeting' | 'mission';
}

export interface AmbientAudioEntry {
  id: string;
  label: string;
  audioPath: string;
  category: 'ambience' | 'vehicles';
  loop: boolean;
  defaultGain: number;
}

export const HAUSA_AUDIO_MANIFEST: HausaAudioEntry[] = [
  // Featured loading & morning hustle sequence
  {
    id: 'drv_sannu_ina_za_ka',
    characterId: 'driver_aminu',
    role: 'DRIVER',
    hausa: 'Sannu! Ina za ka?',
    english: 'Hello! Where are you going?',
    audioPath: '/audio/voices/driver/drv_sannu_ina_za_ka.mp3',
    durationSec: 2.1,
    priority: VOICE_PRIORITY.INTERACTION,
    context: 'loading',
  },
  {
    id: 'pax_sabon_gari',
    characterId: 'pax_yusuf',
    role: 'PASSENGER',
    hausa: 'Zan je Sabon Gari.',
    english: "I'm going to Sabon Gari.",
    audioPath: '/audio/voices/passengers/pax_sabon_gari.mp3',
    durationSec: 2.0,
    priority: VOICE_PRIORITY.PASSENGER,
    context: 'loading',
  },
  {
    id: 'drv_shiga_mu_tafi',
    characterId: 'driver_aminu',
    role: 'DRIVER',
    hausa: 'To, shiga mu tafi.',
    english: "Alright, get in. Let's go.",
    audioPath: '/audio/voices/driver/drv_shiga_mu_tafi.mp3',
    durationSec: 1.9,
    priority: VOICE_PRIORITY.INTERACTION,
    context: 'loading',
  },
  {
    id: 'ped_yi_hankali',
    characterId: 'ped_musa',
    role: 'PEDESTRIAN',
    hausa: 'Dan Allah, ka yi a hankali!',
    english: 'Please, take it easy!',
    audioPath: '/audio/voices/pedestrians/ped_yi_hankali.mp3',
    durationSec: 2.3,
    priority: VOICE_PRIORITY.STREET,
    context: 'loading',
  },
  {
    id: 'drv_na_ji_na_gode',
    characterId: 'driver_aminu',
    role: 'DRIVER',
    hausa: 'To, na ji. Na gode!',
    english: 'Alright, I hear you. Thank you!',
    audioPath: '/audio/voices/driver/drv_na_ji_na_gode.mp3',
    durationSec: 2.0,
    priority: VOICE_PRIORITY.INTERACTION,
    context: 'loading',
  },
  {
    id: 'drv_neman_abinci',
    characterId: 'driver_aminu',
    role: 'DRIVER',
    hausa: 'Mu je neman na abinci!',
    english: "Let's go earn our daily bread!",
    audioPath: '/audio/voices/driver/drv_neman_abinci.mp3',
    durationSec: 2.2,
    priority: VOICE_PRIORITY.MISSION,
    context: 'loading',
  },
  {
    id: 'nar_kano_run_intro',
    characterId: 'narrator_kano',
    role: 'NARRATOR',
    hausa: 'Kano Run! The Hustle of Life!',
    english: 'Kano Run! The Hustle of Life!',
    audioPath: '/audio/voices/driver/nar_kano_run_intro.mp3',
    durationSec: 2.6,
    priority: VOICE_PRIORITY.MISSION,
    context: 'loading',
  },

  // Market fare negotiation
  {
    id: 'pax_nawa_kasuwa',
    characterId: 'pax_aisha',
    role: 'PASSENGER',
    hausa: 'Nawa ne kudin zuwa kasuwa?',
    english: 'How much is the fare to the market?',
    audioPath: '/audio/voices/passengers/pax_nawa_kasuwa.mp3',
    durationSec: 2.4,
    priority: VOICE_PRIORITY.PASSENGER,
    context: 'market',
  },
  {
    id: 'drv_dari_biyar',
    characterId: 'driver_aminu',
    role: 'DRIVER',
    hausa: 'Naira dari biyar.',
    english: 'Five hundred naira.',
    audioPath: '/audio/voices/driver/drv_dari_biyar.mp3',
    durationSec: 1.8,
    priority: VOICE_PRIORITY.INTERACTION,
    context: 'market',
  },
  {
    id: 'pax_dan_allah_rage',
    characterId: 'pax_aisha',
    role: 'PASSENGER',
    hausa: 'Dan Allah, ka rage.',
    english: 'Please, reduce the price.',
    audioPath: '/audio/voices/passengers/pax_dan_allah_rage.mp3',
    durationSec: 2.0,
    priority: VOICE_PRIORITY.PASSENGER,
    context: 'market',
  },

  // Market trader calls
  {
    id: 'mkt_tsaya_mana',
    characterId: 'trader_hajara',
    role: 'TRADER',
    hausa: 'Mai keke, ka tsaya mana!',
    english: 'Keke driver, please stop for us!',
    audioPath: '/audio/voices/market/mkt_tsaya_mana.mp3',
    durationSec: 2.2,
    priority: VOICE_PRIORITY.PASSENGER,
    context: 'pickup',
  },
  {
    id: 'mkt_kayan_miya',
    characterId: 'trader_hajara',
    role: 'TRADER',
    hausa: 'Zan kai kayan miya Kasuwar Kurmi.',
    english: "I'm taking soup ingredients to Kurmi Market.",
    audioPath: '/audio/voices/market/mkt_kayan_miya.mp3',
    durationSec: 2.7,
    priority: VOICE_PRIORITY.PASSENGER,
    context: 'market',
  },

  // Mechanic workshop dialogue
  {
    id: 'mec_gyara_keke',
    characterId: 'mechanic_ibrahim',
    role: 'MECHANIC',
    hausa: 'Sannu abokina, menene matsalar keken?',
    english: 'Hello friend, what is the issue with the Keke?',
    audioPath: '/audio/voices/mechanic/mec_gyara_keke.mp3',
    durationSec: 2.9,
    priority: VOICE_PRIORITY.INTERACTION,
    context: 'mechanic',
  },
  {
    id: 'mec_komai_lafiya',
    characterId: 'mechanic_ibrahim',
    role: 'MECHANIC',
    hausa: 'To, na gama gyara — injin yana aiki lafiya!',
    english: 'Repair complete — the engine runs smoothly!',
    audioPath: '/audio/voices/mechanic/mec_komai_lafiya.mp3',
    durationSec: 3.1,
    priority: VOICE_PRIORITY.MISSION,
    context: 'mechanic',
  },

  // Drop-off & street greetings
  {
    id: 'pax_akwai_tsaya',
    characterId: 'pax_yusuf',
    role: 'PASSENGER',
    hausa: 'Akwai! Na gode da tuki mai dadi.',
    english: 'Stop here! Thank you for the smooth ride.',
    audioPath: '/audio/voices/passengers/pax_akwai_tsaya.mp3',
    durationSec: 2.4,
    priority: VOICE_PRIORITY.PASSENGER,
    context: 'dropoff',
  },
  {
    id: 'ped_barka_asuba',
    characterId: 'ped_musa',
    role: 'PEDESTRIAN',
    hausa: 'Barka da asuba, abokina!',
    english: 'Good morning, my friend!',
    audioPath: '/audio/voices/pedestrians/ped_barka_asuba.mp3',
    durationSec: 2.1,
    priority: VOICE_PRIORITY.STREET,
    context: 'greeting',
  },
  {
    id: 'drv_sai_anjima',
    characterId: 'driver_aminu',
    role: 'DRIVER',
    hausa: 'Barka da zuwa, sai anjima!',
    english: 'You are welcome, see you later!',
    audioPath: '/audio/voices/driver/drv_sai_anjima.mp3',
    durationSec: 2.1,
    priority: VOICE_PRIORITY.INTERACTION,
    context: 'dropoff',
  },
];

export const AMBIENT_AUDIO_MANIFEST: AmbientAudioEntry[] = [
  {
    id: 'amb_market_kano',
    label: 'Kano Market Crowd Ambience',
    audioPath: '/audio/ambience/market_kano_loop.mp3',
    category: 'ambience',
    loop: true,
    defaultGain: 0.25,
  },
  {
    id: 'amb_street_morning',
    label: 'Early Morning Kano Street',
    audioPath: '/audio/ambience/street_morning_loop.mp3',
    category: 'ambience',
    loop: true,
    defaultGain: 0.22,
  },
  {
    id: 'amb_workshop_tools',
    label: 'Mechanic Workshop Ambience',
    audioPath: '/audio/ambience/workshop_tools_loop.mp3',
    category: 'ambience',
    loop: true,
    defaultGain: 0.2,
  },
  {
    id: 'veh_keke_idle',
    label: 'Keke Napep Idle Loop',
    audioPath: '/audio/vehicles/keke_idle.mp3',
    category: 'vehicles',
    loop: true,
    defaultGain: 0.35,
  },
  {
    id: 'veh_keke_start',
    label: 'Keke Napep Ignition Start',
    audioPath: '/audio/vehicles/keke_start.mp3',
    category: 'vehicles',
    loop: false,
    defaultGain: 0.45,
  },
  {
    id: 'veh_footsteps_dust',
    label: 'Walking Footsteps (Dry Road)',
    audioPath: '/audio/vehicles/footsteps_dust.mp3',
    category: 'vehicles',
    loop: false,
    defaultGain: 0.25,
  },
];

const MANIFEST_BY_ID = new Map<string, HausaAudioEntry>(
  HAUSA_AUDIO_MANIFEST.map((entry) => [entry.id, entry]),
);

export function getDialogueById(id: string): HausaAudioEntry | undefined {
  return MANIFEST_BY_ID.get(id);
}

export function isValidAudioPath(audioPath: string): boolean {
  return /^\/audio\/(voices\/(driver|passengers|pedestrians|market|mechanic)|ambience|vehicles)\/[a-z0-9_-]+\.(mp3|ogg|m4a|wav)$/i.test(
    audioPath,
  );
}

export function getMissingRecordingChecklist(knownMissingIds?: Iterable<string>): string[] {
  if (!knownMissingIds) {
    return HAUSA_AUDIO_MANIFEST.map((e) => e.audioPath);
  }
  const set = new Set(knownMissingIds);
  return HAUSA_AUDIO_MANIFEST.filter((e) => set.has(e.id) || set.has(e.audioPath)).map(
    (e) => e.audioPath,
  );
}
