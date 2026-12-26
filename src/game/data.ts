import {
  AchievementItem,
  ChallengeItem,
  District,
  GameModeId,
  LeaderboardRival,
  NaijaChallenge,
  PaintFinish,
  PowertrainType,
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
  { x: -60, z: 22, name: 'Kano Energy Pump' },
  { x: 120, z: 22, name: 'Sabon Gari Fuel' },
  { x: 24.5, z: 120, name: 'Zoo Road Station' },
];

export const REPAIR_GARAGES = [
  { x: 22, z: -60, name: 'Mai GYARA Workshop' },
  { x: -120, z: 100, name: 'Dala Mechanics' },
  { x: 120, z: -100, name: 'Bompai Auto Care' },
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
  { id: 'np-nassarawa-e', label: 'Kofar Nassarawa Junction', x: 5.0, z: 6.5, signX: 7.4, signZ: 6.5, rotY: 0, radius: 6.8, fine: 500, graceSec: 3.5 },
  { id: 'np-flyover-s', label: 'Zoo Rd Flyover Approach', x: -16.5, z: 42, signX: -19.8, signZ: 42, rotY: Math.PI / 2, radius: 7.2, fine: 500, graceSec: 3.5 },
  { id: 'np-flyover-n', label: 'Zoo Rd Service Curb', x: 16.5, z: 160, signX: 19.8, signZ: 160, rotY: -Math.PI / 2, radius: 7.2, fine: 500, graceSec: 3.5 },
  { id: 'np-emir-gate', label: "Emir's Palace Gate", x: -55.0, z: -112, signX: -52.2, signZ: -112, rotY: 0, radius: 7.0, fine: 600, graceSec: 3.5 },
  { id: 'np-sabon-express', label: 'Sabon Gari Express Curb', x: 115.0, z: -10, signX: 112.2, signZ: -10, rotY: 0, radius: 7.0, fine: 500, graceSec: 3.5 },
  { id: 'np-kurmi-gate', label: 'Kurmi Narrow Gate', x: -115.0, z: -12, signX: -112.2, signZ: -12, rotY: 0, radius: 7.0, fine: 550, graceSec: 3.5 },
  { id: 'np-bata', label: 'Bata Busy Stop', x: 60.0, z: 4.5, signX: 67.4, signZ: 4.5, rotY: Math.PI, radius: 7.2, fine: 500, graceSec: 3.5 },
  { id: 'np-murtala', label: 'Murtala Mohammed Way', x: -60.0, z: 4.5, signX: -67.4, signZ: 4.5, rotY: Math.PI, radius: 7.2, fine: 500, graceSec: 3.5 },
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
    spawnZ: -42,
    spawnHeading: Math.PI / 2,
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
    rewardCash: 1500,
    rewardXp: 140,
    metric: 'trips',
  },
  {
    id: 'ng-hausa-2',
    culture: 'Hausa',
    greeting: 'Sannu da Aiki!',
    title: 'Emir Palace Cruiser',
    subtitle: 'Drive 1.5 km across Kano avenues.',
    description: 'Cruise from Kofar Nassarawa over the Zoo Road Flyover and through old city gates.',
    accentHex: '#10b981',
    routeId: 'zoo-road',
    target: 1.5,
    rewardCash: 1800,
    rewardXp: 180,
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
    rewardCash: 2600,
    rewardXp: 260,
    metric: 'nightTrips',
  },
  // Yoruba Challenge Series
  {
    id: 'ng-yoruba-1',
    culture: 'Yoruba',
    greeting: 'Ẹ Káàbọ̀!',
    title: 'Eko-Kano Hustle Drift',
    subtitle: 'Hold controlled drifts for 80 m.',
    description: 'Show Danfo-style agility around Kano roundabouts without bumping traffic.',
    accentHex: '#f59e0b',
    routeId: 'eko-owambe',
    target: 80,
    rewardCash: 1700,
    rewardXp: 170,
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
    rewardCash: 2400,
    rewardXp: 220,
    metric: 'smoothTrips',
  },
  {
    id: 'ng-yoruba-3',
    culture: 'Yoruba',
    greeting: 'Oṣé Gan!',
    title: 'Baba Alaye Earnings',
    subtitle: 'Earn ₦6,000 total hustle cash.',
    description: 'Stack trips, tips, and surge fares to top the local operator earnings board.',
    accentHex: '#f59e0b',
    routeId: 'eko-owambe',
    target: 6000,
    rewardCash: 3000,
    rewardXp: 300,
    metric: 'earnings',
  },
  // Igbo Challenge Series
  {
    id: 'ng-igbo-1',
    culture: 'Igbo',
    greeting: 'Nnọọ!',
    title: 'Sabon Gari Market Hustle',
    subtitle: 'Earn ₦3,000 in passenger fares.',
    description: 'Run nonstop trader drops around Sabon Gari to build your business capital.',
    accentHex: '#38bdf8',
    routeId: 'sabon-gari',
    target: 3000,
    rewardCash: 2000,
    rewardXp: 190,
    metric: 'earnings',
  },
  {
    id: 'ng-igbo-2',
    culture: 'Igbo',
    greeting: 'Daalụ!',
    title: 'Oga Fleet Builder',
    subtitle: 'Complete 5 total passenger trips.',
    description: 'Serve buyers, artisans, and students across Kano to unlock bigger fares.',
    accentHex: '#38bdf8',
    routeId: 'sabon-gari',
    target: 5,
    rewardCash: 2800,
    rewardXp: 260,
    metric: 'trips',
  },
  {
    id: 'ng-igbo-3',
    culture: 'Igbo',
    greeting: 'Jisi Ike!',
    title: 'Zero-Scratch Commerce',
    subtitle: 'Complete 4 smooth deliveries.',
    description: 'Protect fragile market cargo and earn maximum 5-star tips every trip.',
    accentHex: '#38bdf8',
    routeId: 'sabon-gari',
    target: 4,
    rewardCash: 3500,
    rewardXp: 320,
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

export const ACHIEVEMENTS: AchievementItem[] = [
  {
    id: 'ach-first-fare',
    title: 'First Fare',
    description: 'Deliver your very first passenger.',
    target: 1,
    rewardCash: 600,
    rewardXp: 80,
    metric: 'trips',
  },
  {
    id: 'ach-ten-fares',
    title: 'Trusted Driver',
    description: 'Complete 10 passenger trips.',
    target: 10,
    rewardCash: 3500,
    rewardXp: 320,
    metric: 'trips',
  },
  {
    id: 'ach-rep-48',
    title: 'Kano Legend',
    description: 'Maintain a 4.8+ passenger rating.',
    target: 4.8,
    rewardCash: 4000,
    rewardXp: 400,
    metric: 'reputation',
  },
  {
    id: 'ach-fleet-2',
    title: 'Fleet Starter',
    description: 'Own 2 Adaidaita Sahu vehicles.',
    target: 2,
    rewardCash: 3000,
    rewardXp: 260,
    metric: 'vehicles',
  },
  {
    id: 'ach-level-5',
    title: 'Senior Operator',
    description: 'Reach Driver Level 5.',
    target: 5,
    rewardCash: 5000,
    rewardXp: 500,
    metric: 'level',
  },
  {
    id: 'ach-streak-3',
    title: 'Consistent Hustle',
    description: 'Log in for a 3-day driving streak.',
    target: 3,
    rewardCash: 2500,
    rewardXp: 220,
    metric: 'streak',
  },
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
