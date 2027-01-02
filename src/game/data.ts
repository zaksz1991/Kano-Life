import {
  AchievementItem,
  ChallengeItem,
  District,
  DriverAvatarId,
  GameModeId,
  LeaderboardRival,
  NaijaChallenge,
  PaintFinish,
  PowertrainType,
  RaceTeamOption,
  RouteSpec,
  VehicleSpec,
} from './types';

export interface GameModeSpec {
  id: GameModeId;
  name: string;
  hausaTag: string;
  description: string;
  timeLimitSec: number | null;
  startFuel: number | null;
  startHealth: number | null;
  fareMultiplier: number;
  allowDamage: boolean;
  allowFuelDrain: boolean;
  allowScenarios: boolean;
  potholeDensity: 'LOW' | 'HIGH';
  accentHex: string;
}

export const GAME_MODES: GameModeSpec[] = [
  {
    id: 'CAREER',
    name: 'Career Mode',
    hausaTag: 'Rayuwar Mai Keke',
    description: 'Full Kano hustle: fares, fuel, repairs, family upkeep, Adashi savings, and street events.',
    timeLimitSec: null,
    startFuel: null,
    startHealth: null,
    fareMultiplier: 1.0,
    allowDamage: true,
    allowFuelDrain: true,
    allowScenarios: true,
    potholeDensity: 'LOW',
    accentHex: '#f59e0b',
  },
  {
    id: 'MARKET_ROAD_CHALLENGE',
    name: 'Market Road Challenge',
    hausaTag: 'Tafiyar Kasuwa',
    description: 'Weave through tight, crowded Kano market corridors (Kurmi, Kwari, Wambai, Sabon Gari) for 150s with 1.60x peak fares!',
    timeLimitSec: 150,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 1.6,
    allowDamage: true,
    allowFuelDrain: true,
    allowScenarios: false,
    potholeDensity: 'HIGH',
    accentHex: '#ea580c',
  },
  {
    id: 'KEKE_RACE',
    name: 'Keke NAPEP Race',
    hausaTag: 'Gasar Adaidaita',
    description: 'Race rival Kekes through glowing golden Kano speed-gates! Hit every checkpoint before the clock runs out for massive score bonuses.',
    timeLimitSec: 90,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 1.5,
    allowDamage: true,
    allowFuelDrain: false,
    allowScenarios: false,
    potholeDensity: 'LOW',
    accentHex: '#a855f7',
  },
  {
    id: 'SPEED_FAST',
    name: 'Speed Fast Challenge',
    hausaTag: 'Gudu Cikin Sauri',
    description: 'High-speed Kano rush! Turbocharged Keke, +30% top speed, golden speed gates, and 1.75x payouts for 90 seconds.',
    timeLimitSec: 90,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 1.75,
    allowDamage: true,
    allowFuelDrain: false,
    allowScenarios: false,
    potholeDensity: 'LOW',
    accentHex: '#ec4899',
  },
  {
    id: 'TIME_ATTACK',
    name: 'Time Attack',
    hausaTag: 'Gudu da Lokaci',
    description: '120 seconds on the clock! Pick up and drop passengers fast to rack up peak score points.',
    timeLimitSec: 120,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 1.35,
    allowDamage: true,
    allowFuelDrain: false,
    allowScenarios: false,
    potholeDensity: 'LOW',
    accentHex: '#ef4444',
  },
  {
    id: 'FUEL_CHALLENGE',
    name: 'Fuel Challenge',
    hausaTag: 'Gasar Mai',
    description: 'Start with only 35% fuel! Stretch every drop and maximize fares before the tank hits empty.',
    timeLimitSec: null,
    startFuel: 35,
    startHealth: 100,
    fareMultiplier: 1.5,
    allowDamage: true,
    allowFuelDrain: true,
    allowScenarios: false,
    potholeDensity: 'LOW',
    accentHex: '#eab308',
  },
  {
    id: 'MATCH_DROP',
    name: 'Match Drop',
    hausaTag: 'Jera Fasinja',
    description: 'Chain fast back-to-back drops! Each timely delivery boosts your combo score multiplier.',
    timeLimitSec: 150,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 1.25,
    allowDamage: true,
    allowFuelDrain: true,
    allowScenarios: false,
    potholeDensity: 'LOW',
    accentHex: '#10b981',
  },
  {
    id: 'POTHOLES_CHALLENGE',
    name: 'Potholes Challenge',
    hausaTag: 'Guje wa Ramin Titin',
    description: 'Heavy road hazards across Kano avenues. Dodge marked potholes to keep your Keke intact.',
    timeLimitSec: 120,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 1.4,
    allowDamage: true,
    allowFuelDrain: true,
    allowScenarios: false,
    potholeDensity: 'HIGH',
    accentHex: '#f97316',
  },
  {
    id: 'HIGH_SCORE',
    name: 'Highest Score Challenge',
    hausaTag: 'Mafi Girman Makin Wasa',
    description: 'Push your personal best! Combine fast drops, near-miss traffic dodges, gems, and golden artifacts for peak score.',
    timeLimitSec: 180,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 1.45,
    allowDamage: true,
    allowFuelDrain: false,
    allowScenarios: false,
    potholeDensity: 'LOW',
    accentHex: '#facc15',
  },
  {
    id: 'TRAFFIC_DODGE',
    name: 'Traffic Dodge Rush',
    hausaTag: 'Kauce wa Motoci',
    description: 'Weave close past moving Kano traffic at speed to build Dodge Combos! Grab shields and turbo boosters along the avenue.',
    timeLimitSec: 120,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 1.35,
    allowDamage: true,
    allowFuelDrain: false,
    allowScenarios: false,
    potholeDensity: 'LOW',
    accentHex: '#06b6d4',
  },
  {
    id: 'FREE_ROAM',
    name: 'Free Roam',
    hausaTag: 'Yawon Gari',
    description: 'Cruise Kano City freely with zero fuel drain, zero damage, and unlimited exploration.',
    timeLimitSec: null,
    startFuel: 100,
    startHealth: 100,
    fareMultiplier: 0.75,
    allowDamage: false,
    allowFuelDrain: false,
    allowScenarios: false,
    potholeDensity: 'LOW',
    accentHex: '#38bdf8',
  },
];

export interface MissionBriefing {
  objective: string;
  rules: string;
  winFail: string;
  reward: string;
}

export const MISSION_BRIEFINGS: Record<GameModeId, MissionBriefing> = {
  CAREER: {
    objective: 'Run daily Kano Keke shifts, earn fares, keep passengers happy, and grow your wealth.',
    rules: 'Pick up waiting yellow/purple riders, follow green DROP-OFF signs, obey red lights, and fuel up.',
    winFail: 'Stay fueled, healthy & under 4 unpaid tickets. Wrecking or arrest ends the shift.',
    reward: 'Daily cash, XP, reputation & Adashi bonuses',
  },
  MARKET_ROAD_CHALLENGE: {
    objective: 'Navigate crowded market lanes with shoppers, goats, stalls & KAROTA checkpoints.',
    rules: 'Keep speed smooth near stalls, avoid hitting people, and stay under 5 seated riders.',
    winFail: 'Complete market drop-offs before time runs out without wrecking.',
    reward: '1.6× fare multiplier + bonus reputation',
  },
  KEKE_RACE: {
    objective: 'Beat rival Tribe or Party Kekes through Kano checkpoints to finish #1.',
    rules: 'Thread traffic, hit glowing checkpoint gates, and use drift exits for speed surges.',
    winFail: 'First across final gate wins. Falling behind loses podium prize.',
    reward: 'Champion purse + leaderboard bragging rights',
  },
  SPEED_FAST: {
    objective: 'Chain high-speed Kano flyover and boulevard gates before the clock expires.',
    rules: 'Hold turbo throttle, weave clean near-misses, and drift around wide roundabouts.',
    winFail: 'Pass gates before timer hits 0 without totaling the Keke.',
    reward: 'Speed bonus points + Top 3 score boost',
  },
  HIGH_SCORE: {
    objective: 'Rack up the highest combined score across combos, near-misses & fast drop-offs.',
    rules: 'Chain clean rides & near-misses for multipliers. >3 hits lower passenger ratings.',
    winFail: 'Run ends when the timer expires or your Keke wrecks.',
    reward: 'Global Naija & Tribe Top 3 placement',
  },
  TRAFFIC_DODGE: {
    objective: 'Weave through dense Kano traffic at speed without collisions.',
    rules: 'Pass cars closely for cash near-miss bonuses while holding lane control.',
    winFail: 'Zero fuel drain — crashing destroys health and ends the run.',
    reward: 'Escalating near-miss cash & score streaks',
  },
  TIME_ATTACK: {
    objective: 'Complete as many trips as possible against the countdown timer.',
    rules: 'Beat your personal ghost while following green drop-off beacons fast.',
    winFail: 'Clock hits 0 ends run. Beat your ghost for bonus.',
    reward: 'Time bonus XP & fare payout',
  },
  FUEL_CHALLENGE: {
    objective: 'Stretch limited fuel to maximize trips and total earnings.',
    rules: 'Coast gently into stops, avoid excessive idling, and pick efficient routes.',
    winFail: 'Running dry ends the challenge immediately.',
    reward: 'Eco-driver cash bonus + XP',
  },
  MATCH_DROP: {
    objective: 'Fill your Keke with passengers heading to matching Kano stops.',
    rules: 'Match purple/yellow queues and chain rapid green drop-offs for combo pay.',
    winFail: 'Late deliveries reduce passenger patience & tips.',
    reward: 'Up to 2.0× combo multiplier payouts',
  },
  POTHOLES_CHALLENGE: {
    objective: 'Protect riders & suspension on rough sandy and pothole-heavy roads.',
    rules: 'Steer around amber pothole rings and brake smoothly before bumps.',
    winFail: 'Too many hard jolts wreck the Keke and upset passengers.',
    reward: '1.35× rugged-road bonus fares',
  },
  FREE_ROAM: {
    objective: 'Explore Kano at your own pace with zero fuel drain or damage.',
    rules: 'Step out anywhere to visit Home, Mosque, Church, Market & chat with locals.',
    winFail: 'No fail condition — cruise freely and save anytime.',
    reward: 'Relaxed exploration & side hustle earnings',
  },
};

export interface PowertrainSpec {
  id: PowertrainType;
  name: string;
  price: number;
  fuelBurnMultiplier: number;
  refillCostMultiplier: number;
  accelMultiplier: number;
  maxSpeedMultiplier: number;
  description: string;
  accentHex: string;
}

export const POWERTRAINS: PowertrainSpec[] = [
  {
    id: 'PETROL',
    name: 'Petrol 200cc',
    price: 0,
    fuelBurnMultiplier: 1.0,
    refillCostMultiplier: 1.0,
    accelMultiplier: 1.0,
    maxSpeedMultiplier: 1.0,
    description: 'Classic Kano petrol engine — easy refill at every station.',
    accentHex: '#f59e0b',
  },
  {
    id: 'CNG',
    name: 'CNG Gas Kit',
    price: 4200,
    fuelBurnMultiplier: 0.72,
    refillCostMultiplier: 0.58,
    accelMultiplier: 0.96,
    maxSpeedMultiplier: 0.99,
    description: 'Lower fuel cost and 28% longer range for daily hustlers.',
    accentHex: '#10b981',
  },
  {
    id: 'ELECTRIC',
    name: 'Solar-Electric',
    price: 7800,
    fuelBurnMultiplier: 0.58,
    refillCostMultiplier: 0.42,
    accelMultiplier: 1.12,
    maxSpeedMultiplier: 1.04,
    description: 'Quiet instant torque, ultra-cheap charging, and longest range.',
    accentHex: '#38bdf8',
  },
];

export const WORLD_HALF_SIZE = 420;
export const BLOCK_SIZE = 60;
export const ROAD_WIDTH = 13;
export const ROAD_CENTERS = [-360, -300, -240, -180, -120, -60, 0, 60, 120, 180, 240, 300, 360];

export interface KanoMarketInfo {
  id: string;
  rank: number;
  name: string;
  hausaName: string;
  specialty: string;
  x: number;
  z: number;
  color: string;
}

export const KANO_TOP_MARKETS: KanoMarketInfo[] = [
  { id: 'dawanau', rank: 1, name: 'Dawanau Market', hausaName: 'Kasuwar Dawanau', specialty: 'Grains, Sacks & Wholesale', x: -240, z: -180, color: '#0284c7' },
  { id: 'sabon-gari', rank: 2, name: 'Sabon Gari Market', hausaName: 'Kasuwar Sabon Gari', specialty: 'Electronics, Textiles & General', x: 120, z: -60, color: '#0ea5e9' },
  { id: 'kantin-kwari', rank: 3, name: 'Kantin Kwari Market', hausaName: 'Kasuwar Kantin Kwari', specialty: 'Fabrics, Lace & Textiles', x: 60, z: -120, color: '#ec4899' },
  { id: 'kurmi', rank: 4, name: 'Kurmi Market', hausaName: 'Kasuwar Kurmi (Est. 15th C.)', specialty: 'Historic Leather, Crafts & Cloth', x: -120, z: -60, color: '#ea580c' },
  { id: 'wambai', rank: 5, name: 'Wambai Market', hausaName: 'Kasuwar Wambai', specialty: 'Traders, Household & Hardware', x: -60, z: -60, color: '#d97706' },
  { id: 'singer', rank: 6, name: 'Singer Market', hausaName: 'Kasuwar Singer', specialty: 'Provisions, Food & Wholesale', x: 60, z: -60, color: '#ca8a04' },
  { id: 'kofar-wambai', rank: 7, name: 'Kofar Wambai Market', hausaName: 'Kasuwar Kofar Wambai', specialty: 'Clothing, Shoes & Accessories', x: -120, z: -120, color: '#f97316' },
  { id: 'farm-centre', rank: 8, name: 'Farm Centre GSM Market', hausaName: 'Kasuwar Wayoyi', specialty: 'Phones, Laptops & Tech Hub', x: 180, z: 60, color: '#2563eb' },
  { id: 'galadima', rank: 9, name: 'Galadima Market', hausaName: 'Kasuwar Galadima', specialty: 'Produce, Spices & Tailors', x: 120, z: -180, color: '#16a34a' },
  { id: 'yankaba', rank: 10, name: 'Yankaba Market', hausaName: 'Kasuwar Yankaba', specialty: 'Fresh Tomatoes, Pepper & Produce', x: 180, z: -120, color: '#dc2626' },
];

export const KANO_TOP_LGAS = [
  { rank: 1, name: 'Kano Municipal', caption: 'The commercial heart of Kano' },
  { rank: 2, name: 'Nasarawa', caption: 'Government and modern Kano' },
  { rank: 3, name: 'Tarauni', caption: 'Fastest growing urban Kano' },
  { rank: 4, name: 'Fagge', caption: 'Business and Sabon Gari hub' },
  { rank: 5, name: 'Gwale', caption: 'Busy residential Kano' },
  { rank: 6, name: 'Ungogo', caption: 'Education and new city expansion' },
  { rank: 7, name: 'Kumbotso', caption: 'Industrial and education zone' },
  { rank: 8, name: 'Dala', caption: 'Historic industrial Kano' },
  { rank: 9, name: 'Wudil', caption: 'Education city in Kano' },
  { rank: 10, name: 'Bichi', caption: 'Emirate headquarters & big markets' },
];

export const DISTRICTS: District[] = [
  { id: 'kofar-nassarawa', name: 'Kofar Nassarawa', hausaSubtitle: 'Tsohuwar Kofa', x: 0, z: 0, color: '#d97706' },
  { id: 'kofar-dan-agundi', name: 'Kofar Dan Agundi', hausaSubtitle: 'Est. 1499 · Rebuilt 2026', x: 0, z: -144, color: '#b91c1c' },
  { id: 'kurmi-market', name: 'Kurmi Market', hausaSubtitle: 'Kasuwar Kurmi', x: -120, z: -60, color: '#ea580c' },
  { id: 'emir-palace', name: 'Gidan Rumfa', hausaSubtitle: "Emir's Palace", x: -60, z: -120, color: '#ca8a04' },
  { id: 'gidan-makama', name: 'Gidan Makama Museum', hausaSubtitle: 'National Monument', x: -90, z: -92, color: '#92400e' },
  { id: 'sabon-gari', name: 'Sabon Gari Market', hausaSubtitle: 'Kasuwanci · Fagge', x: 120, z: -60, color: '#0ea5e9' },
  { id: 'kantin-kwari', name: 'Kantin Kwari Market', hausaSubtitle: 'Textiles & Lace', x: 60, z: -120, color: '#ec4899' },
  { id: 'singer-market', name: 'Singer Market', hausaSubtitle: 'Provisions Hub', x: 60, z: -60, color: '#ca8a04' },
  { id: 'wambai-market', name: 'Wambai Market', hausaSubtitle: 'Kasuwar Wambai', x: -60, z: -60, color: '#d97706' },
  { id: 'kofar-wambai', name: 'Kofar Wambai', hausaSubtitle: 'Kasuwar Kofar Wambai', x: -120, z: -120, color: '#f97316' },
  { id: 'dawanau-market', name: 'Dawanau Market', hausaSubtitle: 'Largest Grain Market', x: -240, z: -180, color: '#0284c7' },
  { id: 'farm-centre', name: 'Farm Centre GSM', hausaSubtitle: 'Phones & Tech Hub', x: 180, z: 60, color: '#2563eb' },
  { id: 'galadima-market', name: 'Galadima Market', hausaSubtitle: 'Kasuwar Galadima', x: 120, z: -180, color: '#16a34a' },
  { id: 'yankaba-market', name: 'Yankaba Market', hausaSubtitle: 'Fresh Produce & Pepper', x: 180, z: -120, color: '#dc2626' },
  { id: 'ado-bayero-mall', name: 'Ado Bayero Mall', hausaSubtitle: 'Zoo Road Shopping', x: 44, z: 152, color: '#334155' },
  { id: 'bompai', name: 'Bompai Industrial', hausaSubtitle: "Yankin Masana'antu", x: 240, z: 240, color: '#64748b' },
  { id: 'nassarawa-gra', name: 'Nassarawa GRA', hausaSubtitle: 'Unguwar GRA', x: 120, z: 120, color: '#10b981' },
  { id: 'zoo-road', name: 'Zoo Road', hausaSubtitle: 'Hanyar Zoo', x: 0, z: 240, color: '#16a34a' },
  { id: 'dala-view', name: 'Dala Hill Gate', hausaSubtitle: 'Dutsen Dala', x: -240, z: 120, color: '#b45309' },
];

export const FUEL_STATIONS = [
  { x: -49.5, z: 22, name: 'Kano Energy Pump' },
  { x: 130.5, z: 22, name: 'Sabon Gari Fuel' },
  { x: 26.5, z: 120, name: 'Zoo Road Station' },
  { x: -26, z: -68, name: 'Kurmi NNPC Pump' },
  { x: 68, z: -26, name: 'Bompai Total Energies' },
  { x: -130, z: 68, name: 'Dala Filling Station' },
];

export type FuelPumpMode = 'normal' | 'queue' | 'surge';

export interface FuelPumpStateSpec {
  mode: FuelPumpMode;
  label: string;
  priceMultiplier: number;
  energyCost: number;
  tempImpact: number;
  note: string;
}

export const FUEL_PUMP_STATES: Record<FuelPumpMode, FuelPumpStateSpec> = {
  normal: {
    mode: 'normal',
    label: 'Normal Pump',
    priceMultiplier: 1.0,
    energyCost: 0,
    tempImpact: 0,
    note: 'Steady pump rate, clean fuel.',
  },
  queue: {
    mode: 'queue',
    label: 'Long Queue (Cheaper)',
    priceMultiplier: 0.85,
    energyCost: 6,
    tempImpact: 0,
    note: '15% cheaper pump, costs small energy wait.',
  },
  surge: {
    mode: 'surge',
    label: 'Surge / Fast Lane',
    priceMultiplier: 1.25,
    energyCost: 0,
    tempImpact: 4,
    note: 'Zero wait during rush, 25% higher rate.',
  },
};

export const DAILY_OWNER_QUOTA = 3500;

export interface PartWearState {
  tyres: number;
  brakes: number;
  chain: number;
}

export const PART_WEAR_RATES = {
  potholeTyres: 6.5,
  potholeChain: 3.2,
  hardBrakePerSec: 0.42,
  driveChainPerSec: 0.06,
  rainSlipMultiplier: 1.28,
} as const;

export interface ShiftLedger {
  grossFares: number;
  fuelSpend: number;
  repairSpend: number;
  fines: number;
  ownerQuota: number;
  netProfit: number;
  quotaMet: boolean;
  routeTier: string;
}

export const ROUTE_REPUTATION_TIERS = [
  { minRespect: 0, label: 'New Dan Sahu' },
  { minRespect: 30, label: 'Corridor Regular' },
  { minRespect: 55, label: 'Sabon Gari Favorite' },
  { minRespect: 75, label: 'Emirate Trusted' },
  { minRespect: 92, label: 'Kano Road Legend' },
] as const;

export function resolveRouteReputationTier(respect: number): string {
  let label: string = ROUTE_REPUTATION_TIERS[0].label;
  for (const tier of ROUTE_REPUTATION_TIERS) {
    if (respect >= tier.minRespect) label = tier.label;
  }
  return label;
}

export const KANO_URBAN_DIALOGUES = {
  greetings: [
    'Sannu da aiki — Zoo Road straight?',
    'E kaaro! Sabon Gari park please.',
    'Kedu! One drop to Kurmi market gate.',
    'Barka da rana — keep AC breeze (window open)!',
  ],
  complaints: [
    'Abeg easy on the pothole, my tray!',
    'Oga mind the gutter, rain makes it slick!',
    'Brother this sudden brake shook my bags!',
  ],
  etiquetteThanks: [
    'God bless you for asking politely!',
    'Nagode sosai — real disciplined driver.',
    'Take small extra tip for your respect.',
  ],
} as const;

export interface StreetStopDef {
  id: string;
  kind: 'food' | 'shop' | 'pos' | 'atm';
  name: string;
  subtitle: string;
  x: number;
  z: number;
  rotY: number;
  accentHex: string;
}

/**
 * Interactive real-life Kano street stops placed cleanly off active asphalt lanes
 * (and strictly clear of the Zoo Road flyover corridor |x| <= 19.25 for z ∈ [16..224]).
 */
export const STREET_STOPS: StreetStopDef[] = [
  // Food & Eat spots (Mai Shayi tea stalls, Mama Put, Suya)
  { id: 'food-mai-shayi', kind: 'food', name: 'Mai Shayi Corner', subtitle: 'Tea, Bread & Indomie', x: -23, z: -14, rotY: Math.PI / 2, accentHex: '#f97316' },
  { id: 'food-mama-put', kind: 'food', name: 'Mama Put Kitchen', subtitle: 'Tuwo, Rice & Stew', x: 49, z: -68, rotY: -Math.PI / 2, accentHex: '#ea580c' },
  { id: 'food-suya', kind: 'food', name: 'Kurmi Suya Spot', subtitle: 'Suya, Bread & Zobo', x: -110, z: -48, rotY: 0, accentHex: '#f97316' },
  { id: 'food-buka', kind: 'food', name: 'Sabon Gari Buka', subtitle: 'Jollof, Beans & Water', x: 110, z: -48, rotY: 0, accentHex: '#ea580c' },
  // Provision shops & mini-marts
  { id: 'shop-rufaidah', kind: 'shop', name: 'Rufaidah Mart', subtitle: 'Water, Snacks & Oil', x: 23, z: -68, rotY: -Math.PI / 2, accentHex: '#10b981' },
  { id: 'shop-provision', kind: 'shop', name: 'Kano Provision Shop', subtitle: 'Gala, Malt & Airtime', x: -68, z: 49, rotY: Math.PI, accentHex: '#22c55e' },
  { id: 'shop-minimart', kind: 'shop', name: 'Zoo Road Mini-Mart', subtitle: 'Drinks, Snacks & Oil', x: 68, z: 130, rotY: Math.PI, accentHex: '#10b981' },
  // POS Merchant kiosks (Nigerian street cash-out / transfer, ₦150 fee)
  { id: 'pos-dan-kano', kind: 'pos', name: 'Dan Kano POS', subtitle: 'Cash Out & Deposit · ₦150 Fee', x: -23, z: -34, rotY: Math.PI / 2, accentHex: '#06b6d4' },
  { id: 'pos-kurmi', kind: 'pos', name: 'Kurmi POS Kiosk', subtitle: 'Instant Cash Out · ₦150 Fee', x: -132, z: -34, rotY: Math.PI / 2, accentHex: '#06b6d4' },
  { id: 'pos-sabon-gari', kind: 'pos', name: 'Sabon Gari POS', subtitle: 'Transfer & Cash Out · ₦150 Fee', x: 132, z: -48, rotY: -Math.PI / 2, accentHex: '#0891b2' },
  // Bank ATM Galleries (24/7 withdraw & deposit, ₦50 bank fee)
  { id: 'atm-kano-bank', kind: 'atm', name: 'Kano Bank ATM', subtitle: '24/7 Withdraw & Deposit · ₦50', x: 23, z: -34, rotY: -Math.PI / 2, accentHex: '#3b82f6' },
  { id: 'atm-nassarawa', kind: 'atm', name: 'Nassarawa ATM', subtitle: '24/7 Bank Machine · ₦50 Fee', x: 68, z: -48, rotY: 0, accentHex: '#2563eb' },
  { id: 'atm-emir-road', kind: 'atm', name: 'Emir Road ATM', subtitle: '24/7 Withdraw & Deposit · ₦50', x: -68, z: -110, rotY: Math.PI, accentHex: '#3b82f6' },
];

export const REPAIR_GARAGES = [
  { x: 22, z: -48.5, name: 'Mai GYARA Workshop' },
  { x: -108.5, z: 100, name: 'Dala Mechanics' },
  { x: 108.5, z: -100, name: 'Bompai Auto Care' },
];

export interface DriverAvatarSpec {
  id: DriverAvatarId;
  label: string;
  gender: 'Male' | 'Female';
  glbKey: string;
  subtitle: string;
  accentHex: string;
  tintHex?: number;
}

export const DRIVER_AVATARS: DriverAvatarSpec[] = [
  // 6 Male Drivers + 4 Female Drivers (hijab & non-hijab real GLBs)
  {
    id: 'hausa-man',
    label: 'Mai Keke (Male)',
    gender: 'Male',
    glbKey: 'hausa-man',
    subtitle: 'Classic Kano male GLB driver',
    accentHex: '#10b981',
  },
  {
    id: 'executive',
    label: 'Executive',
    gender: 'Male',
    glbKey: 'man-suit',
    subtitle: 'Smart suit hustler',
    accentHex: '#38bdf8',
  },
  {
    id: 'dan-kano',
    label: 'Dan Kano',
    gender: 'Male',
    glbKey: 'hausa-flagging',
    subtitle: 'Kofar Nassarawa pro',
    accentHex: '#f59e0b',
    tintHex: 0x0f766e,
  },
  {
    id: 'sabon-gari-bro',
    label: 'Sabon Gari Bro',
    gender: 'Male',
    glbKey: 'man-suit',
    subtitle: 'Express route boss',
    accentHex: '#60a5fa',
    tintHex: 0x1e40af,
  },
  {
    id: 'zoo-road-captain',
    label: 'Zoo Road Pilot',
    gender: 'Male',
    glbKey: 'man-casual',
    subtitle: 'Flyover lane master',
    accentHex: '#818cf8',
    tintHex: 0x4338ca,
  },
  {
    id: 'dawanau-chief',
    label: 'Dawanau Hustler',
    gender: 'Male',
    glbKey: 'man-long-sleeves',
    subtitle: 'Market rush runner',
    accentHex: '#14b8a6',
    tintHex: 0x115e59,
  },
  {
    id: 'city-veteran',
    label: 'City Veteran',
    gender: 'Male',
    glbKey: 'karota-officer',
    subtitle: 'Senior Kano pilot',
    accentHex: '#eab308',
  },
  // Female Drivers — with hijab & without hijab real GLBs
  {
    id: 'hijab-woman',
    label: 'Female (Hijab)',
    gender: 'Female',
    glbKey: 'hijab-woman',
    subtitle: 'Female GLB driver with hijab',
    accentHex: '#ec4899',
  },
  {
    id: 'keke-female',
    label: 'Female (No Hijab)',
    gender: 'Female',
    glbKey: 'female',
    subtitle: 'Animated female GLB without hijab',
    accentHex: '#f472b6',
  },
  {
    id: 'student-girl',
    label: 'Hijab Youth',
    gender: 'Female',
    glbKey: 'muslim-girl',
    subtitle: 'Campus Keke driver (hijab)',
    accentHex: '#a855f7',
  },
];

export interface KekeQueueStopSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  destinationName: string;
  destX: number;
  destZ: number;
  farePerPax: number;
  queueBonus: number;
  waitingCount: number;
  rotY: number;
}

/**
 * Official Kano Keke NAPEP stops where drivers queue up roadside and fill up
 * multiple standing passengers heading to one shared destination.
 */
export const KEKE_QUEUE_STOPS: KekeQueueStopSpec[] = [
  {
    id: 'stop-zoo-sabon',
    name: 'Zoo Road Stop',
    x: 21.8,
    z: 66,
    destinationName: 'Sabon Gari Market',
    destX: 112,
    destZ: -54,
    farePerPax: 450,
    queueBonus: 500,
    waitingCount: 4,
    rotY: -Math.PI / 2,
  },
  {
    id: 'stop-nassarawa-kurmi',
    name: 'Kofar Nassarawa Stop',
    x: -10.5,
    z: -4,
    destinationName: 'Kurmi Market',
    destX: -112,
    destZ: -54,
    farePerPax: 400,
    queueBonus: 450,
    waitingCount: 4,
    rotY: Math.PI / 2,
  },
  {
    id: 'stop-sabon-mall',
    name: 'Sabon Gari Stop',
    x: 110.5,
    z: -24,
    destinationName: 'Ado Bayero Mall',
    destX: 28,
    destZ: 152,
    farePerPax: 550,
    queueBonus: 600,
    waitingCount: 5,
    rotY: Math.PI / 2,
  },
  {
    id: 'stop-kurmi-emir',
    name: 'Kurmi Gate Stop',
    x: -110.5,
    z: -26,
    destinationName: "Emir's Palace",
    destX: -54,
    destZ: -118,
    farePerPax: 350,
    queueBonus: 400,
    waitingCount: 4,
    rotY: Math.PI / 2,
  },
];

export interface MarketCheckpointSpec {
  id: string;
  name: string;
  x: number;
  z: number;
  rotY: number;
  ticketFee: number;
  ticketDurationSec: number;
  overloadFine: number;
  maxAllowedPassengers: number;
  radius: number;
}

/**
 * Busy Kano market entrances & loading bays where KAROTA & market collectors:
 * - Sell entrance & loading tickets (valid 3 min)
 * - Check Keke NAPEP for overloading above 5 passengers
 */
export const MARKET_CHECKPOINTS: MarketCheckpointSpec[] = [
  {
    id: 'kurmi',
    name: 'Kurmi Market',
    x: -120,
    z: -40,
    rotY: 0,
    ticketFee: 150,
    ticketDurationSec: 180,
    overloadFine: 600,
    maxAllowedPassengers: 5,
    radius: 11.5,
  },
  {
    id: 'sabon-gari',
    name: 'Sabon Gari Market',
    x: 120,
    z: -40,
    rotY: 0,
    ticketFee: 200,
    ticketDurationSec: 180,
    overloadFine: 750,
    maxAllowedPassengers: 5,
    radius: 11.5,
  },
  {
    id: 'kofar-nassarawa',
    name: 'Kofar Nassarawa Market',
    x: 0,
    z: -24,
    rotY: 0,
    ticketFee: 100,
    ticketDurationSec: 180,
    overloadFine: 500,
    maxAllowedPassengers: 5,
    radius: 11.5,
  },
  {
    id: 'zoo-road-market',
    name: 'Zoo Road Market',
    x: 12.6,
    z: 92,
    rotY: 0,
    ticketFee: 150,
    ticketDurationSec: 180,
    overloadFine: 650,
    maxAllowedPassengers: 5,
    radius: 10.5,
  },
];

export interface NoParkingZoneSpec {
  id: string;
  label: string;
  x: number;
  z: number;
  signX: number;
  signZ: number;
  rotY: number;
  radius: number;
  fine: number;
  graceSec: number;
}

/**
 * Red-curb NO PARKING zones marked with tall red slashed "P" signs along busy roads.
 * Stopping past the grace window triggers a KAROTA wrong-parking fine.
 */
export const NO_PARKING_ZONES: NoParkingZoneSpec[] = [
  { id: 'np-nassarawa-e', label: 'Kofar Nassarawa Junction', x: 5.0, z: 6.5, signX: 7.4, signZ: 6.5, rotY: 0, radius: 6.8, fine: 500, graceSec: 15 },
  { id: 'np-flyover-s', label: 'Zoo Rd Flyover Approach', x: -16.5, z: 42, signX: -19.8, signZ: 42, rotY: Math.PI / 2, radius: 7.2, fine: 500, graceSec: 15 },
  { id: 'np-flyover-n', label: 'Zoo Rd Service Curb', x: 16.5, z: 160, signX: 19.8, signZ: 160, rotY: -Math.PI / 2, radius: 7.2, fine: 500, graceSec: 15 },
  { id: 'np-emir-gate', label: "Emir's Palace Gate", x: -55.0, z: -112, signX: -52.2, signZ: -112, rotY: 0, radius: 7.0, fine: 600, graceSec: 15 },
  { id: 'np-sabon-express', label: 'Sabon Gari Express Curb', x: 115.0, z: -10, signX: 112.2, signZ: -10, rotY: 0, radius: 7.0, fine: 500, graceSec: 15 },
  { id: 'np-kurmi-gate', label: 'Kurmi Narrow Gate', x: -115.0, z: -12, signX: -112.2, signZ: -12, rotY: 0, radius: 7.0, fine: 550, graceSec: 15 },
  { id: 'np-bata', label: 'Bata Busy Stop', x: 60.0, z: 4.5, signX: 67.4, signZ: 4.5, rotY: Math.PI, radius: 7.2, fine: 500, graceSec: 15 },
  { id: 'np-murtala', label: 'Murtala Mohammed Way', x: -60.0, z: 4.5, signX: -67.4, signZ: 4.5, rotY: Math.PI, radius: 7.2, fine: 500, graceSec: 15 },
];

export const KAROTA_TRAFFIC_POSTS: Array<{ x: number; z: number; rotY: number; axis: 'ns' | 'ew' }> = [
  { x: -7.5, z: 7.4, rotY: Math.PI / 4, axis: 'ns' },
  { x: 7.5, z: -7.4, rotY: -Math.PI * 0.75, axis: 'ew' },
  { x: -20.0, z: 60, rotY: Math.PI / 2, axis: 'ns' },
  { x: 20.0, z: 120, rotY: -Math.PI / 2, axis: 'ns' },
  { x: -20.0, z: 180, rotY: Math.PI / 2, axis: 'ns' },
  { x: -67.6, z: 7.4, rotY: Math.PI / 4, axis: 'ns' },
  { x: 67.6, z: 7.4, rotY: -Math.PI / 4, axis: 'ew' },
  { x: -67.6, z: -52.6, rotY: Math.PI / 4, axis: 'ns' },
  { x: 67.6, z: -52.6, rotY: -Math.PI / 4, axis: 'ew' },
  { x: -127.6, z: -52.6, rotY: Math.PI / 4, axis: 'ns' },
  { x: 127.6, z: -52.6, rotY: -Math.PI / 4, axis: 'ew' },
  { x: -67.6, z: 67.4, rotY: Math.PI / 4, axis: 'ns' },
  { x: 67.6, z: 67.4, rotY: -Math.PI / 4, axis: 'ew' },
];

export interface MuhiyiPatrolSpec {
  id: string;
  label: string;
  axis: 'z' | 'x';
  laneCoord: number;
  dir: 1 | -1;
  startPos: number;
  minPos: number;
  maxPos: number;
}

/**
 * Muhiyi Magaji Rimingado Esq. Multi-Agency Anti-Daba & Drugs Taskforce patrol units.
 */
export const MUHIYI_PATROL_ROUTES: MuhiyiPatrolSpec[] = [
  { id: 'muhiyi-bajallabe', label: 'Bajallabe / Zoo Rd Patrol', axis: 'z', laneCoord: -13.0, dir: 1, startPos: 40, minPos: -150, maxPos: 215 },
  { id: 'muhiyi-kurmi', label: 'Kurmi / Kofar Nassarawa Patrol', axis: 'x', laneCoord: -56.5, dir: 1, startPos: -100, minPos: -165, maxPos: 165 },
  { id: 'muhiyi-sabon', label: 'Sabon Gari / Murtala Patrol', axis: 'x', laneCoord: 3.5, dir: -1, startPos: 95, minPos: -165, maxPos: 165 },
];

export const KANO_ROUTES: RouteSpec[] = [
  {
    id: 'free-drive',
    name: 'Free Drive Kano',
    hausaSubtitle: 'Gari Duk',
    description: 'Open-city hustle across every Kano district with dynamic day-night cycles.',
    spawnX: 0,
    spawnZ: 12,
    spawnHeading: 0,
    fareMultiplier: 1.0,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
  },
  {
    id: 'zoo-road',
    name: 'Zoo Road Flyover',
    hausaSubtitle: 'Hanyar Zoo',
    description: 'Fast express boulevard run right over the extended 200m Kano Urban Flyover with wide service lanes.',
    spawnX: 0,
    spawnZ: 232,
    spawnHeading: Math.PI,
    fareMultiplier: 1.25,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'Flyover Run',
    cultureTag: 'Hausa',
  },
  {
    id: 'sabon-gari',
    name: 'Sabon Gari Igbo Blitz',
    hausaSubtitle: 'Nnọọ · Kasuwanci',
    description: 'Nonstop trader pickups and smooth profit drops through bustling Sabon Gari.',
    spawnX: 120,
    spawnZ: -42,
    spawnHeading: -Math.PI / 2,
    fareMultiplier: 1.4,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Igbo Challenge',
    cultureTag: 'Igbo',
  },
  {
    id: 'kurmi-rush',
    name: 'Kurmi Hausa Rush',
    hausaSubtitle: 'Barka da Zuwa · Kurmi',
    description: 'Golden-hour market frenzy around historic Kurmi Market with peak 1.5x fares.',
    spawnX: -120,
    spawnZ: -16,
    spawnHeading: Math.PI,
    fareMultiplier: 1.5,
    recommendedTime: 'SUNSET',
    difficulty: 'Hard',
    sponsorBadge: 'Hausa Challenge',
    cultureTag: 'Hausa',
  },
  {
    id: 'city-express',
    name: 'Kano City (Good Roads)',
    hausaSubtitle: 'Birnin Kano · Sabon Titi',
    description: 'Smooth modern paved boulevards, shopping plazas, Rufaidah Yoghurt stops, and zero potholes.',
    spawnX: 0,
    spawnZ: 232,
    spawnHeading: Math.PI,
    fareMultiplier: 1.2,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'Good Roads',
    cultureTag: 'Hausa',
  },
  {
    id: 'local-village',
    name: 'Local Area (Sand & Bumps)',
    hausaSubtitle: 'Karkara · Yashi da Gargada',
    description: 'Unpaved sandy Kano neighborhood roads with bumps, goats, chickens, dogs, and roadside pepper & fruit tables.',
    spawnX: -240,
    spawnZ: 120,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.55,
    recommendedTime: 'DAY',
    difficulty: 'Hard',
    sponsorBadge: 'Sand & Bumps',
    cultureTag: 'Hausa',
  },
  {
    id: 'eko-owambe',
    name: 'Yoruba Owambe Sprint',
    hausaSubtitle: 'Ẹ Káàbọ̀ · Eko Style',
    description: 'High-energy GRA-to-Sabon Gari Owambe party runs rewarding quick smooth driving.',
    spawnX: 60,
    spawnZ: 60,
    spawnHeading: Math.PI,
    fareMultiplier: 1.45,
    recommendedTime: 'SUNSET',
    difficulty: 'Medium',
    sponsorBadge: 'Yoruba Challenge',
    cultureTag: 'Yoruba',
  },
  // --- 53 Additional Kano Markets, Ancient Gates, Landmarks, LGAs, Expressways & Naija Cultural Routes (60 Total) ---
  {
    id: 'dawanau-grain-run',
    name: 'Dawanau Grain Run',
    hausaSubtitle: 'Kasuwar Dawanau',
    description: 'Heavy sack deliveries through West Africa’s largest grain market corridor.',
    spawnX: -240,
    spawnZ: -180,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.5,
    recommendedTime: 'DAY',
    difficulty: 'Hard',
    sponsorBadge: 'Market #1',
    cultureTag: 'Hausa',
  },
  {
    id: 'kantin-kwari-textile',
    name: 'Kantin Kwari Textile Loop',
    hausaSubtitle: 'Kasuwar Kwari · Yadi',
    description: 'Tight alley maneuvers between lace and fabric stalls across Kantin Kwari.',
    spawnX: 60,
    spawnZ: -120,
    spawnHeading: 0,
    fareMultiplier: 1.45,
    recommendedTime: 'DAY',
    difficulty: 'Hard',
    sponsorBadge: 'Market #3',
    cultureTag: 'Hausa',
  },
  {
    id: 'wambai-hardware-dash',
    name: 'Wambai Market Dash',
    hausaSubtitle: 'Kasuwar Wambai',
    description: 'Weave past traders and wheelbarrows along bustling Wambai avenue.',
    spawnX: -60,
    spawnZ: -60,
    spawnHeading: -Math.PI / 2,
    fareMultiplier: 1.4,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Market #5',
    cultureTag: 'Hausa',
  },
  {
    id: 'singer-provisions',
    name: 'Singer Provisions Run',
    hausaSubtitle: 'Kasuwar Singer',
    description: 'Wholesale grocery pickups serving shops from Singer to Fagge.',
    spawnX: 60,
    spawnZ: -60,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.35,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Market #6',
    cultureTag: 'Igbo',
  },
  {
    id: 'kofar-wambai-clothes',
    name: 'Kofar Wambai Fashion',
    hausaSubtitle: 'Kasuwar Kofar Wambai',
    description: 'Fast short hops carrying shoe and garment buyers across Kofar Wambai.',
    spawnX: -120,
    spawnZ: -120,
    spawnHeading: 0,
    fareMultiplier: 1.35,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Market #7',
    cultureTag: 'Hausa',
  },
  {
    id: 'farm-centre-gsm',
    name: 'Farm Centre GSM Blitz',
    hausaSubtitle: 'Kasuwar Wayoyi',
    description: 'High-demand phone & laptop tech commuter rush at Farm Centre GSM hub.',
    spawnX: 180,
    spawnZ: 60,
    spawnHeading: Math.PI,
    fareMultiplier: 1.45,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Market #8',
    cultureTag: 'Igbo',
  },
  {
    id: 'galadima-spice-way',
    name: 'Galadima Spice Run',
    hausaSubtitle: 'Kasuwar Galadima',
    description: 'Bright afternoon errands linking tailors, spice sellers, and Fagge homes.',
    spawnX: 120,
    spawnZ: -180,
    spawnHeading: Math.PI,
    fareMultiplier: 1.35,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Market #9',
    cultureTag: 'Yoruba',
  },
  {
    id: 'yankaba-produce-dawn',
    name: 'Yankaba Tomato Dawn',
    hausaSubtitle: 'Kasuwar Yankaba',
    description: 'Early-morning produce sprint hauling fresh tomato baskets before sunrise rush.',
    spawnX: 180,
    spawnZ: -120,
    spawnHeading: -Math.PI / 2,
    fareMultiplier: 1.5,
    recommendedTime: 'DAWN',
    difficulty: 'Hard',
    sponsorBadge: 'Market #10',
    cultureTag: 'Hausa',
  },
  {
    id: 'gidan-rumfa-palace',
    name: 'Gidan Rumfa Palace Tour',
    hausaSubtitle: 'Fadar Sarkin Kano',
    description: 'Smooth royal parade route past the historic 15th-century Emir’s Palace walls.',
    spawnX: -60,
    spawnZ: -120,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.25,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'Heritage',
    cultureTag: 'Hausa',
  },
  {
    id: 'gidan-makama-museum',
    name: 'Gidan Makama Heritage',
    hausaSubtitle: 'Gidan Tarihi',
    description: 'Cultural sightseeing pickups between Kano Museum and old mud-wall avenues.',
    spawnX: -90,
    spawnZ: -92,
    spawnHeading: 0,
    fareMultiplier: 1.2,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'Landmark',
    cultureTag: 'Hausa',
  },
  {
    id: 'kano-central-mosque',
    name: 'Central Mosque Friday Run',
    hausaSubtitle: 'Babban Masallacin Kano',
    description: 'Calm, respectful Friday commuter flow around Mandawari and Central Mosque.',
    spawnX: -60,
    spawnZ: -180,
    spawnHeading: Math.PI,
    fareMultiplier: 1.3,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'Landmark',
    cultureTag: 'Hausa',
  },
  {
    id: 'ado-bayero-mall',
    name: 'Ado Bayero Mall Express',
    hausaSubtitle: 'Shoprite · Zoo Rd',
    description: 'Modern shoppers hopping from Ado Bayero Mall straight to Nassarawa GRA.',
    spawnX: 44,
    spawnZ: 152,
    spawnHeading: 0,
    fareMultiplier: 1.3,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'Landmark',
    cultureTag: 'Yoruba',
  },
  {
    id: 'kofar-nassarawa-bridge',
    name: 'Kofar Nassarawa Archway',
    hausaSubtitle: 'Gadar Kofar Nassarawa',
    description: 'Signature gate crossing through yellow-and-green Keke congestion.',
    spawnX: 0,
    spawnZ: 0,
    spawnHeading: Math.PI,
    fareMultiplier: 1.25,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'City Gate',
    cultureTag: 'Hausa',
  },
  {
    id: 'kofar-dan-agundi',
    name: 'Kofar Dan Agundi Gate',
    hausaSubtitle: 'Kofar Tarihi 1499',
    description: 'Cruise the rebuilt crimson-and-white ancient gate boulevard with wide views.',
    spawnX: 0,
    spawnZ: -144,
    spawnHeading: 0,
    fareMultiplier: 1.25,
    recommendedTime: 'SUNSET',
    difficulty: 'Easy',
    sponsorBadge: 'City Gate',
    cultureTag: 'Hausa',
  },
  {
    id: 'kofar-naisa-wall',
    name: 'Kofar Na’isa City Wall',
    hausaSubtitle: 'Ganuwar Kano',
    description: 'Scenic perimeter run tracing the towering ancient earthen walls of Kano.',
    spawnX: -180,
    spawnZ: -120,
    spawnHeading: 0,
    fareMultiplier: 1.3,
    recommendedTime: 'SUNSET',
    difficulty: 'Medium',
    sponsorBadge: 'City Gate',
    cultureTag: 'Hausa',
  },
  {
    id: 'kofar-mata-indigo',
    name: 'Kofar Mata Dye Pits',
    hausaSubtitle: 'Kududdufin Rini',
    description: 'Historic artisan shuttle connecting indigo dyers to Kurmi Market stalls.',
    spawnX: -60,
    spawnZ: -240,
    spawnHeading: Math.PI,
    fareMultiplier: 1.35,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Heritage',
    cultureTag: 'Hausa',
  },
  {
    id: 'airport-express-maki',
    name: 'MAKIA Airport Express',
    hausaSubtitle: 'Filin Jirgin Saman Kano',
    description: 'Executive traveler pickups from Mallam Aminu Kano International Airport.',
    spawnX: 150,
    spawnZ: 150,
    spawnHeading: -Math.PI / 2,
    fareMultiplier: 1.5,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Expressway',
    cultureTag: 'Igbo',
  },
  {
    id: 'airport-night-flight',
    name: 'Night Arrival Shuttle',
    hausaSubtitle: 'Tashin Jirgin Dare',
    description: 'Catch late-night flight passengers heading from the terminal to GRA hotels.',
    spawnX: 120,
    spawnZ: 180,
    spawnHeading: Math.PI,
    fareMultiplier: 1.6,
    recommendedTime: 'NIGHT',
    difficulty: 'Hard',
    sponsorBadge: 'Night Shift',
    cultureTag: 'Yoruba',
  },
  {
    id: 'sufi-mart-boulevard',
    name: 'Sufi Mart Hypermarket',
    hausaSubtitle: 'Kantin Sufi · Zoo Rd',
    description: 'Family shopping bags run across wide paved boulevards by Sufi Mart.',
    spawnX: -90,
    spawnZ: 30,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.2,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'Plaza Run',
    cultureTag: 'Hausa',
  },
  {
    id: 'dala-hill-ascent',
    name: 'Dala Hill Gate Loop',
    hausaSubtitle: 'Dutsen Dala',
    description: 'Tight residential turns beneath the legendary hill that birthed Kano.',
    spawnX: -240,
    spawnZ: 120,
    spawnHeading: 0,
    fareMultiplier: 1.4,
    recommendedTime: 'DAWN',
    difficulty: 'Hard',
    sponsorBadge: 'Heritage',
    cultureTag: 'Hausa',
  },
  {
    id: 'goron-dutse-ridge',
    name: 'Goron Dutse Breeze',
    hausaSubtitle: 'Unguwar Goron Dutse',
    description: 'Morning residential hustle winding out of Goron Dutse toward city center.',
    spawnX: -240,
    spawnZ: 0,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.35,
    recommendedTime: 'DAWN',
    difficulty: 'Medium',
    cultureTag: 'Hausa',
  },
  {
    id: 'bompai-industrial',
    name: 'Bompai Factory Shift',
    hausaSubtitle: 'Masana’antar Bompai',
    description: 'Carry morning factory workers on wide industrial boulevards in Bompai.',
    spawnX: 240,
    spawnZ: 240,
    spawnHeading: Math.PI,
    fareMultiplier: 1.3,
    recommendedTime: 'DAWN',
    difficulty: 'Easy',
    sponsorBadge: 'Industrial',
    cultureTag: 'Igbo',
  },
  {
    id: 'sharada-estate-run',
    name: 'Sharada Estate Hustle',
    hausaSubtitle: 'Yankin Sharada',
    description: 'Busy commuter run between Sharada factories and Kofar Dan Agundi.',
    spawnX: -180,
    spawnZ: 180,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.35,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    cultureTag: 'Hausa',
  },
  {
    id: 'challawa-gorge-road',
    name: 'Challawa River Express',
    hausaSubtitle: 'Hanyar Challawa',
    description: 'High-speed outskirts cruise along smooth sandy-verge arterial roads.',
    spawnX: -240,
    spawnZ: 240,
    spawnHeading: 0,
    fareMultiplier: 1.4,
    recommendedTime: 'SUNSET',
    difficulty: 'Medium',
    sponsorBadge: 'Expressway',
    cultureTag: 'Hausa',
  },
  {
    id: 'nassarawa-gra-vip',
    name: 'Nassarawa GRA VIP Run',
    hausaSubtitle: 'Unguwar GRA',
    description: 'Smooth executive drops between leafy villas, banks, and government lodges.',
    spawnX: 120,
    spawnZ: 120,
    spawnHeading: -Math.PI / 2,
    fareMultiplier: 1.3,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    cultureTag: 'Yoruba',
  },
  {
    id: 'tarauni-growth-strip',
    name: 'Tarauni New City Loop',
    hausaSubtitle: 'Ƙaramar Hukumar Tarauni',
    description: 'Fast-growing urban strip filled with schools, shops, and nonstop hails.',
    spawnX: 180,
    spawnZ: 120,
    spawnHeading: Math.PI,
    fareMultiplier: 1.3,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    cultureTag: 'Yoruba',
  },
  {
    id: 'fagge-business-core',
    name: 'Fagge Commercial Spine',
    hausaSubtitle: 'Kasuwancin Fagge',
    description: 'Weave between plazas, provision shops, and traders along central Fagge.',
    spawnX: 60,
    spawnZ: -180,
    spawnHeading: 0,
    fareMultiplier: 1.4,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    cultureTag: 'Igbo',
  },
  {
    id: 'gwale-residential',
    name: 'Gwale Morning Rush',
    hausaSubtitle: 'Unguwar Gwale',
    description: 'School-run pickups through lively Gwale neighborhoods toward town.',
    spawnX: -120,
    spawnZ: 60,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.25,
    recommendedTime: 'DAWN',
    difficulty: 'Easy',
    cultureTag: 'Hausa',
  },
  {
    id: 'ungogo-campus-road',
    name: 'Ungogo Expansion Express',
    hausaSubtitle: 'Hanyar Ungogo',
    description: 'Long open stretches ideal for top-gear speed runs and clean drifting.',
    spawnX: -120,
    spawnZ: -240,
    spawnHeading: Math.PI,
    fareMultiplier: 1.3,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    cultureTag: 'Hausa',
  },
  {
    id: 'kumbotso-highway',
    name: 'Kumbotso Transit Loop',
    hausaSubtitle: 'Ƙaramar Hukumar Kumbotso',
    description: 'Fast southern corridor connecting markets, estates, and workshops.',
    spawnX: 60,
    spawnZ: 240,
    spawnHeading: Math.PI,
    fareMultiplier: 1.35,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    cultureTag: 'Yoruba',
  },
  {
    id: 'buk-old-site',
    name: 'BUK Old Site Shuttle',
    hausaSubtitle: 'Jami’ar Bayero (Tsohuwa)',
    description: 'Quick student hops between lecture halls, hostels, and Kofar Kabuga.',
    spawnX: -180,
    spawnZ: 0,
    spawnHeading: 0,
    fareMultiplier: 1.3,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    cultureTag: 'Hausa',
  },
  {
    id: 'buk-new-site',
    name: 'BUK New Site Express',
    hausaSubtitle: 'Jami’ar Bayero (Sabuwa)',
    description: 'High-speed avenue run built for students racing morning lectures.',
    spawnX: -240,
    spawnZ: 60,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.4,
    recommendedTime: 'DAWN',
    difficulty: 'Medium',
    cultureTag: 'Yoruba',
  },
  {
    id: 'murtala-hospital-run',
    name: 'Murtala Hospital Emergency',
    hausaSubtitle: 'Asibitin Murtala',
    description: 'Swift smooth driving along Murtala Mohammed Way delivering urgent riders.',
    spawnX: -60,
    spawnZ: 0,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.4,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    cultureTag: 'Hausa',
  },
  {
    id: 'bata-night-junction',
    name: 'Bata Junction Night Rush',
    hausaSubtitle: 'Mahadar Bata',
    description: 'Lit up by golden streetlights and traffic lights after sunset.',
    spawnX: 60,
    spawnZ: 0,
    spawnHeading: -Math.PI / 2,
    fareMultiplier: 1.5,
    recommendedTime: 'NIGHT',
    difficulty: 'Hard',
    sponsorBadge: 'Night Shift',
    cultureTag: 'Yoruba',
  },
  {
    id: 'france-road-igbo-hub',
    name: 'France Road Traders Run',
    hausaSubtitle: 'Nnọọ · France Road',
    description: 'Nonstop auto-parts and electronics buyers hustling along France Road.',
    spawnX: 120,
    spawnZ: 0,
    spawnHeading: Math.PI,
    fareMultiplier: 1.45,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Igbo Hub',
    cultureTag: 'Igbo',
  },
  {
    id: 'new-road-yoruba-night',
    name: 'New Road Nightlife Sprint',
    hausaSubtitle: 'Ẹ Káalẹ́ · Sabon Gari',
    description: 'Vibrant neon-lit night pickups between suya spots and music lounges.',
    spawnX: 180,
    spawnZ: 0,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.55,
    recommendedTime: 'NIGHT',
    difficulty: 'Hard',
    sponsorBadge: 'Yoruba Night',
    cultureTag: 'Yoruba',
  },
  {
    id: 'ibrahim-taiwo-express',
    name: 'Ibrahim Taiwo Way',
    hausaSubtitle: 'Hanyar Ibrahim Taiwo',
    description: 'Fast commercial spine lined with banks, shops, and yellow Kekes.',
    spawnX: 0,
    spawnZ: -60,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.3,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    cultureTag: 'Igbo',
  },
  {
    id: 'zaria-road-highway',
    name: 'Zaria Road Fast Lane',
    hausaSubtitle: 'Hanyar Zariya',
    description: 'Long straightaways over the flyover built for maximum Keke speed.',
    spawnX: 0,
    spawnZ: 180,
    spawnHeading: 0,
    fareMultiplier: 1.35,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    sponsorBadge: 'Race Strip',
    cultureTag: 'Hausa',
  },
  {
    id: 'katsina-road-stretch',
    name: 'Katsina Road Run',
    hausaSubtitle: 'Hanyar Katsina',
    description: 'Northern trade avenue pushing steady traffic and rewarding smooth pacing.',
    spawnX: 0,
    spawnZ: -240,
    spawnHeading: 0,
    fareMultiplier: 1.35,
    recommendedTime: 'SUNSET',
    difficulty: 'Medium',
    cultureTag: 'Hausa',
  },
  {
    id: 'maiduguri-road-sprint',
    name: 'Maiduguri Road Sprint',
    hausaSubtitle: 'Hanyar Maiduguri',
    description: 'Broad eastern highway ideal for high-combo passenger drops.',
    spawnX: 240,
    spawnZ: 0,
    spawnHeading: -Math.PI / 2,
    fareMultiplier: 1.4,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    cultureTag: 'Igbo',
  },
  {
    id: 'hotoro-roundabout-drift',
    name: 'Hotoro Roundabout Drift',
    hausaSubtitle: 'Zagayen Hotoro',
    description: 'Wide intersections designed for crisp controlled corner slides.',
    spawnX: 240,
    spawnZ: 120,
    spawnHeading: Math.PI,
    fareMultiplier: 1.45,
    recommendedTime: 'SUNSET',
    difficulty: 'Medium',
    sponsorBadge: 'Drift Run',
    cultureTag: 'Yoruba',
  },
  {
    id: 'gyadi-gyadi-loop',
    name: 'Gyadi-Gyadi Estate Loop',
    hausaSubtitle: 'Unguwar Gyadi-Gyadi',
    description: 'Smooth neighborhood commutes connecting plazas and Rufaidah spots.',
    spawnX: 120,
    spawnZ: 60,
    spawnHeading: 0,
    fareMultiplier: 1.25,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    cultureTag: 'Yoruba',
  },
  {
    id: 'yakasai-alley-maze',
    name: 'Yakasai Market Alleys',
    hausaSubtitle: 'Cikin Yakasai',
    description: 'Tight historic city streets demanding calm throttle and sharp steering.',
    spawnX: -60,
    spawnZ: -120,
    spawnHeading: Math.PI,
    fareMultiplier: 1.5,
    recommendedTime: 'DAY',
    difficulty: 'Hard',
    sponsorBadge: 'Tight Road',
    cultureTag: 'Hausa',
  },
  {
    id: 'mandawari-old-town',
    name: 'Mandawari Old Town',
    hausaSubtitle: 'Unguwar Mandawari',
    description: 'Classic terracotta homes, goats, and warm evening neighborhood hails.',
    spawnX: -180,
    spawnZ: -60,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.35,
    recommendedTime: 'SUNSET',
    difficulty: 'Medium',
    cultureTag: 'Hausa',
  },
  {
    id: 'sallah-durbar-night',
    name: 'Sallah Durbar Lights',
    hausaSubtitle: 'Hawan Daushe · Dare',
    description: 'Festive golden night circuit passing palace gates and glowing underpasses.',
    spawnX: -60,
    spawnZ: 120,
    spawnHeading: 0,
    fareMultiplier: 1.55,
    recommendedTime: 'NIGHT',
    difficulty: 'Hard',
    sponsorBadge: 'Festival',
    cultureTag: 'Hausa',
  },
  {
    id: 'alaba-igbo-express',
    name: 'Igbo Electronics Express',
    hausaSubtitle: 'Jisi Ike · GSM Plaza',
    description: 'Link Farm Centre GSM Hub to Sabon Gari plazas for peak merchant payouts.',
    spawnX: 180,
    spawnZ: 180,
    spawnHeading: Math.PI,
    fareMultiplier: 1.5,
    recommendedTime: 'DAY',
    difficulty: 'Hard',
    sponsorBadge: 'Igbo Challenge',
    cultureTag: 'Igbo',
  },
  {
    id: 'onitsha-trader-loop',
    name: 'Oga Wholesale Loop',
    hausaSubtitle: 'Daalụ · Kasuwanci',
    description: 'Chain fast back-to-back wholesale market pickups across eastern Kano.',
    spawnX: 240,
    spawnZ: -120,
    spawnHeading: Math.PI,
    fareMultiplier: 1.45,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Igbo Challenge',
    cultureTag: 'Igbo',
  },
  {
    id: 'enugu-hill-cruise',
    name: 'Coal City Style Cruise',
    hausaSubtitle: 'Igbo Smooth Ride',
    description: 'Careful, zero-scratch executive rides paying maximum hospitality tips.',
    spawnX: 60,
    spawnZ: 180,
    spawnHeading: 0,
    fareMultiplier: 1.35,
    recommendedTime: 'SUNSET',
    difficulty: 'Easy',
    cultureTag: 'Igbo',
  },
  {
    id: 'lagos-danfo-blitz',
    name: 'Eko-Kano Danfo Blitz',
    hausaSubtitle: 'Ẹ Ku Iṣẹ́ · Fast Lane',
    description: 'Bring Lagos hustle speed to Kano avenues without hitting KAROTA checkpoints.',
    spawnX: 120,
    spawnZ: 240,
    spawnHeading: Math.PI,
    fareMultiplier: 1.5,
    recommendedTime: 'DAY',
    difficulty: 'Hard',
    sponsorBadge: 'Yoruba Challenge',
    cultureTag: 'Yoruba',
  },
  {
    id: 'ibadan-amala-run',
    name: 'Yoruba Street Food Run',
    hausaSubtitle: 'Amala · Suya · Shayi',
    description: 'Evening food-spot pickups across GRA, Sabon Gari, and Bata junction.',
    spawnX: 180,
    spawnZ: -60,
    spawnHeading: Math.PI,
    fareMultiplier: 1.4,
    recommendedTime: 'SUNSET',
    difficulty: 'Medium',
    sponsorBadge: 'Yoruba Challenge',
    cultureTag: 'Yoruba',
  },
  {
    id: 'abeokuta-smooth-vip',
    name: 'Agbada VIP Smooth Run',
    hausaSubtitle: 'Oṣé Gan · Zero Bumps',
    description: 'Keep Owambe guests spotless across smooth good-road boulevards.',
    spawnX: 60,
    spawnZ: 120,
    spawnHeading: Math.PI,
    fareMultiplier: 1.35,
    recommendedTime: 'DAY',
    difficulty: 'Easy',
    cultureTag: 'Yoruba',
  },
  {
    id: 'keke-ring-circuit',
    name: 'Kano Ring Race Circuit',
    hausaSubtitle: 'Gasar Zagayen Kano',
    description: 'Full-city speedway ring designed for Keke NAPEP Race Challenge glory.',
    spawnX: 0,
    spawnZ: -180,
    spawnHeading: Math.PI / 2,
    fareMultiplier: 1.5,
    recommendedTime: 'DAY',
    difficulty: 'Medium',
    sponsorBadge: 'Race Circuit',
    cultureTag: 'Hausa',
  },
  {
    id: 'grand-naija-tour',
    name: 'Grand Naija Unity Tour',
    hausaSubtitle: 'Hausa · Yoruba · Igbo',
    description: 'Ultimate cross-city showcase linking Kurmi, Sabon Gari, Flyover & Airport.',
    spawnX: 0,
    spawnZ: 60,
    spawnHeading: 0,
    fareMultiplier: 1.65,
    recommendedTime: 'SUNSET',
    difficulty: 'Hard',
    sponsorBadge: 'Unity Championship',
    cultureTag: 'Hausa',
  },
];

export const NIGERIA_LOCATION_SUGGESTIONS: string[] = [
  'Kano Municipal',
  'Sabon Gari, Kano',
  'Nassarawa GRA, Kano',
  'Zoo Road, Kano',
  'Kurmi Market, Kano',
  'Fagge, Kano',
  'Gwale, Kano',
  'Tarauni, Kano',
  'Dala, Kano',
  'Ungogo, Kano',
  'Kumbotso, Kano',
  'Wudil, Kano',
  'Bichi, Kano',
  'Lagos',
  'Abuja',
  'Kaduna',
  'Zaria',
  'Enugu',
  'Onitsha',
  'Ibadan',
  'Port Harcourt',
  'Jos',
  'Maiduguri',
  'Sokoto',
];

export const LOCAL_AREA_BOUNDS = {
  minX: -360,
  maxX: -155,
  minZ: 25,
  maxZ: 245,
};

export function isPointInLocalSandArea(x: number, z: number): boolean {
  return (
    x >= LOCAL_AREA_BOUNDS.minX &&
    x <= LOCAL_AREA_BOUNDS.maxX &&
    z >= LOCAL_AREA_BOUNDS.minZ &&
    z <= LOCAL_AREA_BOUNDS.maxZ
  );
}

/**
 * Natural undulating sand bump height in the Local Area (0 outside sandy local zone).
 */
export function getLocalAreaBumpY(x: number, z: number): number {
  if (!isPointInLocalSandArea(x, z)) return 0;
  const w1 = Math.sin(x * 0.14) * Math.cos(z * 0.11);
  const w2 = Math.sin((x + z) * 0.23);
  return Math.max(0, (w1 * 0.55 + w2 * 0.45) * 0.22);
}

export type KanoShopKind =
  | 'plaza'
  | 'rufaidah'
  | 'provision'
  | 'pepper-table'
  | 'fruit-table'
  | 'meat-table';

export interface KanoShopSpot {
  kind: KanoShopKind;
  x: number;
  z: number;
  rotY: number;
  title?: string;
}

/**
 * Curated Kano roadside commerce: shopping plazas, Rufaidah Yoghurt depots,
 * provision stores, and roadside tables selling pepper, dates, guava, fruits & meat.
 */
export const KANO_SHOPS_AND_PLAZAS: KanoShopSpot[] = [
  // Zoo Road wide service boulevard & Kofar Nassarawa showcase
  { kind: 'plaza', x: 28, z: 36, rotY: -Math.PI / 2, title: 'KANO CITY PLAZA' },
  { kind: 'rufaidah', x: -24.5, z: 46, rotY: Math.PI / 2 },
  { kind: 'provision', x: 24.5, z: 72, rotY: -Math.PI / 2 },
  { kind: 'pepper-table', x: -22.2, z: 68, rotY: Math.PI / 2 },
  { kind: 'fruit-table', x: 22.2, z: 108, rotY: -Math.PI / 2 },
  { kind: 'meat-table', x: -22.2, z: 136, rotY: Math.PI / 2 },
  { kind: 'plaza', x: -28, z: 162, rotY: Math.PI / 2, title: 'ZOO ROAD COMPLEX' },
  { kind: 'rufaidah', x: 24.5, z: 196, rotY: -Math.PI / 2 },

  // Kurmi Market & Sabon Gari bustling commercial strips
  { kind: 'pepper-table', x: -108, z: -48, rotY: Math.PI },
  { kind: 'fruit-table', x: -132, z: -48, rotY: Math.PI },
  { kind: 'meat-table', x: -108, z: -72, rotY: 0 },
  { kind: 'provision', x: -132, z: -72, rotY: 0 },
  { kind: 'plaza', x: 136, z: -26, rotY: Math.PI, title: 'SABON GARI PLAZA' },
  { kind: 'rufaidah', x: 106, z: -24, rotY: 0 },
  { kind: 'fruit-table', x: 108, z: -50, rotY: Math.PI },
  { kind: 'meat-table', x: 132, z: -50, rotY: Math.PI },

  // Central Kofar Nassarawa roadside tables
  { kind: 'provision', x: 12, z: -12, rotY: -Math.PI / 2 },
  { kind: 'pepper-table', x: -12, z: -8, rotY: Math.PI / 2 },
  { kind: 'fruit-table', x: 11.5, z: 10, rotY: -Math.PI / 2 },

  // Local Sand & Bumps Area (Dala / Karkara neighborhood)
  { kind: 'provision', x: -224, z: 104, rotY: 0 },
  { kind: 'pepper-table', x: -234, z: 108, rotY: 0 },
  { kind: 'fruit-table', x: -246, z: 108, rotY: 0 },
  { kind: 'meat-table', x: -258, z: 108, rotY: 0 },
  { kind: 'rufaidah', x: -216, z: 134, rotY: Math.PI },
  { kind: 'pepper-table', x: -200, z: 132, rotY: Math.PI },
  { kind: 'fruit-table', x: -270, z: 132, rotY: Math.PI },
];

export const NAIJA_CHALLENGES: NaijaChallenge[] = [
  // Hausa Challenge Series
  {
    id: 'ng-hausa-1',
    culture: 'Hausa',
    greeting: 'Barka da Zuwa!',
    title: 'Kasuwar Kurmi Opener',
    subtitle: 'Complete 2 passenger pickups in Kano.',
    description: 'Pick up waiting passengers waving under roadside PICKUP signs and deliver safely.',
    accentHex: '#10b981',
    routeId: 'kurmi-rush',
    target: 2,
    rewardCash: 2000,
    rewardXp: 160,
    metric: 'trips',
  },
  {
    id: 'ng-hausa-2',
    culture: 'Hausa',
    greeting: 'Sannu da Aiki!',
    title: 'Emir Palace Cruiser',
    subtitle: 'Drive 1.2 km across Kano avenues.',
    description: 'Cruise from Kofar Nassarawa over the Zoo Road Flyover and through old city gates.',
    accentHex: '#10b981',
    routeId: 'zoo-road',
    target: 1.2,
    rewardCash: 2500,
    rewardXp: 200,
    metric: 'distanceKm',
  },
  {
    id: 'ng-hausa-3',
    culture: 'Hausa',
    greeting: 'Allah ya Bada Sa’a!',
    title: 'Sallah Durbar Legend',
    subtitle: 'Finish 2 trips after dark.',
    description: 'Navigate Kano by warm streetlight glow during evening and night rush.',
    accentHex: '#10b981',
    routeId: 'kurmi-rush',
    target: 2,
    rewardCash: 3600,
    rewardXp: 280,
    metric: 'nightTrips',
  },
  // Yoruba Challenge Series
  {
    id: 'ng-yoruba-1',
    culture: 'Yoruba',
    greeting: 'Ẹ Káàbọ̀!',
    title: 'Eko-Kano Hustle Drift',
    subtitle: 'Hold controlled drifts for 60 m.',
    description: 'Show Danfo-style agility around Kano roundabouts without bumping traffic.',
    accentHex: '#f59e0b',
    routeId: 'eko-owambe',
    target: 60,
    rewardCash: 2200,
    rewardXp: 180,
    metric: 'driftMeters',
  },
  {
    id: 'ng-yoruba-2',
    culture: 'Yoruba',
    greeting: 'Ẹ Ku Iṣẹ́!',
    title: 'Owambe VIP Smooth Ride',
    subtitle: 'Deliver 2 smooth high-quality trips.',
    description: 'Keep your ride quality smooth so party guests arrive fresh in their agbada.',
    accentHex: '#f59e0b',
    routeId: 'eko-owambe',
    target: 2,
    rewardCash: 3000,
    rewardXp: 240,
    metric: 'smoothTrips',
  },
  {
    id: 'ng-yoruba-3',
    culture: 'Yoruba',
    greeting: 'Oṣé Gan!',
    title: 'Baba Alaye Earnings',
    subtitle: 'Earn ₦5,000 total hustle cash.',
    description: 'Stack trips, tips, and surge fares to top the local operator earnings board.',
    accentHex: '#f59e0b',
    routeId: 'eko-owambe',
    target: 5000,
    rewardCash: 4000,
    rewardXp: 320,
    metric: 'earnings',
  },
  // Igbo Challenge Series
  {
    id: 'ng-igbo-1',
    culture: 'Igbo',
    greeting: 'Nnọọ!',
    title: 'Sabon Gari Market Hustle',
    subtitle: 'Earn ₦2,500 in passenger fares.',
    description: 'Run nonstop trader drops around Sabon Gari to build your business capital.',
    accentHex: '#38bdf8',
    routeId: 'sabon-gari',
    target: 2500,
    rewardCash: 2600,
    rewardXp: 210,
    metric: 'earnings',
  },
  {
    id: 'ng-igbo-2',
    culture: 'Igbo',
    greeting: 'Daalụ!',
    title: 'Oga Fleet Builder',
    subtitle: 'Complete 4 total passenger trips.',
    description: 'Serve buyers, artisans, and students across Kano to unlock bigger fares.',
    accentHex: '#38bdf8',
    routeId: 'sabon-gari',
    target: 4,
    rewardCash: 3400,
    rewardXp: 280,
    metric: 'trips',
  },
  {
    id: 'ng-igbo-3',
    culture: 'Igbo',
    greeting: 'Jisi Ike!',
    title: 'Zero-Scratch Commerce',
    subtitle: 'Complete 3 smooth deliveries.',
    description: 'Protect fragile market cargo and earn maximum 5-star tips every trip.',
    accentHex: '#38bdf8',
    routeId: 'sabon-gari',
    target: 3,
    rewardCash: 4200,
    rewardXp: 340,
    metric: 'smoothTrips',
  },
];

export const RIVAL_DRIVERS: LeaderboardRival[] = [
  { name: 'Bala T.', district: 'Sabon Gari', earnings: 24500, trips: 34, rating: 4.9 },
  { name: 'Sadiq M.', district: 'Kofar Nassarawa', earnings: 18200, trips: 26, rating: 4.8 },
  { name: 'Ibrahim A.', district: 'Zoo Road', earnings: 12600, trips: 19, rating: 4.7 },
  { name: 'Aisha K.', district: 'Nassarawa GRA', earnings: 8400, trips: 13, rating: 4.9 },
  { name: 'Musa D.', district: 'Kurmi Market', earnings: 4900, trips: 8, rating: 4.5 },
  { name: 'Lawal G.', district: 'Dala Hill Gate', earnings: 2200, trips: 4, rating: 4.4 },
];

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'keke-classic',
    name: 'Kano Standard',
    subtitle: 'Reliable daily Adaidaita Sahu built for tight Kurmi alleys.',
    price: 0,
    unlockLevel: 1,
    maxSpeed: 29,
    accel: 21,
    handling: 2.55,
    braking: 28,
    fuelCapacity: 100,
    durability: 100,
    defaultPaintId: 'kano-yellow',
    bodyStyle: 'classic',
    canopyAccent: '#15803d',
  },
  {
    id: 'keke-express',
    name: 'Express Turbo',
    subtitle: 'Tuned twin-spark 220cc tricycle for fast Sabon Gari runs.',
    price: 4500,
    unlockLevel: 2,
    maxSpeed: 35,
    accel: 26,
    handling: 2.85,
    braking: 32,
    fuelCapacity: 115,
    durability: 115,
    defaultPaintId: 'harmattan-gold',
    bodyStyle: 'sport',
    canopyAccent: '#b45309',
  },
  {
    id: 'keke-executive',
    name: 'Nassarawa Exec',
    subtitle: 'Plush canopy suspension that boosts passenger ride quality.',
    price: 11000,
    unlockLevel: 4,
    maxSpeed: 38,
    accel: 28,
    handling: 3.05,
    braking: 34,
    fuelCapacity: 135,
    durability: 140,
    defaultPaintId: 'emerald-vip',
    bodyStyle: 'executive',
    canopyAccent: '#0f766e',
  },
  {
    id: 'keke-royal',
    name: 'Emirate Royal',
    subtitle: 'Flagship touring trike finished with brass trim and wide tires.',
    price: 22000,
    unlockLevel: 6,
    maxSpeed: 42,
    accel: 32,
    handling: 3.25,
    braking: 38,
    fuelCapacity: 160,
    durability: 165,
    defaultPaintId: 'royal-burgundy',
    bodyStyle: 'royal',
    canopyAccent: '#d97706',
  },
];

export const PAINT_FINISHES: PaintFinish[] = [
  {
    id: 'kano-yellow',
    name: 'Kano Classic Yellow',
    bodyHex: '#eab308',
    canopyHex: '#15803d',
    trimHex: '#1f2937',
    price: 0,
    tier: 'Standard',
    description: 'Signature street yellow with forest green canopy stripe.',
    cosmeticOnly: true,
  },
  {
    id: 'harmattan-gold',
    name: 'Harmattan Gold',
    bodyHex: '#d97706',
    canopyHex: '#292524',
    trimHex: '#fbbf24',
    price: 1200,
    tier: 'Standard',
    description: 'Warm amber lacquer inspired by Kano sunset dust.',
    cosmeticOnly: true,
  },
  {
    id: 'emerald-vip',
    name: 'Kofar Emerald',
    bodyHex: '#047857',
    canopyHex: '#f5f0e6',
    trimHex: '#eab308',
    price: 2400,
    tier: 'Metallic',
    description: 'Deep metallic green with cream sun canopy.',
    cosmeticOnly: true,
  },
  {
    id: 'indigo-dye',
    name: 'Kofar Mata Indigo',
    bodyHex: '#1d4ed8',
    canopyHex: '#e2e8f0',
    trimHex: '#f59e0b',
    price: 3200,
    tier: 'Metallic',
    description: 'Homage to historic Kofar Mata indigo dye pits.',
    cosmeticOnly: true,
  },
  {
    id: 'royal-burgundy',
    name: 'Durbar Crimson',
    bodyHex: '#991b1b',
    canopyHex: '#f59e0b',
    trimHex: '#fef3c7',
    price: 4800,
    tier: 'Seasonal',
    description: 'Festival-grade crimson and gold Durbar parade livery.',
    cosmeticOnly: true,
  },
  {
    id: 'sahel-ivory',
    name: 'Sahel Ivory & Copper',
    bodyHex: '#e7e0d2',
    canopyHex: '#9a3412',
    trimHex: '#b45309',
    price: 3800,
    tier: 'Seasonal',
    description: 'Matte terracotta roof over crisp mud-plaster ivory.',
    cosmeticOnly: true,
  },
  {
    id: 'golden-keke',
    name: 'Golden Keke',
    bodyHex: '#f5b700',
    canopyHex: '#1c1917',
    trimHex: '#fef08a',
    price: 6500,
    tier: 'Seasonal',
    description: 'Brushed metallic gold body celebrating top Kano operators. Cosmetic only.',
    cosmeticOnly: true,
  },
  {
    id: 'northern-heritage',
    name: 'Northern Heritage Keke',
    bodyHex: '#065f46',
    canopyHex: '#d97706',
    trimHex: '#fef3c7',
    price: 5200,
    tier: 'Metallic',
    description: 'Emerald green & Arewa brass knot trim inspired by Emirate gates.',
    cosmeticOnly: true,
  },
  {
    id: 'kano-taxi-pack',
    name: 'Kano Taxi Pack',
    bodyHex: '#facc15',
    canopyHex: '#111827',
    trimHex: '#ffffff',
    price: 2900,
    tier: 'Standard',
    description: 'Classic high-visibility checker-accent commercial taxi livery.',
    cosmeticOnly: true,
  },
  {
    id: 'festival-paints',
    name: 'Festival Paints Pack',
    bodyHex: '#be123c',
    canopyHex: '#facc15',
    trimHex: '#10b981',
    price: 4500,
    tier: 'Seasonal',
    description: 'Vibrant Sallah & Hawan Daushe parade colors with zero stat changes.',
    cosmeticOnly: true,
  },
];

export const PASSENGER_NAMES = [
  'Amina B.',
  'Sani M.',
  'Fatima K.',
  'Ibrahim Y.',
  'Chinedu O.',
  'Ngozi E.',
  'Tunde A.',
  'Folake S.',
  'Zainab D.',
  'Emeka N.',
  'Yusuf A.',
  'Kemi B.',
  'Adaobi C.',
  'Musa G.',
  'Rukayya N.',
  'Segun O.',
  'Hadiza U.',
  'Obinna K.',
];

export const WEEKLY_CHALLENGES: ChallengeItem[] = [
  {
    id: 'wk-trips-5',
    title: 'Morning Rush Driver',
    description: 'Complete 5 passenger trips across Kano City.',
    target: 5,
    rewardCash: 1800,
    rewardXp: 160,
    metric: 'trips',
  },
  {
    id: 'wk-earn-5000',
    title: 'Sabon Gari Hustler',
    description: 'Earn ₦5,000 in cumulative fares.',
    target: 5000,
    rewardCash: 2200,
    rewardXp: 210,
    metric: 'earnings',
  },
  {
    id: 'wk-smooth-3',
    title: 'Five-Star Hospitality',
    description: 'Finish 3 smooth trips with minimal bumps.',
    target: 3,
    rewardCash: 2500,
    rewardXp: 240,
    metric: 'smoothTrips',
  },
  {
    id: 'wk-night-2',
    title: 'Night Shift Navigator',
    description: 'Complete 2 passenger trips after sunset.',
    target: 2,
    rewardCash: 2000,
    rewardXp: 200,
    metric: 'nightTrips',
  },
  {
    id: 'wk-dist-4',
    title: 'City Ring Cruiser',
    description: 'Drive 4 km around Kano streets.',
    target: 4,
    rewardCash: 1600,
    rewardXp: 140,
    metric: 'distanceKm',
  },
  {
    id: 'wk-drift-150',
    title: 'Roundabout Slide',
    description: 'Hold controlled drifts for 150 meters.',
    target: 150,
    rewardCash: 1900,
    rewardXp: 180,
    metric: 'driftMeters',
  },
];

export const DAILY_MISSIONS = [
  {
    id: 'daily-board-5',
    title: 'Pick up 4 passengers',
    description: 'Stay steady around Kano stops and serve 4 waiting riders.',
    target: 4,
    rewardCash: 1000,
    rewardXp: 100,
    metric: 'trips' as const,
  },
  {
    id: 'daily-smooth-3',
    title: 'Keep 2 smooth rides',
    description: 'Finish 2 clean trips with minimal pothole bumps or jolts.',
    target: 2,
    rewardCash: 1200,
    rewardXp: 120,
    metric: 'smoothTrips' as const,
  },
  {
    id: 'daily-dist-3',
    title: 'Cover 2.5 km across Kano',
    description: 'Explore Zoo Road, Kurmi, and Sabon Gari without wrecking.',
    target: 2.5,
    rewardCash: 1250,
    rewardXp: 130,
    metric: 'distanceKm' as const,
  },
];

export const WEEKLY_ALL_THREE_BONUS = {
  rewardCash: 4000,
  rewardXp: 600,
  streakSavers: 1,
  requiredCount: 3,
};

export const DRIVER_LEVEL_REWARDS = [
  { level: 2, label: 'Express Turbo Keke unlock + ₦1,200 respect bonus' },
  { level: 4, label: 'Nassarawa Exec Keke unlock + GRA VIP regulars' },
  { level: 6, label: 'Emirate Royal flagship Keke unlock + Union Senior' },
  { level: 9, label: 'Fleet Boss (Alhaji) title + peak tip blessings' },
  { level: 12, label: 'Park Special Badge + ₦3,500 milestone bonus' },
  { level: 24, label: 'Park Special Legend livery honor' },
];

export const ACHIEVEMENTS: AchievementItem[] = [
  { id: 'ach-first-fare', title: 'First Fare', description: 'Deliver your very first passenger.', target: 1, rewardCash: 600, rewardXp: 80, metric: 'trips' },
  { id: 'ach-five-fares', title: 'Park Regular', description: 'Complete 5 passenger trips.', target: 5, rewardCash: 1200, rewardXp: 120, metric: 'trips' },
  { id: 'ach-ten-fares', title: 'Trusted Driver', description: 'Complete 10 passenger trips.', target: 10, rewardCash: 3500, rewardXp: 320, metric: 'trips' },
  { id: 'ach-twentyfive-fares', title: 'Oga Driver', description: 'Complete 25 passenger trips across Kano.', target: 25, rewardCash: 5000, rewardXp: 450, metric: 'trips' },
  { id: 'ach-fifty-fares', title: 'Face of the Park', description: 'Complete 50 passenger trips.', target: 50, rewardCash: 8000, rewardXp: 700, metric: 'trips' },
  { id: 'ach-hundred-fares', title: 'Kano Road Master', description: 'Complete 100 lifetime passenger trips.', target: 100, rewardCash: 12000, rewardXp: 1000, metric: 'trips' },
  { id: 'ach-rep-48', title: 'Kano Legend', description: 'Maintain a 4.8+ passenger rating.', target: 4.8, rewardCash: 4000, rewardXp: 400, metric: 'reputation' },
  { id: 'ach-rep-49', title: 'Five-Star Spirit', description: 'Reach a 4.9+ passenger rating.', target: 4.9, rewardCash: 5500, rewardXp: 500, metric: 'reputation' },
  { id: 'ach-fleet-2', title: 'Fleet Starter', description: 'Own 2 Adaidaita Sahu vehicles.', target: 2, rewardCash: 3000, rewardXp: 260, metric: 'vehicles' },
  { id: 'ach-fleet-3', title: 'Park Owner', description: 'Own 3 Adaidaita Sahu vehicles.', target: 3, rewardCash: 5500, rewardXp: 480, metric: 'vehicles' },
  { id: 'ach-fleet-4', title: 'Full Garage Boss', description: 'Own all 4 Kano Run Keke models.', target: 4, rewardCash: 9000, rewardXp: 800, metric: 'vehicles' },
  { id: 'ach-level-2', title: 'Morning Starter', description: 'Reach Driver Level 2.', target: 2, rewardCash: 1000, rewardXp: 120, metric: 'level' },
  { id: 'ach-level-5', title: 'Senior Operator', description: 'Reach Driver Level 5.', target: 5, rewardCash: 5000, rewardXp: 500, metric: 'level' },
  { id: 'ach-level-10', title: 'Mission Master', description: 'Reach Driver Level 10.', target: 10, rewardCash: 10000, rewardXp: 900, metric: 'level' },
  { id: 'ach-streak-3', title: 'Consistent Hustle', description: 'Log in for a 3-day driving streak.', target: 3, rewardCash: 2500, rewardXp: 220, metric: 'streak' },
  { id: 'ach-streak-7', title: 'Week Warrior', description: 'Maintain a 7-day driving streak.', target: 7, rewardCash: 5000, rewardXp: 450, metric: 'streak' },
  { id: 'ach-earn-2000', title: 'First Cefane', description: 'Earn ₦2,000 in lifetime fares.', target: 2000, rewardCash: 800, rewardXp: 90, metric: 'earnings' },
  { id: 'ach-earn-10000', title: 'Steady Capital', description: 'Earn ₦10,000 in lifetime fares.', target: 10000, rewardCash: 2500, rewardXp: 250, metric: 'earnings' },
  { id: 'ach-earn-50000', title: 'Alhaji Wallet', description: 'Earn ₦50,000 in lifetime fares.', target: 50000, rewardCash: 8500, rewardXp: 800, metric: 'earnings' },
  { id: 'ach-smooth-5', title: 'Soft Suspension', description: 'Complete 5 smooth, bump-free trips.', target: 5, rewardCash: 1800, rewardXp: 180, metric: 'smoothTrips' },
  { id: 'ach-smooth-20', title: 'Silk Ride Kano', description: 'Complete 20 smooth trips.', target: 20, rewardCash: 4500, rewardXp: 400, metric: 'smoothTrips' },
  { id: 'ach-night-3', title: 'Night Owl', description: 'Complete 3 trips after sunset.', target: 3, rewardCash: 2000, rewardXp: 200, metric: 'nightTrips' },
  { id: 'ach-night-10', title: 'Bata Night Watch', description: 'Complete 10 night-shift trips.', target: 10, rewardCash: 4800, rewardXp: 420, metric: 'nightTrips' },
  { id: 'ach-dist-5', title: 'District Explorer', description: 'Drive 5 km across Kano avenues.', target: 5, rewardCash: 1500, rewardXp: 140, metric: 'distanceKm' },
  { id: 'ach-dist-25', title: 'Ring Road Veteran', description: 'Drive 25 km across Kano City.', target: 25, rewardCash: 4500, rewardXp: 400, metric: 'distanceKm' },
  { id: 'ach-drift-100', title: 'Corner Artist', description: 'Drift cleanly for 100 meters.', target: 100, rewardCash: 1400, rewardXp: 130, metric: 'driftMeters' },
  { id: 'ach-paints-3', title: 'The Whole Rainbow', description: 'Unlock 3 Keke paint finishes.', target: 3, rewardCash: 2200, rewardXp: 200, metric: 'paints' },
  { id: 'ach-respect-70', title: 'Respected Neighbour', description: 'Reach 70 Community Respect.', target: 70, rewardCash: 2500, rewardXp: 250, metric: 'respect' },
  { id: 'ach-days-5', title: 'Five Mornings Strong', description: 'Reach Day 5 in Life Mode.', target: 5, rewardCash: 2400, rewardXp: 240, metric: 'days' },
  { id: 'ach-marriage-5000', title: 'Serious Intentions', description: 'Save ₦5,000 toward marriage & wedding.', target: 5000, rewardCash: 3000, rewardXp: 300, metric: 'marriageSavings' },
];

export const MONETIZATION_ROADMAP = [
  {
    tier: 'Cosmetic Pass',
    price: '₦2,500 / season',
    items: 'Durbar livery pack, metallic canopy finishes, brass emblem trims, horn chimes. Zero gameplay advantage.',
  },
  {
    tier: 'Route Expansion DLC',
    price: '₦4,000 one-time',
    items: 'Planned expansions: Bayero University corridor, Mallam Aminu Kano Airport Express, Challawa River loop.',
  },
  {
    tier: 'Local Brand Billboards',
    price: 'B2B Sponsorship',
    items: 'Non-intrusive in-world roadside billboards and radio jingles supporting local Northern Nigerian creators.',
  },
];

export const UPGRADE_COSTS = [1200, 2800, 5200];

export function xpRequiredForLevel(level: number): number {
  return 250 + (level - 1) * 180;
}

export function getNearestDistrict(x: number, z: number): District {
  let best = DISTRICTS[0];
  let bestDist = Infinity;
  for (const d of DISTRICTS) {
    const dx = x - d.x;
    const dz = z - d.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDist) {
      bestDist = d2;
      best = d;
    }
  }
  return best;
}

export function formatNaira(amount: number): string {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

export const KEKE_RACE_TEAMS: RaceTeamOption[] = [
  // Tribe Cup (3 racers: Hausa, Yoruba, Igbo)
  {
    id: 'tribe-hausa',
    label: 'Hausa',
    bracket: 'TRIBE',
    bodyHex: '#10b981',
    canopyHex: '#fef3c7',
    tagline: 'Arewa Emerald',
    emblemUrl: '/assets/liveries/tribe-hausa.webp',
  },
  {
    id: 'tribe-yoruba',
    label: 'Yoruba',
    bracket: 'TRIBE',
    bodyHex: '#f59e0b',
    canopyHex: '#fef08a',
    tagline: 'Omoluabi Gold',
    emblemUrl: '/assets/liveries/tribe-yoruba.webp',
  },
  {
    id: 'tribe-igbo',
    label: 'Igbo',
    bracket: 'TRIBE',
    bodyHex: '#0ea5e9',
    canopyHex: '#e0f2fe',
    tagline: 'Ogene Blue',
    emblemUrl: '/assets/liveries/tribe-igbo.webp',
  },
  // Political Party Cup (4 racers: NDC, APC, PDP, ADC)
  {
    id: 'party-ndc',
    label: 'NDC',
    bracket: 'PARTY',
    bodyHex: '#16a34a',
    canopyHex: '#ef4444',
    tagline: 'Green & Red Express',
    emblemUrl: '/assets/liveries/party-ndc.webp',
  },
  {
    id: 'party-apc',
    label: 'APC',
    bracket: 'PARTY',
    bodyHex: '#0284c7',
    canopyHex: '#22c55e',
    tagline: 'Sky Blue Broom Run',
    emblemUrl: '/assets/liveries/party-apc.webp',
  },
  {
    id: 'party-pdp',
    label: 'PDP',
    bracket: 'PARTY',
    bodyHex: '#dc2626',
    canopyHex: '#f8fafc',
    tagline: 'Red & White Umbrella',
    emblemUrl: '/assets/liveries/party-pdp.webp',
  },
  {
    id: 'party-adc',
    label: 'ADC',
    bracket: 'PARTY',
    bodyHex: '#0d9488',
    canopyHex: '#a3e635',
    tagline: 'Teal & Lime Sprint',
    emblemUrl: '/assets/liveries/party-adc.webp',
  },
];
