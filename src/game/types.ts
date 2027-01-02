export type GraphicsPreset = 'AUTO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'ULTRA';

export type LanguageCode = 'en' | 'ha' | 'yo' | 'ig';

export type PowertrainType = 'PETROL' | 'CNG' | 'ELECTRIC';

export type GameModeId =
  | 'CAREER'
  | 'MARKET_ROAD_CHALLENGE'
  | 'KEKE_RACE'
  | 'SPEED_FAST'
  | 'HIGH_SCORE'
  | 'TRAFFIC_DODGE'
  | 'TIME_ATTACK'
  | 'FUEL_CHALLENGE'
  | 'MATCH_DROP'
  | 'POTHOLES_CHALLENGE'
  | 'FREE_ROAM';

export type TimeOfDayMode = 'CYCLE' | 'DAWN' | 'DAY' | 'SUNSET' | 'NIGHT';

export type WeatherMode = 'AUTO' | 'CLEAR' | 'HARMATTAN' | 'RAIN' | 'STORM';

export type ActiveWeather = 'CLEAR' | 'HARMATTAN' | 'RAIN' | 'STORM';

export type CameraMode = 'CHASE' | 'CLOSE' | 'HIGH' | 'COCKPIT';

export type DriverAvatarId =
  | 'hausa-man'
  | 'executive'
  | 'dan-kano'
  | 'sabon-gari-bro'
  | 'zoo-road-captain'
  | 'dawanau-chief'
  | 'city-veteran'
  | 'hijab-woman'
  | 'keke-female'
  | 'student-girl';

export type RoadTrafficMode = 'TWO_WAY' | 'ONE_WAY';

export type GameScreen = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type ActivePanel =
  | null
  | 'ROUTES'
  | 'MODES'
  | 'LIFE'
  | 'GARAGE'
  | 'CHALLENGES'
  | 'SHOP'
  | 'SETTINGS'
  | 'DIAGNOSTICS'
  | 'GUIDE';

export interface VehicleSpec {
  id: string;
  name: string;
  subtitle: string;
  price: number;
  unlockLevel: number;
  maxSpeed: number;
  accel: number;
  handling: number;
  braking: number;
  fuelCapacity: number;
  durability: number;
  defaultPaintId: string;
  bodyStyle: 'classic' | 'sport' | 'executive' | 'royal';
  canopyAccent: string;
}

export interface PaintFinish {
  id: string;
  name: string;
  bodyHex: string;
  canopyHex: string;
  trimHex: string;
  price: number;
  tier: 'Standard' | 'Metallic' | 'Seasonal';
  description: string;
  cosmeticOnly: true;
}

export interface UpgradeLevels {
  engine: number;
  tires: number;
  tank: number;
  suspension: number;
}

export interface ChallengeItem {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCash: number;
  rewardXp: number;
  metric: 'trips' | 'earnings' | 'smoothTrips' | 'distanceKm' | 'nightTrips' | 'driftMeters';
}

export type NaijaCulture = 'Hausa' | 'Yoruba' | 'Igbo';

export interface NaijaChallenge {
  id: string;
  culture: NaijaCulture;
  greeting: string;
  title: string;
  subtitle: string;
  description: string;
  accentHex: string;
  routeId: string;
  target: number;
  rewardCash: number;
  rewardXp: number;
  metric: 'trips' | 'earnings' | 'smoothTrips' | 'distanceKm' | 'nightTrips' | 'driftMeters';
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCash: number;
  rewardXp: number;
  metric:
    | 'trips'
    | 'earnings'
    | 'level'
    | 'reputation'
    | 'vehicles'
    | 'streak'
    | 'smoothTrips'
    | 'nightTrips'
    | 'distanceKm'
    | 'driftMeters'
    | 'paints'
    | 'respect'
    | 'days'
    | 'marriageSavings';
}

export type RelationshipStage = 'Single' | 'Dating' | 'Engaged' | 'Married';

export type DriverTraitId =
  | 'trustworthy'
  | 'good-dresser'
  | 'introvert'
  | 'political'
  | 'stingy'
  | 'rough-driver'
  | 'romantic'
  | 'calm';

export type HealthStatus = 'Healthy' | 'Tired' | 'Sick';

export interface SocialMeters {
  love: number;
  trust: number;
  patience: number;
  compassion: number;
  respect: number;
  joy: number;
  anger: number;
  resentment: number;
  sadness: number;
  grief: number;
  stress: number;
  neighbourTrust: number;
}

export interface LifeProfilePrefs {
  partnerName: string;
  neighbourName: string;
  friendName: string;
  footballTeam: string;
  musicTaste: string;
  movieChoice: string;
  religiousTopic: string;
  gatheringInterest: string;
  speakerInterest: string;
}

export interface PersistentNpc {
  id: string;
  name: string;
  role: 'Partner' | 'Neighbour' | 'Friend' | 'Family' | 'Mechanic' | 'Union';
  trust: number;
  closeness: number;
  respect: number;
  tension: number;
  lastNote: string;
}

export interface RelationshipMoment {
  id: string;
  day: number;
  title: string;
  impactText: string;
  tone: 'positive' | 'neutral' | 'negative';
}

export interface SocialStoryChoice {
  id: string;
  label: string;
  hint: string;
  requiresCash?: number;
  cashDelta?: number;
  energyDelta?: number;
  moodDelta?: number;
  respectDelta?: number;
  marriageSavingsDelta?: number;
  meters?: Partial<SocialMeters>;
  npcId?: string;
  npcDelta?: { trust?: number; closeness?: number; respect?: number; tension?: number; note?: string };
  outcomeText: string;
}

export interface SocialStory {
  id: string;
  title: string;
  tag: string;
  description: string;
  choices: SocialStoryChoice[];
}

export interface EverydayInteraction {
  id: string;
  title: string;
  subtitle: string;
  cost: number;
  energyDelta?: number;
  moodDelta?: number;
  respectDelta?: number;
  marriageSavingsDelta?: number;
  healStatus?: HealthStatus;
  meters: Partial<SocialMeters>;
  npcId?: string;
  npcNote?: string;
}

export interface DailyMissionItem {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCash: number;
  rewardXp: number;
  metric: 'trips' | 'smoothTrips' | 'distanceKm' | 'earnings' | 'nightTrips' | 'driftMeters';
}

export interface DailyExpenses {
  fuel: number;
  repairs: number;
  food: number;
  family: number;
  fines: number;
  savings: number;
}

export interface DaySettlement {
  day: number;
  grossFares: number;
  expenses: DailyExpenses;
  totalExpenses: number;
  netProfit: number;
  nextFuelPrice: number;
  adashiPayout: number;
  headline: string;
}

export interface ScenarioEffect {
  cash?: number;
  energy?: number;
  mood?: number;
  respect?: number;
  fuel?: number;
  health?: number;
  xp?: number;
  expenseKey?: keyof DailyExpenses;
  grantPermit?: boolean;
  payAdashi?: boolean;
}

export interface ScenarioChoice {
  id: string;
  label: string;
  hint: string;
  requiresCash?: number;
  requiresPermit?: boolean;
  effect: ScenarioEffect;
  outcomeText: string;
}

export interface LifeScenario {
  id: string;
  category: 'Street' | 'Family' | 'KAROTA' | 'Hisbah' | 'Taskforce' | 'Security' | 'Economy' | 'Passenger' | 'Community';
  hausaTag: string;
  title: string;
  description: string;
  choices: ScenarioChoice[];
}

export interface AccessibilitySettings {
  colorblindMode: boolean;
  highContrast: boolean;
  largeTouchTargets: boolean;
  reducedMotion: boolean;
  showControlsHint: boolean;
}

export interface GameSettings {
  graphics: GraphicsPreset;
  language: LanguageCode;
  timeOfDayMode: TimeOfDayMode;
  audioEnabled: boolean;
  audioVolume: number;
  ambientVolume: number;
  voiceVolume?: number;
  engineVolume?: number;
  radioVolume?: number;
  subtitlesEnabled?: boolean;
  hausaDialogueEnabled?: boolean;
  muteAll?: boolean;
  touchControls: boolean;
  cameraMode: CameraMode;
  roadTrafficMode?: RoadTrafficMode;
  weatherMode?: WeatherMode;
  displayOrientation?: 'AUTO' | 'PORTRAIT' | 'LANDSCAPE';
  accessibility: AccessibilitySettings;
}

export interface GameOverSummary {
  reason: 'TIME_UP' | 'OUT_OF_FUEL' | 'WRECKED' | 'COMPLETED';
  title: string;
  detail: string;
  modeId: GameModeId;
  scorePoints: number;
  runEarnings: number;
  tripsCompleted: number;
  distanceKm: number;
  walletAfter: number;
  bestScore: number;
  podiumRank?: number;
  starsEarned?: number;
  chapterTitle?: string;
  beatGhost?: boolean;
  streakDays?: number;
}

export interface ResumeSnapshot {
  routeId: string;
  modeId: GameModeId;
  px: number;
  pz: number;
  heading: number;
  fuel: number;
  health: number;
  energy: number;
  savedAt: string;
}

export type DrivingPreset = 'CASUAL' | 'BALANCED' | 'SIMULATION';
export type OwnershipMode = 'RENTED' | 'HIRE_PURCHASE' | 'OWNED';

export interface CareerSave {
  version: number;
  playerName: string;
  playerLocation: string;
  playerAvatar?: DriverAvatarId;
  profileSetupDone: boolean;
  resumeSnapshot: ResumeSnapshot | null;
  cash: number; // pocket cash on hand
  bankBalance?: number; // safe bank/POS account balance (withdraw/deposit at ATM or POS)
  scorePoints: number; // lifetime score points (separate from money!)
  bestRunScore: number;
  totalEarnings: number; // lifetime fare earnings (excludes duplicate/bonus inflation where separated)
  totalRewardsEarned: number; // bonuses, daily streaks, challenge & achievement payouts
  dailyEarnings: number;
  lastPlayDate: string;
  streakDays: number;
  dailyClaimedDate: string;
  xp: number;
  level: number;
  reputation: number;
  totalRatings: number;
  ratingSum: number;
  tripsCompleted: number;
  smoothTrips: number;
  nightTrips: number;
  distanceKm: number;
  driftMeters: number;
  fuel: number;
  health: number;
  // Real-life Kano simulation fields
  dayNumber: number;
  energy: number; // 0-100
  mood: number; // 0-100
  communityRespect: number; // 0-100
  adashiBalance: number;
  adashiDaysPaid: number; // payout every 5 contributions
  kekeOwnershipBalance: number; // remaining hire-purchase balance
  ownsStarterKeke: boolean;
  hasPermit: boolean;
  familyPaidToday: boolean;
  fuelPricePerPct: number; // fluctuates daily (₦6..₦12 per %)
  todayExpenses: DailyExpenses;
  // Fleet & Cosmetics
  activeVehicleId: string;
  unlockedVehicles: string[];
  activePowertrain: PowertrainType;
  unlockedPowertrains: PowertrainType[];
  activePaintId: string;
  unlockedPaints: string[];
  upgrades: UpgradeLevels;
  claimedChallenges: string[];
  claimedAchievements: string[];
  completedNaijaChallenges: string[];
  activeNaijaCulture: NaijaCulture;
  // Extended Kano Hustler Real-Life & Relationships (v2 optional backward-compatible)
  driverTrait?: DriverTraitId;
  relationshipStage?: RelationshipStage;
  girlfriendsCount?: number;
  kidsCount?: number;
  marriageSavings?: number;
  weddingTarget?: number;
  healthStatus?: HealthStatus;
  sicknessLabel?: string;
  lifeProfile?: LifeProfilePrefs;
  socialMeters?: SocialMeters;
  npcs?: PersistentNpc[];
  relationshipHistory?: RelationshipMoment[];
  resolvedStoryIds?: string[];
  streakSavers?: number;
  claimedDailyTasks?: string[];
  weeklyBonusClaimed?: boolean;
  // Hustle of Life human-needs & driving simulation extensions (optional, v2-safe)
  hunger?: number; // 0-100 (100 = full)
  thirst?: number; // 0-100 (100 = hydrated)
  hygiene?: number; // 0-100 (100 = fresh)
  stress?: number; // 0-100 (0 = calm)
  happiness?: number; // 0-100 (100 = joyful)
  drivingPreset?: DrivingPreset;
  ownershipMode?: OwnershipMode;
  settings: GameSettings;
}

export interface District {
  id: string;
  name: string;
  hausaSubtitle: string;
  x: number;
  z: number;
  color: string;
}

export interface RouteSpec {
  id: string;
  name: string;
  hausaSubtitle: string;
  description: string;
  spawnX: number;
  spawnZ: number;
  spawnHeading: number;
  fareMultiplier: number;
  recommendedTime: TimeOfDayMode;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  sponsorBadge?: string;
  cultureTag?: NaijaCulture;
}

export interface LeaderboardRival {
  name: string;
  district: string;
  earnings: number;
  trips: number;
  rating: number;
}

export interface PassengerJob {
  id: number;
  passengerName: string;
  originName: string;
  destinationName: string;
  originX: number;
  originZ: number;
  destX: number;
  destZ: number;
  distance: number;
  baseFare: number;
  timeLimit: number;
  timeRemaining: number;
  patience: number;
  rideQuality: number;
  state: 'WAITING' | 'ONBOARD';
  shirtColor: number;
  seatType?: 'FRONT' | 'BACK' | 'FRONT_LAP' | 'BACK_LAP';
  seatIndex?: number;
  seatLabel?: string;
  isLapping?: boolean;
  tripType?: 'ALONG' | 'DROP';
}

export interface MinimapEntity {
  x: number;
  z: number;
  kind: 'player' | 'traffic' | 'pickup' | 'dropoff' | 'fuel' | 'repair' | 'patrol' | 'market' | 'food' | 'shop' | 'pos' | 'atm';
  heading?: number;
}

export type StreetStopKind = 'fuel' | 'food' | 'shop' | 'pos' | 'atm' | 'repair';

export interface StreetStopAction {
  id: string;
  label: string;
  sublabel?: string;
}

export interface ActiveStreetStopHud {
  id: string;
  kind: StreetStopKind;
  name: string;
  subtitle: string;
  accentHex: string;
  actions: StreetStopAction[];
}

export interface HudNotification {
  id: number;
  title: string;
  detail: string;
  tone: 'positive' | 'warning' | 'info';
}

export interface HudSnapshot {
  screen: GameScreen;
  speedKmh: number;
  rpmRatio: number;
  gear: number;
  fuel: number;
  health: number;
  energy: number;
  mood: number;
  dayNumber: number;
  surgeMultiplier: number;
  fuelPricePerPct: number;
  cash: number;
  dailyEarnings: number;
  dailyBalanceTarget?: number;
  xp: number;
  xpToNext: number;
  level: number;
  reputation: number;
  tripsCompleted: number;
  districtName: string;
  activeRouteId: string;
  routeLabel: string;
  clockLabel: string;
  sunPhase: 'Dawn' | 'Day' | 'Sunset' | 'Night';
  weather: ActiveWeather;
  weatherMode: WeatherMode;
  weatherIntensity: number;
  weatherLabel: string;
  weatherWetness: number;
  isDrifting: boolean;
  onDirt: boolean;
  fps: number;
  activeJob: PassengerJob | null;
  onboardJobs: PassengerJob[];
  passengerCapacity: number;
  availablePickups: number;
  distanceToTarget: number;
  targetBearingRad: number;
  navHint: string;
  trafficSignal: null | { color: 'RED' | 'AMBER' | 'GREEN'; distanceM: number };
  nearStation: null | 'FUEL' | 'REPAIR';
  onFoot?: boolean;
  driverIntroActive?: boolean;
  canEnterKeke?: boolean;
  nearLifePlace?: null | { id: string; kind: 'MOSQUE' | 'CHURCH' | 'SHOP' | 'HOME'; name: string; subtitle: string; accentHex: string };
  nearNpcTalk?: null | { name: string; dist: number };
  playerX: number;
  playerZ: number;
  playerHeading: number;
  worldRadius: number;
  minimapEntities: MinimapEntity[];
  noParkingAlert?: null | { label: string; secondsLeft: number; fine: number };
  onboardImpactCount?: number;
  autoPaused?: boolean;
  activeMarketTicket?: null | { marketName: string; secondsLeft: number };
  ticketCount: number;
  activeTickets: EnforcementTicket[];
  arrestState: ArrestState | null;
  turnSignal?: 'LEFT' | 'RIGHT' | 'STRAIGHT' | null;
  inLocalSandArea?: boolean;
  lastTripSummary: null | {
    fare: number;
    tip: number;
    rating: number;
    xpGain: number;
    passengerName: string;
    destinationName: string;
  };
  boardingEvent?: null | {
    id: number;
    kind: 'ENTERING' | 'DROPPING';
    passengerName: string;
    seatLabel: string;
    destinationName: string;
    amount?: number;
  };
  engineTemp?: number;
  engineOverheated?: boolean;
  isResting?: boolean;
  roadParkedAlert?: null | { secondsLeft: number; fine: number };
  activeQueueStop?: null | { name: string; destinationName: string; waitingCount: number; bonus: number };
  pendingScenario: LifeScenario | null;
  notification: HudNotification | null;
  activeMission: null | {
    id: string;
    culture: NaijaCulture;
    greeting: string;
    title: string;
    accentHex: string;
    metric: string;
    progress: number;
    target: number;
    remaining: number;
    rewardCash: number;
    done: boolean;
    readyCount: number;
    readyCash: number;
  };
  radio: {
    enabled: boolean;
    autoAdvance?: boolean;
    stationIndex: number;
    stationName: string;
    frequency: string;
    tagline: string;
    ticker: string;
    accentHex: string;
    customTrackName: string | null;
    customTrackCount: number;
    currentSec?: number;
    durationSec?: number;
    progress?: number;
    isBuffering?: boolean;
  };
  streetChatter: null | {
    id: number;
    kind: 'HOLLER' | 'GIST' | 'NEWS';
    speaker: string;
    line: string;
  };
  inMarketNoise: boolean;
  // Mode & Run tracking (Phase 2 & 7 separation)
  activeModeId: GameModeId;
  rendererMode: 'WEBGL';
  modeTimeRemaining: number | null;
  runScorePoints: number;
  runEarnings: number;
  runTrips: number;
  runCombo: number;
  potholesHit: number;
  raceCheckpointsHit?: number;
  racePosition?: number;
  raceTotalRacers?: number;
  raceCountdown?: number;
  raceRivalName?: string;
  raceRivalGapM?: number;
  raceBracketLabel?: string;
  raceTeamLabel?: string;
  raceTeamEmblemUrl?: string;
  raceLevelId?: number;
  raceLevelTitle?: string;
  raceTargetLabel?: string;
  raceTargetProgress?: number;
  raceTargetGoal?: number;
  nextRaceGateDist?: number;
  ghostActive?: boolean;
  activeChapterTitle?: string;
  bankBalance?: number;
  activeStreetStop?: ActiveStreetStopHud | null;
  nearbyAdId?: string | null;
  nearbyAdLabel?: string | null;
  shieldSec?: number;
  turboSec?: number;
  gems?: number;
  nearMissCount?: number;
  karotaFight?: null | {
    officerName: string;
    driverGrip: number;
    officerHp: number;
    playerStamina: number;
    cooldown: number;
    incomingSwing?: boolean;
    dodging?: boolean;
    negotiateCost?: number;
  };
  canFightKarota?: boolean;
  kekeDistM?: number;
  kekeBearingDeg?: number;
  incomingFamilyCall?: null | {
    id: string;
    caller: string;
    role: string;
    message: string;
    choices: Array<{
      id: string;
      label: string;
      hint: string;
    }>;
  };
  pendingEtiquettePrompt?: null | {
    actionLabel: string;
    passengerCount: number;
    leadPassenger: string;
  };
  prayerAlert?: null | {
    id: string;
    title: string;
    timeLabel: string;
    message: string;
    kind: 'ISLAMIC' | 'CHURCH';
  };
  partWear?: {
    tyres: number;
    brakes: number;
    chain: number;
    engineTemp: number;
  };
  fuelPumpState?: null | {
    mode: 'normal' | 'queue' | 'surge';
    label: string;
    pricePerPct: number;
  };
  shiftLedger?: {
    grossFares: number;
    fuelSpend: number;
    repairSpend: number;
    fines: number;
    ownerQuota: number;
    netProfit: number;
    quotaMet: boolean;
    routeTier: string;
  };
  faithWaveActive?: null | {
    title: string;
    timeLabel: string;
    demandBoost: number;
  };
  gameOver: GameOverSummary | null;
}

export type RaceBracket = 'TRIBE' | 'PARTY';

export interface RaceTeamOption {
  id: string;
  label: string;
  bracket: RaceBracket;
  bodyHex: string;
  canopyHex: string;
  tagline: string;
  emblemUrl: string;
}

export interface EngineDiagnosticsSnapshot {
  initialized: boolean;
  rendererMode: 'WEBGL';
  webglAvailable: boolean;
  isSoftwareGl: boolean;
  assetsReady: boolean;
  assetsLoaded: number;
  assetsTotal: number;
  trafficCount: number;
  pedestrianCount: number;
  pickupCount: number;
  fps: number;
  drawCalls?: number;
  triangles?: number;
  textures?: number;
  geometries?: number;
  audioUnlocked: boolean;
  gamepadConnected: boolean;
  lastError: string | null;
}

export interface GameEngineHandle {
  syncSave(newSave: CareerSave): void;
  applyGraphicsPreset(preset: GraphicsPreset): void;
  setScreen(screen: GameScreen): void;
  startRoute(routeId: string): void;
  startMode(
    modeId: GameModeId,
    options?: {
      routeId?: string;
      chapterId?: string;
      raceBracket?: RaceBracket;
      raceTeam?: string;
      challengeLevelId?: number;
    },
  ): void;
  restartRun(): void;
  resumeSavedGame(): boolean;
  saveResumeSnapshot(): void;
  recoverAndResume(): void;
  setTouchInput(partial: { throttle?: number; steer?: number; brake?: number; drift?: boolean }): void;
  honk(): void;
  interactStation(): void;
  performStreetStopAction(actionId: string): void;
  triggerRandomScenario(category?: LifeScenario['category']): void;
  resolveScenarioChoice(choice: ScenarioChoice): void;
  startNewMorning(): void;
  applyShiftStartModifiers(mods: { startingEnergy: number; patienceMultiplier: number; breakdownRisk: number; note?: string }): void;
  cancelJob(jobId?: number): void;
  settleArrest(): void;
  startKarotaFight(): void;
  punchKarota(): void;
  dodgeKarota(): void;
  negotiateKarota(): void;
  escapeKarota(): void;
  answerFamilyCall(choiceId: string): void;
  dismissFamilyCall(): void;
  resolveEtiquetteChoice(apologized: boolean): void;
  dismissPrayerAlert(): void;
  returnToKeke(): void;
  toggleRadio(): void;
  prevRadioStation(): void;
  nextRadioStation(): void;
  selectRadioStation(index: number): void;
  toggleRadioAutoAdvance(): void;
  loadUserAudioFiles(files: FileList | File[]): number;
  cycleCamera(): CameraMode;
  toggleRestAndCool(): void;
  toggleOnFoot(): void;
  getNearLifePlace(): { id: string; kind: 'MOSQUE' | 'CHURCH' | 'SHOP' | 'HOME'; name: string; subtitle: string; x: number; z: number; radius: number; accentHex: string } | null;
  getNextOpinionTopic(): import('./lifePlaces').OpinionTopic;
  performPrayerAction(action: import('./lifePlaces').PrayerAction): void;
  performHomeAction(action: import('./lifePlaces').HomeRoutineAction): void;
  buyShopItem(item: import('./lifePlaces').ShopItem): void;
  answerOpinion(opt: import('./lifePlaces').OpinionOption): void;
  consumeSnack(snackId: string): boolean;
  setRoadTrafficMode(mode: RoadTrafficMode): void;
  cycleWeather(): WeatherMode;
  setWeatherMode(mode: WeatherMode): void;
  getDiagnosticsSnapshot(): EngineDiagnosticsSnapshot;
  dispose(): void;
}

export interface EnforcementTicket {
  id: string;
  reason: string;
  fine: number;
  issuedAt: string;
}

export interface ArrestState {
  tickets: EnforcementTicket[];
  penaltyFine: number;
  totalOwed: number;
  officerTitle: string;
}
