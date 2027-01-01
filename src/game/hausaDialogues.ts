/**
 * Authentic, rotating Hausa street conversations for Kano Run: The Hustle of Life.
 * Uses natural everyday Kano Hausa with English subtitles and distinct speaker voice profiles.
 * Sample fares are fictional gameplay values, not verified real-world pricing.
 */

export type HausaSpeakerRole = 'DRIVER' | 'PASSENGER' | 'PEDESTRIAN' | 'TRADER' | 'MECHANIC' | 'NARRATOR';

export interface HausaLine {
  speaker: HausaSpeakerRole;
  hausa: string;
  english: string;
  dialogueId?: string;
}

export interface HausaConversation {
  id: string;
  category:
    | 'Morning Hustle'
    | 'Passenger Negotiation'
    | 'Market Journeys'
    | 'Traffic Conversations'
    | 'Fuel Expenses'
    | 'Family Responsibilities'
    | 'Everyday Greetings'
    | 'Driver Encouragement';
  title: string;
  lines: HausaLine[];
}

export const SPEAKER_META: Record<
  HausaSpeakerRole,
  { label: string; color: string; pitch: number; rate: number }
> = {
  DRIVER: { label: 'Driver', color: '#fbbf24', pitch: 0.98, rate: 1.03 },
  PASSENGER: { label: 'Passenger', color: '#38bdf8', pitch: 1.12, rate: 0.98 },
  PEDESTRIAN: { label: 'Pedestrian', color: '#34d399', pitch: 1.06, rate: 0.95 },
  TRADER: { label: 'Market Seller', color: '#fb923c', pitch: 1.18, rate: 1.0 },
  MECHANIC: { label: 'Mechanic', color: '#94a3b8', pitch: 0.92, rate: 0.94 },
  NARRATOR: { label: 'Kano Run', color: '#fde047', pitch: 0.88, rate: 0.92 },
};

export const HAUSA_LOADING_CONVERSATIONS: HausaConversation[] = [
  {
    id: 'featured-sabon-gari',
    category: 'Morning Hustle',
    title: 'Sabon Gari Morning Run',
    lines: [
      { speaker: 'DRIVER', hausa: 'Sannu! Ina za ka?', english: 'Hello! Where are you going?', dialogueId: 'drv_sannu_ina_za_ka' },
      { speaker: 'PASSENGER', hausa: 'Zan je Sabon Gari.', english: "I'm going to Sabon Gari.", dialogueId: 'pax_sabon_gari' },
      { speaker: 'DRIVER', hausa: 'To, shiga mu tafi.', english: "Alright, get in. Let's go.", dialogueId: 'drv_shiga_mu_tafi' },
      { speaker: 'PEDESTRIAN', hausa: 'Dan Allah, ka yi a hankali!', english: 'Please, take it easy!', dialogueId: 'ped_yi_hankali' },
      { speaker: 'DRIVER', hausa: 'To, na ji. Na gode!', english: 'Alright, I hear you. Thank you!', dialogueId: 'drv_na_ji_na_gode' },
      { speaker: 'DRIVER', hausa: 'Mu je neman na abinci!', english: "Let's go earn our daily bread!", dialogueId: 'drv_neman_abinci' },
      { speaker: 'NARRATOR', hausa: 'KANO RUN! THE HUSTLE OF LIFE!', english: 'Kano Run! The Hustle of Life!', dialogueId: 'nar_kano_run_intro' },
    ],
  },
  {
    id: 'market-negotiation',
    category: 'Passenger Negotiation',
    title: 'Kurmi Market Fare',
    lines: [
      { speaker: 'PASSENGER', hausa: 'Nawa ne kudin zuwa kasuwa?', english: 'How much is the fare to the market?', dialogueId: 'pax_nawa_kasuwa' },
      { speaker: 'DRIVER', hausa: 'Naira dari biyar.', english: 'Five hundred naira.', dialogueId: 'drv_dari_biyar' },
      { speaker: 'PASSENGER', hausa: 'Dan Allah, ka rage.', english: 'Please, reduce the price.', dialogueId: 'pax_dan_allah_rage' },
      { speaker: 'DRIVER', hausa: 'To, mu tafi.', english: "Alright, let's go.", dialogueId: 'drv_shiga_mu_tafi' },
    ],
  },
  {
    id: 'kurmi-spices',
    category: 'Market Journeys',
    title: 'Early Market Traders',
    lines: [
      { speaker: 'TRADER', hausa: 'Mai keke, ka tsaya mana!', english: 'Keke driver, please stop for us!' },
      { speaker: 'DRIVER', hausa: 'Barka da safiya, Mama. Ina kaya?', english: 'Good morning, Mama. Where is your luggage?' },
      { speaker: 'TRADER', hausa: 'Zan kai kayan miya Kasuwar Kurmi.', english: "I'm taking soup ingredients to Kurmi Market." },
      { speaker: 'DRIVER', hausa: 'Shiga da kyau, Allah ya kawo kasuwa.', english: 'Sit comfortably, may sales be blessed.' },
    ],
  },
  {
    id: 'zoo-road-traffic',
    category: 'Traffic Conversations',
    title: 'Zoo Road Rush Hour',
    lines: [
      { speaker: 'PASSENGER', hausa: 'Akwai cunkoso a Zoo Road yau.', english: 'There is heavy traffic on Zoo Road today.' },
      { speaker: 'DRIVER', hausa: 'Eh wallahi, mu bi ta hanyar da ta fi sauri.', english: 'Yes indeed, let us take the quicker road.' },
      { speaker: 'PEDESTRIAN', hausa: 'Ka kula da masu ketare titi!', english: 'Watch out for people crossing the road!' },
      { speaker: 'DRIVER', hausa: 'Lafiya lau, hakuri shi ne riba.', english: 'All good, patience brings the reward.' },
    ],
  },
  {
    id: 'fuel-expense-chat',
    category: 'Fuel Expenses',
    title: 'Fuel & CNG Talk',
    lines: [
      { speaker: 'PEDESTRIAN', hausa: 'Kana da mai sosai yau?', english: 'Do you have enough fuel today?' },
      { speaker: 'DRIVER', hausa: 'Zan tsaya gidan mai in cika.', english: "I'll stop at the filling station to top up." },
      { speaker: 'PASSENGER', hausa: 'CNG ko wuta suna rage kudi sosai.', english: 'CNG or electric really cuts down costs.' },
      { speaker: 'DRIVER', hausa: 'Gaskiya ne, haka muke nema.', english: 'Very true, that is what we aim for.' },
    ],
  },
  {
    id: 'family-duty',
    category: 'Family Responsibilities',
    title: 'Bread For The Home',
    lines: [
      { speaker: 'DRIVER', hausa: 'Allah ya ba mu nasara yau.', english: 'May God grant us success today.' },
      { speaker: 'PEDESTRIAN', hausa: 'Amin! Iyali suna lafiya?', english: 'Amen! Is the family doing well?' },
      { speaker: 'DRIVER', hausa: 'Lafiya lau, yau zan kai cefane da wuri.', english: "All well, today I'll bring home provisions early." },
      { speaker: 'PEDESTRIAN', hausa: 'Allah ya kara budi!', english: 'May your blessings increase!' },
    ],
  },
  {
    id: 'warm-greeting',
    category: 'Everyday Greetings',
    title: 'Kofar Nassarawa Hello',
    lines: [
      { speaker: 'PEDESTRIAN', hausa: 'Barka da asuba, abokina!', english: 'Good morning, my friend!' },
      { speaker: 'DRIVER', hausa: 'Barka dai! Ya aiki?', english: 'Good morning! How is work?' },
      { speaker: 'PEDESTRIAN', hausa: 'Alhamdulillah, muna ta kokari.', english: 'Thank God, we are trying our best.' },
      { speaker: 'DRIVER', hausa: 'Mu hadu da yamma wajen shayi!', english: "Let's meet this evening at the tea spot!" },
    ],
  },
  {
    id: 'driver-pep',
    category: 'Driver Encouragement',
    title: 'Keep Moving Forward',
    lines: [
      { speaker: 'TRADER', hausa: 'Ka ci abinci kafin ka fara fita?', english: 'Did you eat before heading out?' },
      { speaker: 'DRIVER', hausa: 'Na sha shayi da buredi kadan.', english: 'I had tea and a little bread.' },
      { speaker: 'TRADER', hausa: 'To, ka huta idan ka gaji.', english: 'Good, take a break when you get tired.' },
      { speaker: 'DRIVER', hausa: 'Na gode! Lafiya ta fi dukiya.', english: 'Thank you! Health is better than wealth.' },
    ],
  },
  {
    id: 'emirs-palace-trip',
    category: 'Market Journeys',
    title: 'Emir’s Palace Drop-Off',
    lines: [
      { speaker: 'PASSENGER', hausa: 'Zan sauka a kusa da Fadar Sarki.', english: "I'm getting off near the Emir's Palace." },
      { speaker: 'DRIVER', hausa: 'Yauwa, can da kyau sosai yau.', english: 'Nice, it is very lively over there today.' },
      { speaker: 'PASSENGER', hausa: 'Akwai! Na gode da tuki mai dadi.', english: 'Stop here! Thank you for the smooth ride.' },
      { speaker: 'DRIVER', hausa: 'Barka da zuwa, sai anjima!', english: 'Welcome, see you later!' },
    ],
  },
  {
    id: 'morning-shayi',
    category: 'Morning Hustle',
    title: 'First Shift Energy',
    lines: [
      { speaker: 'DRIVER', hausa: 'Bismillah, bari in tada keke!', english: 'In God’s name, let me start the Keke!' },
      { speaker: 'PASSENGER', hausa: 'Ina zuwa Hotoro, akwai wuri?', english: "I'm heading to Hotoro, is there space?" },
      { speaker: 'DRIVER', hausa: 'Akwai wuri, shiga da sauri.', english: 'Yes there is space, hop in quickly.' },
      { speaker: 'PASSENGER', hausa: 'Na gode sosai, mu tafi.', english: 'Thank you very much, let us go.' },
    ],
  },
  {
    id: 'student-fare',
    category: 'Passenger Negotiation',
    title: 'Respecting Students',
    lines: [
      { speaker: 'PASSENGER', hausa: 'Dan Allah, zan je makaranta. Nawa ne?', english: "Please, I'm going to school. How much?" },
      { speaker: 'DRIVER', hausa: 'Saboda kai dalibi ne, ka bayar da naira dari uku.', english: 'Since you are a student, pay three hundred naira.' },
      { speaker: 'PASSENGER', hausa: 'Allah ya saka da alheri!', english: 'May God reward you with goodness!' },
      { speaker: 'DRIVER', hausa: 'Amin, ka yi karatu sosai.', english: 'Amen, study hard.' },
    ],
  },
  {
    id: 'rainy-caution',
    category: 'Traffic Conversations',
    title: 'Careful On Wet Roads',
    lines: [
      { speaker: 'PEDESTRIAN', hausa: 'Titi ya jike, akwai ruwa a gaba!', english: 'The road is wet, there is water ahead!' },
      { speaker: 'DRIVER', hausa: 'Na gode da sanarwa, zan rage gudu.', english: 'Thanks for the warning, I will slow down.' },
      { speaker: 'PASSENGER', hausa: 'Gaskiya hakan ya fi dacewa.', english: 'Truly, that is the safest way.' },
      { speaker: 'NARRATOR', hausa: 'KANO RUN! THE HUSTLE OF LIFE!', english: 'Kano Run! The Hustle of Life!' },
    ],
  },
];

let conversationCursor = 0;

export function getNextLoadingConversation(): HausaConversation {
  const conv = HAUSA_LOADING_CONVERSATIONS[conversationCursor % HAUSA_LOADING_CONVERSATIONS.length];
  conversationCursor++;
  return conv;
}
