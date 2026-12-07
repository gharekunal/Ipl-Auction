export type PlayerRole = 'Batter' | 'Wicketkeeper' | 'All-Rounder' | 'Fast Bowler' | 'Spin Bowler';

export interface PlayerStats {
  matches: number;
  runs?: number;
  strikeRate?: number;
  average?: number;
  wickets?: number;
  economy?: number;
  bestBowling?: string;
  fifties?: number;
  hundreds?: number;
  catches?: number;
}

export interface PlayerBreakdown {
  impact: number;      // 0-100 match impact
  powerplay: number;   // 0-100 performance in overs 1-6
  death: number;       // 0-100 performance in overs 16-20
  consistency: number; // 0-100 form variance
  boundaryPct: number; // % of runs from 4s and 6s or dot ball % for bowlers
}

export interface RecentMatchForm {
  match: string;        // e.g. "vs CSK"
  performance: string;  // e.g. "82*(44)", "3/18"
  scoreVal: number;     // numeric performance metric (0-100)
}

export interface Player {
  id: string;
  name: string;
  country: string;
  isOverseas: boolean;
  role: PlayerRole;
  battingStyle: string;
  bowlingStyle?: string;
  basePrice: number;     // In Lakhs (e.g. 200 = 2.00 Cr)
  rating: number;        // Overall T20 rating 0-100
  breakdown: PlayerBreakdown;
  stats: PlayerStats;
  recentForm: RecentMatchForm[];
  tags: string[];
  status: 'upcoming' | 'bidding' | 'sold' | 'unsold' | 'skipped';
  soldPrice?: number;    // In Lakhs
  soldToTeamId?: string;
  auctionSet: string;    // e.g. "Set 1 · Marquee Stars"
  suitabilityNote?: string;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  city: string;
  primaryColor: string;
  secondaryColor: string;
  logoInitial: string;
  totalPurse: number;     // 12000 = ₹120.00 Cr
  remainingPurse: number; // In Lakhs
  playersBought: Player[];
  overseasCount: number;  // Max 8
  claimedByUserId?: string;
  claimedByUserName?: string;
  isBot: boolean;
  trophies: number;
  tradeUsed: boolean;     // Strictly one-time trade per team
}

export interface Bid {
  id: string;
  amount: number;       // In Lakhs
  teamId: string;
  teamName: string;
  teamShortName: string;
  userId: string;
  userName: string;
  timestamp: number;
}

export interface RecentSale {
  id: string;
  playerName: string;
  role: PlayerRole;
  teamId?: string;
  teamShortName?: string;
  teamColor?: string;
  amount?: number;      // In Lakhs
  outcome: 'sold' | 'unsold' | 'skipped';
  timestamp: number;
}

export interface TradeProposal {
  id: string;
  fromTeamId: string;
  fromTeamName: string;
  fromTeamShortName: string;
  toTeamId: string;
  toTeamName: string;
  toTeamShortName: string;
  offeredPlayerId: string;
  offeredPlayerName: string;
  requestedPlayerId: string;
  requestedPlayerName: string;
  cashAdjustment: number; // Positive: fromTeam pays toTeam (in Lakhs); Negative: toTeam pays fromTeam
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  note?: string;
  createdAt: number;
  resolvedAt?: number;
}

export type HammerStage = 'bidding' | 'going_once' | 'going_twice' | 'sold' | 'unsold';

export interface RoomUser {
  userId: string;
  userName: string;
  teamId: string | null;
  isHost: boolean;
}

export interface TeamFinalRating {
  teamId: string;
  teamName: string;
  teamShortName: string;
  rank: number;
  aiRating: number;
  grade: string;
  battingScore: number;
  bowlingScore: number;
  balanceScore: number;
  valueScore: number;
  mvpPlayer: string;
  strengths: string[];
  weakness: string;
  summary: string;
}

export interface FinalAuctionEvaluation {
  status: 'idle' | 'generating' | 'ready' | 'error';
  championTeamId?: string;
  championTeamName?: string;
  headline?: string;
  overallVerdict?: string;
  rankings: TeamFinalRating[];
  errorMessage?: string;
  generatedAt?: number;
}

export type ChatMessageKind =
  | 'user'
  | 'join'
  | 'leave'
  | 'team_select'
  | 'bid_placed'
  | 'player_sold'
  | 'player_unsold'
  | 'set_skipped'
  | 'trade_completed'
  | 'system';

export interface ChatMessage {
  id: string;
  kind: ChatMessageKind;
  timestamp: number;
  userId?: string;
  userName?: string;
  teamId?: string | null;
  teamName?: string;
  teamCity?: string;
  teamShortName?: string;
  teamColor?: string;
  text: string;
  meta?: {
    playerName?: string;
    playerRole?: PlayerRole;
    isOverseas?: boolean;
    auctionSet?: string;
    price?: number;
    tagline?: string;
    squadCount?: number;
    overseasCount?: number;
    previousTeamShortName?: string;
    fromTeamShortName?: string;
    toTeamShortName?: string;
    offeredPlayerName?: string;
    requestedPlayerName?: string;
    cashAdjustment?: number;
    skippedSet?: string;
    skippedCount?: number;
  };
}

export interface RoomState {
  roomId: string;
  roomName: string;
  hostUserId: string;
  status: 'lobby' | 'bidding' | 'paused' | 'sold' | 'unsold' | 'completed';
  activePlayerIndex: number;
  activePlayer: Player | null;
  currentBid: number;   // In Lakhs
  currentBidderTeamId: string | null;
  currentBidderUserId: string | null;
  currentBidderTeamName: string | null;
  biddingHistory: Bid[];
  recentSales: RecentSale[];
  chatMessages: ChatMessage[];
  countdown: number;    // in seconds
  bidTimerSeconds: number; // Host-configurable bid timer in seconds (5-30)
  startingPurse: number;   // Host-configurable starting purse in Lakhs (e.g. 12000 = ₹120 Cr)
  hammerStage: HammerStage;
  autoBotEnabled: boolean;
  teams: Team[];
  players: Player[];
  connectedUsers: RoomUser[];
  skippedSets: string[];          // Sets marked skipped in the queue
  skipSetVotes: string[];         // Team IDs voting to skip the current active set
  passPlayerVotes: string[];      // Team IDs passing on the current active player
  pendingTrades: TradeProposal[]; // Active trade offers
  completedTrades: TradeProposal[];
  finalEvaluation: FinalAuctionEvaluation;
}

export type PitchCondition = 'flat' | 'spin' | 'green';

export interface BestXIResult {
  teamId: string;
  pitchType: PitchCondition;
  playingXI: Player[];
  impactPlayer: Player | null;
  bench: Player[];
  ratings: {
    overall: number;
    battingDepth: number;
    bowlingVariety: number;
    deathOvers: number;
    powerplay: number;
  };
  squadSummary: {
    totalPlayers: number;
    overseasInXI: number;
    totalOverseas: number;
    wicketKeepers: number;
    pureBatters: number;
    allRounders: number;
    paceBowlers: number;
    spinBowlers: number;
  };
  strengths: string[];
  gaps: string[];
}

export interface SquadAdvisorRecommendation {
  playerId: string;
  playerName: string;
  suitabilityScore: number; // 0-100
  reason: string;
  fillsGap: string;
  priority: 'CRITICAL' | 'HIGH' | 'TACTICAL' | 'LUXURY';
  recommendedMaxBid: number; // In Lakhs
}

export interface AIScoutReport {
  overallEvaluation: string;
  bestXIRating: number;
  tacticalStrengths: string[];
  vulnerabilities: string[];
  auctionStrategyAdvice: string;
  targetPlayersRecommendations: SquadAdvisorRecommendation[];
}
