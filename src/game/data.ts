import {
  AchievementItem,
  ChallengeItem,
  District,
  PaintFinish,
  VehicleSpec,
} from './types';

export const WORLD_HALF_SIZE = 210;
export const BLOCK_SIZE = 60;
export const ROAD_WIDTH = 13;
export const ROAD_CENTERS = [-180, -120, -60, 0, 60, 120, 180];

export const DISTRICTS: District[] = [
  { id: 'kofar-nassarawa', name: 'Kofar Nassarawa', hausaSubtitle: 'Tsohuwar Kofa', x: 0, z: 0, color: '#d97706' },
  { id: 'kurmi-market', name: 'Kurmi Market', hausaSubtitle: 'Kasuwar Kurmi', x: -120, z: -60, color: '#ea580c' },
  { id: 'emir-palace', name: "Emir's Palace", hausaSubtitle: 'Gidan Sarki', x: -60, z: -120, color: '#ca8a04' },
  { id: 'sabon-gari', name: 'Sabon Gari', hausaSubtitle: 'Kasuwanci', x: 120, z: -60, color: '#0ea5e9' },
  { id: 'bompai', name: 'Bompai Industrial', hausaSubtitle: 'Yankin Masana\'antu', x: 120, z: 120, color: '#64748b' },
  { id: 'nassarawa-gra', name: 'Nassarawa GRA', hausaSubtitle: 'Unguwar GRA', x: 60, z: 60, color: '#10b981' },
  { id: 'zoo-road', name: 'Zoo Road', hausaSubtitle: 'Hanyar Zoo', x: 0, z: 120, color: '#16a34a' },
  { id: 'dala-view', name: 'Dala Hill Gate', hausaSubtitle: 'Dutsen Dala', x: -120, z: 60, color: '#b45309' },
];

export const FUEL_STATIONS = [
  { x: -60, z: 22, name: 'Kano Energy Pump' },
  { x: 120, z: 22, name: 'Sabon Gari Fuel' },
  { x: 22, z: 120, name: 'Zoo Road Station' },
];

export const REPAIR_GARAGES = [
  { x: 22, z: -60, name: 'Mai GYARA Workshop' },
  { x: -120, z: 100, name: 'Dala Mechanics' },
  { x: 120, z: -100, name: 'Bompai Auto Care' },
];

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'keke-classic',
    name: 'Kano Standard',
    subtitle: 'Reliable daily Adaidaita Sahu built for tight Kurmi alleys.',
    price: 0,
    unlockLevel: 1,
    maxSpeed: 21,
    accel: 14,
    handling: 2.55,
    braking: 22,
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
    maxSpeed: 26,
    accel: 18,
    handling: 2.85,
    braking: 26,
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
    maxSpeed: 28,
    accel: 20,
    handling: 3.05,
    braking: 29,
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
    maxSpeed: 31,
    accel: 23,
    handling: 3.25,
    braking: 33,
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
];

export const PASSENGER_NAMES = [
  'Amina B.',
  'Sani M.',
  'Fatima K.',
  'Ibrahim Y.',
  'Zainab D.',
  'Yusuf A.',
  'Hauwa S.',
  'Kabiru L.',
  'Maryam T.',
  'Musa G.',
  'Rukayya N.',
  'Bello R.',
  'Hadiza U.',
  'Aliyu Z.',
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
