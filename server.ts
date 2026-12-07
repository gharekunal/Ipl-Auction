import express from 'express';
import type { Request, Response } from 'express';
import { createServer } from 'http';
import { gzipSync } from 'zlib';
import { WebSocketServer, WebSocket } from 'ws';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { INITIAL_TEAMS } from './src/data/teams.ts';
import { INITIAL_PLAYERS } from './src/data/players.ts';
import type {
  Bid,
  ChatMessage,
  FinalAuctionEvaluation,
  HammerStage,
  Player,
  RoomState,
  RoomUser,
  Team,
  TeamFinalRating,
  TradeProposal,
} from './src/types/auction.ts';
import { calculateBestXI, getSuitabilityRecommendations } from './src/utils/bestXiCalculator.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = createServer(app);
const wss = new WebSocketServer({
  server,
  path: '/ws',
  perMessageDeflate: {
    threshold: 1024,
  },
});

// Keep WebSocket connections alive behind Cloud Run & mobile proxies
const wsHeartbeatInterval = setInterval(() => {
  wss.clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) {
      client.ping();
    }
  });
}, 25000);
wss.on('close', () => clearInterval(wsHeartbeatInterval));

const PORT = process.env.PORT || 3000;

app.use(express.json());

// Allow static frontends (e.g. custom domain on Vercel) to connect via VITE_BACKEND_URL
app.use('/api', (req: Request, res: Response, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

function sendCompressedJson(req: Request, res: Response, data: unknown) {
  const json = JSON.stringify(data);
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (acceptEncoding.includes('gzip') && json.length > 1024) {
    const compressed = gzipSync(json);
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Encoding', 'gzip');
    res.setHeader('Vary', 'Accept-Encoding');
    res.send(compressed);
    return;
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.send(json);
}

// Initialize Gemini SDK instance following @google/genai guidelines
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// -------------------------------------------------------------
// In-Memory Authoritative Room State Management
// -------------------------------------------------------------
interface InternalRoom {
  state: RoomState;
  clients: Map<string, { ws: WebSocket; user: RoomUser }>;
  timerId: NodeJS.Timeout | null;
  advanceTimeoutId: NodeJS.Timeout | null;
}

const rooms = new Map<string, InternalRoom>();

// Official IPL-style increment brackets (in Lakhs)
function calculateNextBid(currentBid: number): number {
  if (currentBid < 100) return currentBid + 5;       // +5L under ₹1 Cr
  if (currentBid < 200) return currentBid + 10;      // +10L between ₹1–2 Cr
  if (currentBid < 500) return currentBid + 20;      // +20L between ₹2–5 Cr
  return currentBid + 25;                            // +25L above ₹5 Cr
}

function shufflePlayersWithinSets(rawPlayers: Player[]): Player[] {
  const grouped = new Map<string, Player[]>();
  const setOrder: string[] = [];
  for (const player of rawPlayers) {
    let bucket = grouped.get(player.auctionSet);
    if (!bucket) {
      bucket = [];
      grouped.set(player.auctionSet, bucket);
      setOrder.push(player.auctionSet);
    }
    bucket.push(player);
  }

  const shuffled: Player[] = [];
  for (const setName of setOrder) {
    const bucket = grouped.get(setName)!;
    // Fisher-Yates shuffle within each set so players never appear in the same fixed sequence
    for (let i = bucket.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bucket[i], bucket[j]] = [bucket[j], bucket[i]];
    }
    shuffled.push(...bucket);
  }
  return shuffled;
}

function createSlimPlayer(p: Player): Player {
  return {
    id: p.id,
    name: p.name,
    country: p.country,
    isOverseas: p.isOverseas,
    role: p.role,
    battingStyle: p.battingStyle,
    ...(p.bowlingStyle ? { bowlingStyle: p.bowlingStyle } : {}),
    basePrice: p.basePrice,
    rating: p.rating,
    breakdown: { ...p.breakdown },
    stats: {
      matches: 0,
      ...(typeof p.stats?.strikeRate === 'number' ? { strikeRate: p.stats.strikeRate } : {}),
    },
    recentForm: [],
    tags: [...p.tags],
    status: p.status,
    auctionSet: p.auctionSet,
  };
}

function createNewRoomState(
  roomId: string,
  hostUserId: string = '',
  options: { bidTimerSeconds?: number; startingPurse?: number } = {}
): RoomState {
  const bidTimerSeconds = options.bidTimerSeconds ?? 10;
  const startingPurse = options.startingPurse ?? 12000;
  const teams: Team[] = (JSON.parse(JSON.stringify(INITIAL_TEAMS)) as Team[]).map((t) => ({
    ...t,
    totalPurse: startingPurse,
    remainingPurse: startingPurse,
  }));
  const players: Player[] = shufflePlayersWithinSets(
    INITIAL_PLAYERS.map(createSlimPlayer)
  );

  return {
    roomId,
    roomName: `IPL Auction Room · ${roomId}`,
    hostUserId,
    status: 'lobby',
    activePlayerIndex: 0,
    activePlayer: players[0] || null,
    currentBid: players[0]?.basePrice || 200,
    currentBidderTeamId: null,
    currentBidderUserId: null,
    currentBidderTeamName: null,
    biddingHistory: [],
    recentSales: [],
    chatMessages: [],
    countdown: bidTimerSeconds,
    bidTimerSeconds,
    startingPurse,
    hammerStage: 'bidding',
    autoBotEnabled: false,
    teams,
    players,
    connectedUsers: [],
    skippedSets: [],
    skipSetVotes: [],
    passPlayerVotes: [],
    pendingTrades: [],
    completedTrades: [],
    finalEvaluation: {
      status: 'idle',
      rankings: [],
    },
  };
}

function formatLakhsServer(lakhs: number): string {
  if (lakhs >= 100) {
    const cr = lakhs / 100;
    return `₹${Number.isInteger(cr) ? cr.toFixed(0) : Number(cr.toFixed(2))}Cr`;
  }
  return `₹${lakhs}L`;
}

function getSoldTagline(team: Team, playerName: string): string {
  const map: Record<string, string[]> = {
    csk: [`Whistle Podu! ${playerName} joins Chennai!`, `Super Kings welcome ${playerName}!`],
    mi: [`Mumbai Paltan welcomes ${playerName}!`, `Solid pickup! ${playerName} could be a game-changer`],
    rcb: [`Play Bold! ${playerName} joins Bengaluru!`, `Royal Challengers welcome ${playerName}!`],
    kkr: [`Korbo Lorbo Jeetbo! ${playerName} is a Knight!`, `Knight Riders welcome ${playerName}!`],
    dc: [`Roar Macha! ${playerName} joins Delhi!`, `Capitals welcome ${playerName}!`],
    pbks: [`Sadda Punjab welcomes ${playerName}!`, `Punjab Kings land ${playerName}!`],
    rr: [`Halla Bol! ${playerName} is a Royal!`, `Royals welcome ${playerName}!`],
    srh: [`Orange Army welcomes ${playerName}!`, `Sunrisers strike big with ${playerName}!`],
    gt: [`Aava De! ${playerName} joins Gujarat!`, `Titans welcome ${playerName}!`],
    lsg: [`Super Giants welcome ${playerName}!`, `Solid pickup! ${playerName} could be a game-changer`],
  };
  const choices = map[team.id] || [`Solid pickup! ${playerName} joins ${team.city}!`];
  return choices[Math.floor(Math.random() * choices.length)];
}

function appendChatMessage(
  room: InternalRoom,
  msg: Omit<ChatMessage, 'id' | 'timestamp'>
): ChatMessage {
  const full: ChatMessage = {
    ...msg,
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
  };
  room.state.chatMessages.push(full);
  if (room.state.chatMessages.length > 150) {
    room.state.chatMessages = room.state.chatMessages.slice(-150);
  }
  return full;
}

function broadcastDelta(
  room: InternalRoom,
  payloadObj: Record<string, unknown>,
  excludeUserId?: string
) {
  const payload = JSON.stringify(payloadObj);
  room.clients.forEach(({ ws }, clientUserId) => {
    if (excludeUserId && clientUserId === excludeUserId) return;
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  });
}

function broadcastRoomMetaDelta(
  room: InternalRoom,
  eventType: string,
  extraData: Record<string, unknown> = {},
  excludeUserId?: string
) {
  const { state } = room;
  broadcastDelta(
    room,
    {
      type: 'room_meta_delta',
      eventType,
      hostUserId: state.hostUserId,
      status: state.status,
      startingPurse: state.startingPurse,
      bidTimerSeconds: state.bidTimerSeconds,
      countdown: state.countdown,
      connectedUsers: state.connectedUsers,
      teams: state.teams,
      ...extraData,
    },
    excludeUserId
  );
}

function getOrCreateRoom(roomId: string): InternalRoom {
  const cleanId = roomId.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'ESZGY5';
  let room = rooms.get(cleanId);
  if (!room) {
    const state = createNewRoomState(cleanId);
    room = {
      state,
      clients: new Map(),
      timerId: null,
      advanceTimeoutId: null,
    };
    rooms.set(cleanId, room);
  }
  return room;
}

function broadcastRoomState(
  room: InternalRoom,
  eventType: string = 'state_update',
  extraData: Record<string, unknown> = {}
) {
  const payload = JSON.stringify({
    type: eventType,
    state: room.state,
    ...extraData,
  });

  room.clients.forEach(({ ws }) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  });
}

function startRoomTimer(room: InternalRoom) {
  if (room.timerId) return;

  room.timerId = setInterval(() => {
    const { state } = room;
    if (state.status !== 'bidding') return;

    if (state.countdown > 0) {
      state.countdown -= 1;

      let stage: HammerStage = 'bidding';
      const twiceThreshold = Math.min(2, Math.max(1, state.bidTimerSeconds - 2));
      const onceThreshold = Math.min(4, Math.max(2, Math.floor(state.bidTimerSeconds / 2)));
      if (state.countdown <= twiceThreshold) {
        stage = 'going_twice';
      } else if (state.countdown <= onceThreshold) {
        stage = 'going_once';
      }
      state.hammerStage = stage;

      // Send lightweight timer_tick payload (~80 bytes) instead of full 600-player state every second
      const tickPayload = JSON.stringify({
        type: 'timer_tick',
        countdown: state.countdown,
        hammerStage: state.hammerStage,
      });
      room.clients.forEach(({ ws }) => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(tickPayload);
        }
      });
    } else {
      finalizePlayerAuction(room);
    }
  }, 1000);
}

function stopRoomTimer(room: InternalRoom) {
  if (room.timerId) {
    clearInterval(room.timerId);
    room.timerId = null;
  }
}

// Bot Bidding Engine: unclaimed teams place competitive bids
function handleBotBidding(room: InternalRoom) {
  const { state } = room;
  const player = state.activePlayer;
  if (!player || state.status !== 'bidding') return;

  const botUpperLimit = Math.max(3, state.bidTimerSeconds - 1);
  if (state.countdown > botUpperLimit || state.countdown < 1) return;
  if (Math.random() > 0.42) return;

  const nextBid = state.biddingHistory.length === 0 ? player.basePrice : calculateNextBid(state.currentBid);

  const candidateTeams = state.teams.filter(t => {
    if (t.id === state.currentBidderTeamId) return false;
    if (t.claimedByUserId && !t.isBot) return false;
    if (t.remainingPurse < nextBid) return false;
    if (t.playersBought.length >= 25) return false;
    if (player.isOverseas && t.overseasCount >= 8) return false;

    const remainingSlotsNeeded = Math.max(0, 12 - (t.playersBought.length + 1));
    if (t.remainingPurse - nextBid < remainingSlotsNeeded * 50) return false;

    const ratingCeiling =
      player.rating >= 97 ? 2000 :
      player.rating >= 95 ? 1500 :
      player.rating >= 93 ? 1100 :
      player.rating >= 91 ? 750 : 500;

    if (nextBid > ratingCeiling && Math.random() > 0.2) return false;
    return true;
  });

  if (candidateTeams.length === 0) return;

  // Prefer teams with fewer players or higher remaining purse
  candidateTeams.sort((a, b) => b.remainingPurse - a.remainingPurse);
  const topPool = candidateTeams.slice(0, Math.min(3, candidateTeams.length));
  const chosenTeam = topPool[Math.floor(Math.random() * topPool.length)];

  placeBid(room, chosenTeam.id, 'ai_bot', `${chosenTeam.shortName} AI`);
}

function placeBid(room: InternalRoom, teamId: string, userId: string, userName: string): boolean {
  const { state } = room;
  if (state.status !== 'bidding' || !state.activePlayer) return false;

  const team = state.teams.find(t => t.id === teamId);
  if (!team) return false;
  if (state.currentBidderTeamId === teamId) return false;
  if (team.playersBought.length >= 25) return false;

  const bidAmount =
    state.biddingHistory.length === 0
      ? state.activePlayer.basePrice
      : calculateNextBid(state.currentBid);

  if (team.remainingPurse < bidAmount) return false;
  if (state.activePlayer.isOverseas && team.overseasCount >= 8) return false;

  const newBid: Bid = {
    id: `bid_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    amount: bidAmount,
    teamId: team.id,
    teamName: team.name,
    teamShortName: team.shortName,
    userId,
    userName,
    timestamp: Date.now(),
  };

  state.currentBid = bidAmount;
  state.currentBidderTeamId = team.id;
  state.currentBidderTeamName = team.name;
  state.currentBidderUserId = userId;
  state.biddingHistory.push(newBid);

  // PlayAuctionGame rule: reset timer to configured bidTimerSeconds on every new bid
  state.countdown = state.bidTimerSeconds;
  state.hammerStage = 'bidding';
  // Remove bidder from pass votes if they previously passed
  state.passPlayerVotes = state.passPlayerVotes.filter(id => id !== teamId);

  const bidChatMsg = appendChatMessage(room, {
    kind: 'bid_placed',
    userId,
    userName,
    teamId: team.id,
    teamName: team.name,
    teamCity: team.city,
    teamShortName: team.shortName,
    teamColor: team.primaryColor,
    text: `${team.city} bid ${formatLakhsServer(bidAmount)} for ${state.activePlayer.name}`,
    meta: {
      playerName: state.activePlayer.name,
      price: bidAmount,
    },
  });

  // Ultra-lightweight ~350-byte delta broadcast (avoids re-sending 600 players on every bid click!)
  broadcastDelta(room, {
    type: 'bid_delta',
    currentBid: state.currentBid,
    currentBidderTeamId: state.currentBidderTeamId,
    currentBidderTeamName: state.currentBidderTeamName,
    currentBidderUserId: state.currentBidderUserId,
    countdown: state.countdown,
    hammerStage: state.hammerStage,
    passPlayerVotes: state.passPlayerVotes,
    bid: newBid,
    chatMessage: bidChatMsg,
  });

  return true;
}

function finalizePlayerAuction(room: InternalRoom) {
  const { state } = room;
  const player = state.activePlayer;
  if (!player) return;

  if (state.currentBidderTeamId) {
    const winningTeam = state.teams.find(t => t.id === state.currentBidderTeamId);
    if (winningTeam) {
      winningTeam.remainingPurse -= state.currentBid;
      const boughtPlayer: Player = {
        ...player,
        status: 'sold',
        soldPrice: state.currentBid,
        soldToTeamId: winningTeam.id,
      };
      winningTeam.playersBought.push(boughtPlayer);
      if (player.isOverseas) {
        winningTeam.overseasCount += 1;
      }

      const poolPlayer = state.players.find(p => p.id === player.id);
      if (poolPlayer) {
        poolPlayer.status = 'sold';
        poolPlayer.soldPrice = state.currentBid;
        poolPlayer.soldToTeamId = winningTeam.id;
      }

      state.recentSales.unshift({
        id: `sale_${Date.now()}`,
        playerName: boughtPlayer.name,
        role: boughtPlayer.role,
        teamId: winningTeam.id,
        teamShortName: winningTeam.shortName,
        teamColor: winningTeam.primaryColor,
        amount: state.currentBid,
        outcome: 'sold',
        timestamp: Date.now(),
      });
      state.recentSales = state.recentSales.slice(0, 12);

      state.hammerStage = 'sold';
      state.status = 'sold';

      const tagline = getSoldTagline(winningTeam, boughtPlayer.name);
      appendChatMessage(room, {
        kind: 'player_sold',
        userName: winningTeam.claimedByUserName || winningTeam.city,
        teamId: winningTeam.id,
        teamName: winningTeam.name,
        teamCity: winningTeam.city,
        teamShortName: winningTeam.shortName,
        teamColor: winningTeam.primaryColor,
        text: `${boughtPlayer.name} → ${formatLakhsServer(state.currentBid)}`,
        meta: {
          playerName: boughtPlayer.name,
          playerRole: boughtPlayer.role,
          isOverseas: boughtPlayer.isOverseas,
          auctionSet: boughtPlayer.auctionSet,
          price: state.currentBid,
          tagline,
          squadCount: winningTeam.playersBought.length,
          overseasCount: winningTeam.overseasCount,
        },
      });

      broadcastRoomState(room, 'player_sold', {
        player: boughtPlayer,
        teamId: winningTeam.id,
        teamName: winningTeam.name,
        teamCity: winningTeam.city,
        soldPrice: state.currentBid,
      });
    }
  } else {
    const poolPlayer = state.players.find(p => p.id === player.id);
    if (poolPlayer) {
      poolPlayer.status = 'unsold';
    }

    state.recentSales.unshift({
      id: `sale_${Date.now()}`,
      playerName: player.name,
      role: player.role,
      outcome: 'unsold',
      timestamp: Date.now(),
    });
    state.recentSales = state.recentSales.slice(0, 12);

    state.hammerStage = 'unsold';
    state.status = 'unsold';

    appendChatMessage(room, {
      kind: 'player_unsold',
      text: `${player.name} went UNSOLD`,
      meta: {
        playerName: player.name,
        playerRole: player.role,
        isOverseas: player.isOverseas,
        auctionSet: player.auctionSet,
      },
    });

    broadcastRoomState(room, 'player_unsold', {
      player,
    });
  }

  if (room.advanceTimeoutId) clearTimeout(room.advanceTimeoutId);
  room.advanceTimeoutId = setTimeout(() => {
    advanceToNextPlayer(room);
  }, 3200);
}

// Skip the entire current set (marks remaining upcoming/bidding players in that set as skipped)
function skipCurrentSet(room: InternalRoom, reason: string = 'Set skipped in queue') {
  const { state } = room;
  const activeSet = state.activePlayer?.auctionSet;
  if (!activeSet) return;

  if (room.advanceTimeoutId) {
    clearTimeout(room.advanceTimeoutId);
    room.advanceTimeoutId = null;
  }

  let skippedCount = 0;
  state.players.forEach(p => {
    if (p.auctionSet === activeSet && (p.status === 'upcoming' || p.status === 'bidding')) {
      p.status = 'skipped';
      skippedCount += 1;
    }
  });

  if (!state.skippedSets.includes(activeSet)) {
    state.skippedSets.push(activeSet);
  }
  state.skipSetVotes = [];
  state.passPlayerVotes = [];

  appendChatMessage(room, {
    kind: 'set_skipped',
    text: `Skipped ${activeSet} (${skippedCount} players bypassed)`,
    meta: {
      skippedSet: activeSet,
      skippedCount,
    },
  });

  broadcastRoomState(room, 'set_skipped', {
    skippedSet: activeSet,
    skippedCount,
    reason,
  });

  advanceToNextPlayer(room);
}

// Advance to next upcoming player in a non-skipped set
function advanceToNextPlayer(room: InternalRoom, specificPlayerId?: string) {
  const { state } = room;
  if (room.advanceTimeoutId) {
    clearTimeout(room.advanceTimeoutId);
    room.advanceTimeoutId = null;
  }

  // If current active player was still marked 'bidding', restore to upcoming when switching manually
  if (specificPlayerId && state.activePlayer && state.activePlayer.status === 'bidding') {
    const prevPool = state.players.find(p => p.id === state.activePlayer?.id);
    if (prevPool && prevPool.status === 'bidding') {
      prevPool.status = 'upcoming';
    }
  }

  let nextPlayer: Player | undefined;
  let nextIndex = -1;

  if (specificPlayerId) {
    nextIndex = state.players.findIndex(p => p.id === specificPlayerId && p.status === 'upcoming');
    if (nextIndex !== -1) {
      nextPlayer = state.players[nextIndex];
      // Un-skip set if specifically nominated
      state.skippedSets = state.skippedSets.filter(s => s !== nextPlayer?.auctionSet);
    }
  } else {
    // Auto-mark any upcoming players in skippedSets as 'skipped'
    state.players.forEach(p => {
      if (p.status === 'upcoming' && state.skippedSets.includes(p.auctionSet)) {
        p.status = 'skipped';
      }
    });

    nextIndex = state.players.findIndex(
      (p, idx) => idx > state.activePlayerIndex && p.status === 'upcoming'
    );
    if (nextIndex === -1) {
      nextIndex = state.players.findIndex(p => p.status === 'upcoming');
    }
    if (nextIndex !== -1) {
      nextPlayer = state.players[nextIndex];
    }
  }

  if (nextPlayer) {
    const prevSet = state.activePlayer?.auctionSet;
    if (prevSet !== nextPlayer.auctionSet) {
      state.skipSetVotes = [];
    }

    state.activePlayerIndex = nextIndex;
    state.activePlayer = nextPlayer;
    state.currentBid = nextPlayer.basePrice;
    state.currentBidderTeamId = null;
    state.currentBidderUserId = null;
    state.currentBidderTeamName = null;
    state.biddingHistory = [];
    state.passPlayerVotes = [];
    state.countdown = state.bidTimerSeconds;
    state.hammerStage = 'bidding';
    state.status = 'bidding';

    nextPlayer.status = 'bidding';

    startRoomTimer(room);

    broadcastRoomState(room, 'new_player_round', {
      player: nextPlayer,
      playerIndex: nextIndex,
    });
  } else {
    completeAuctionAndEvaluate(room);
  }
}

// Fast-forward remaining players via quick realistic simulation and immediately run AI grading
function quickSimRemainingAuction(room: InternalRoom) {
  const { state } = room;
  stopRoomTimer(room);
  if (room.advanceTimeoutId) {
    clearTimeout(room.advanceTimeoutId);
    room.advanceTimeoutId = null;
  }

  const remaining = state.players.filter(
    p => (p.status === 'upcoming' || p.status === 'bidding') && !state.skippedSets.includes(p.auctionSet)
  );

  for (const player of remaining) {
    // Stop simulating once every franchise has a full competitive squad (18+ players) or cannot afford more
    const teamsStillNeedingPlayers = state.teams.filter(
      (t) => t.playersBought.length < 20 && t.remainingPurse >= 30
    );
    if (teamsStillNeedingPlayers.length === 0) {
      player.status = 'unsold';
      continue;
    }

    const eligibleTeams = state.teams.filter(t => {
      if (t.playersBought.length >= 22) return false;
      if (player.isOverseas && t.overseasCount >= 8) return false;
      if (t.remainingPurse < player.basePrice) return false;
      // Preserve purse for at least 15 squad slots
      const slotsToReserve = Math.max(0, 15 - (t.playersBought.length + 1));
      if (t.remainingPurse - player.basePrice < slotsToReserve * 30) return false;
      return true;
    });

    if (eligibleTeams.length === 0) {
      player.status = 'unsold';
      continue;
    }

    // Score each team's need + purse to pick realistic winner
    eligibleTeams.sort((a, b) => {
      const aNeed = (a.playersBought.length < 11 ? 30 : 0) + a.remainingPurse / 400;
      const bNeed = (b.playersBought.length < 11 ? 30 : 0) + b.remainingPurse / 400;
      return bNeed - aNeed;
    });

    const winner = eligibleTeams[Math.floor(Math.random() * Math.min(3, eligibleTeams.length))];
    const fairPrice = Math.min(
      winner.remainingPurse,
      Math.max(
        player.basePrice,
        Math.round((player.basePrice * (player.rating >= 96 ? 4.5 : player.rating >= 93 ? 3 : 2)) / 25) * 25
      )
    );

    winner.remainingPurse -= fairPrice;
    player.status = 'sold';
    player.soldPrice = fairPrice;
    player.soldToTeamId = winner.id;
    winner.playersBought.push({ ...player });
    if (player.isOverseas) winner.overseasCount += 1;

    state.recentSales.unshift({
      id: `sim_${player.id}_${Date.now()}`,
      playerName: player.name,
      role: player.role,
      teamId: winner.id,
      teamShortName: winner.shortName,
      teamColor: winner.primaryColor,
      amount: fairPrice,
      outcome: 'sold',
      timestamp: Date.now(),
    });
  }

  state.recentSales = state.recentSales.slice(0, 12);
  completeAuctionAndEvaluate(room);
}

// -------------------------------------------------------------
// Automatic Post-Auction AI-Based Best Squad Rating (Gemini)
// -------------------------------------------------------------
async function completeAuctionAndEvaluate(room: InternalRoom) {
  const { state } = room;
  stopRoomTimer(room);
  if (room.advanceTimeoutId) {
    clearTimeout(room.advanceTimeoutId);
    room.advanceTimeoutId = null;
  }

  // Mark any lingering 'bidding' player as unsold
  state.players.forEach(p => {
    if (p.status === 'bidding') p.status = 'unsold';
  });

  state.status = 'completed';
  state.activePlayer = null;
  state.finalEvaluation = {
    status: 'generating',
    rankings: [],
  };

  broadcastRoomState(room, 'auction_completed');

  await runAutomaticAISquadEvaluation(room);
}

async function runAutomaticAISquadEvaluation(room: InternalRoom) {
  const { state } = room;
  state.finalEvaluation = {
    status: 'generating',
    rankings: [],
  };
  broadcastRoomState(room, 'final_evaluation_loading');

  const activeTeams = state.teams.filter(t => t.playersBought.length > 0);

  if (activeTeams.length === 0) {
    state.finalEvaluation = {
      status: 'error',
      rankings: [],
      errorMessage: 'No players were drafted by any team yet. Buy players or run Quick Sim to generate AI squad ratings.',
    };
    broadcastRoomState(room, 'final_evaluation_error');
    return;
  }

  const ai = getAiClient();
  if (!ai) {
    state.finalEvaluation = {
      status: 'error',
      rankings: [],
      errorMessage:
        'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets to generate automatic AI squad ratings.',
    };
    broadcastRoomState(room, 'final_evaluation_error');
    return;
  }

  try {
    // Prepare structured summary of every team's drafted squad + Best XI stats
    const teamSummaries = activeTeams.map(team => {
      const bestXI = calculateBestXI(team, 'flat');
      const roster = team.playersBought
        .map(p => `${p.name} (${p.role}, Rating ${p.rating}, ${p.isOverseas ? 'OS' : 'IND'}, Bought ₹${((p.soldPrice || p.basePrice) / 100).toFixed(2)}Cr)`)
        .join(', ');
      return {
        teamId: team.id,
        teamName: team.name,
        shortName: team.shortName,
        owner: team.claimedByUserName || 'AI Manager',
        playersCount: team.playersBought.length,
        overseasCount: team.overseasCount,
        remainingPurseCr: Number((team.remainingPurse / 100).toFixed(2)),
        tradeUsed: team.tradeUsed,
        bestXIMetrics: bestXI.ratings,
        roster,
      };
    });

    const prompt = `You are the Chief Cricket Analyst & IPL Auction Judge. The multiplayer IPL Auction has finished!
Evaluate EVERY team listed below and determine who built the BEST overall IPL squad based on:
- Batting firepower & depth
- Bowling balance (Powerplay + Spin + Death overs)
- Wicketkeeper & All-rounder availability
- Overseas vs Indian core balance
- Value for money / purse efficiency

Teams Data:
${JSON.stringify(teamSummaries, null, 2)}

Rank ALL ${activeTeams.length} teams from rank 1 (Best Squad Champion) to rank ${activeTeams.length}.
Keep every summary crisp, clear, exciting, and easy for fans to read (1-2 short sentences per team).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are an authoritative IPL cricket pundit grading completed auction squads. Always return valid JSON matching the exact schema, ranking every single provided teamId.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            championTeamId: { type: Type.STRING, description: 'teamId of the #1 best squad' },
            headline: { type: Type.STRING, description: 'Short punchy championship headline (max 12 words)' },
            overallVerdict: { type: Type.STRING, description: '2 concise sentences comparing the top squads and why the winner won.' },
            rankings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  teamId: { type: Type.STRING },
                  rank: { type: Type.INTEGER },
                  aiRating: { type: Type.INTEGER, description: 'Overall AI squad rating from 0 to 100' },
                  grade: { type: Type.STRING, description: 'Letter grade: S, A+, A, B+, B, or C' },
                  battingScore: { type: Type.INTEGER, description: '0 to 100' },
                  bowlingScore: { type: Type.INTEGER, description: '0 to 100' },
                  balanceScore: { type: Type.INTEGER, description: '0 to 100' },
                  valueScore: { type: Type.INTEGER, description: '0 to 100' },
                  mvpPlayer: { type: Type.STRING, description: 'Best signing on this squad' },
                  strengths: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                    description: 'Exactly 2 short strengths',
                  },
                  weakness: { type: Type.STRING, description: '1 short area to improve' },
                  summary: { type: Type.STRING, description: '1-2 clear sentences explaining the team rating' },
                },
                required: [
                  'teamId',
                  'rank',
                  'aiRating',
                  'grade',
                  'battingScore',
                  'bowlingScore',
                  'balanceScore',
                  'valueScore',
                  'mvpPlayer',
                  'strengths',
                  'weakness',
                  'summary',
                ],
              },
            },
          },
          required: ['championTeamId', 'headline', 'overallVerdict', 'rankings'],
        },
      },
    });

    const rawJson = (response.text || '{}').trim();
    const parsed = JSON.parse(rawJson);

    const enrichedRankings: TeamFinalRating[] = (parsed.rankings || [])
      .map((r: TeamFinalRating) => {
        const team = state.teams.find(t => t.id === r.teamId);
        return {
          ...r,
          teamName: team?.name || r.teamId.toUpperCase(),
          teamShortName: team?.shortName || r.teamId.toUpperCase(),
        };
      })
      .sort((a: TeamFinalRating, b: TeamFinalRating) => a.rank - b.rank);

    const champion = state.teams.find(t => t.id === parsed.championTeamId) || state.teams.find(t => t.id === enrichedRankings[0]?.teamId);

    const evaluation: FinalAuctionEvaluation = {
      status: 'ready',
      championTeamId: champion?.id || enrichedRankings[0]?.teamId,
      championTeamName: champion?.name || enrichedRankings[0]?.teamName,
      headline: parsed.headline || `${champion?.name || 'Champion'} Wins Best Squad Award!`,
      overallVerdict: parsed.overallVerdict || 'AI evaluation completed across all franchises.',
      rankings: enrichedRankings,
      generatedAt: Date.now(),
    };

    state.finalEvaluation = evaluation;
    broadcastRoomState(room, 'final_evaluation_ready', { evaluation });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate AI squad evaluation.';
    console.error('Gemini automatic final squad rating failed:', err);
    state.finalEvaluation = {
      status: 'error',
      rankings: [],
      errorMessage: `AI rating service error: ${message}`,
    };
    broadcastRoomState(room, 'final_evaluation_error', { error: message });
  }
}

// -------------------------------------------------------------
// One-Time Franchise Trade Execution
// -------------------------------------------------------------
function executeTrade(room: InternalRoom, trade: TradeProposal): { ok: boolean; error?: string } {
  const { state } = room;
  const fromTeam = state.teams.find(t => t.id === trade.fromTeamId);
  const toTeam = state.teams.find(t => t.id === trade.toTeamId);

  if (!fromTeam || !toTeam) return { ok: false, error: 'One of the franchises was not found.' };
  if (fromTeam.tradeUsed) return { ok: false, error: `${fromTeam.shortName} has already used its one-time trade.` };
  if (toTeam.tradeUsed) return { ok: false, error: `${toTeam.shortName} has already used its one-time trade.` };

  const offeredIdx = fromTeam.playersBought.findIndex(p => p.id === trade.offeredPlayerId);
  const requestedIdx = toTeam.playersBought.findIndex(p => p.id === trade.requestedPlayerId);

  if (offeredIdx === -1) return { ok: false, error: `${trade.offeredPlayerName} is no longer on ${fromTeam.shortName}.` };
  if (requestedIdx === -1) return { ok: false, error: `${trade.requestedPlayerName} is no longer on ${toTeam.shortName}.` };

  const offeredPlayer = fromTeam.playersBought[offeredIdx];
  const requestedPlayer = toTeam.playersBought[requestedIdx];

  // Validate purse after cash adjustment
  const newFromPurse = fromTeam.remainingPurse - trade.cashAdjustment;
  const newToPurse = toTeam.remainingPurse + trade.cashAdjustment;
  if (newFromPurse < 0 || newToPurse < 0) {
    return { ok: false, error: 'Insufficient remaining purse for the cash adjustment.' };
  }

  // Validate overseas quota (<= 8)
  const newFromOverseas = fromTeam.overseasCount - (offeredPlayer.isOverseas ? 1 : 0) + (requestedPlayer.isOverseas ? 1 : 0);
  const newToOverseas = toTeam.overseasCount - (requestedPlayer.isOverseas ? 1 : 0) + (offeredPlayer.isOverseas ? 1 : 0);
  if (newFromOverseas > 8 || newToOverseas > 8) {
    return { ok: false, error: 'Trade would violate the 8 overseas players squad cap.' };
  }

  // Atomically perform swap
  fromTeam.playersBought.splice(offeredIdx, 1);
  toTeam.playersBought.splice(requestedIdx, 1);

  const swappedToFrom: Player = { ...requestedPlayer, soldToTeamId: fromTeam.id };
  const swappedToTarget: Player = { ...offeredPlayer, soldToTeamId: toTeam.id };

  fromTeam.playersBought.push(swappedToFrom);
  toTeam.playersBought.push(swappedToTarget);

  fromTeam.remainingPurse = newFromPurse;
  toTeam.remainingPurse = newToPurse;
  fromTeam.overseasCount = newFromOverseas;
  toTeam.overseasCount = newToOverseas;

  // Enforce strict ONE-TIME trade limit on BOTH teams
  fromTeam.tradeUsed = true;
  toTeam.tradeUsed = true;

  // Update main player pool records
  const poolOffered = state.players.find(p => p.id === offeredPlayer.id);
  if (poolOffered) poolOffered.soldToTeamId = toTeam.id;
  const poolRequested = state.players.find(p => p.id === requestedPlayer.id);
  if (poolRequested) poolRequested.soldToTeamId = fromTeam.id;

  trade.status = 'accepted';
  trade.resolvedAt = Date.now();

  // Remove this trade + cancel any other pending trades involving either team since their 1-time trade is now used
  state.pendingTrades = state.pendingTrades.filter(
    t => t.id !== trade.id && t.fromTeamId !== fromTeam.id && t.toTeamId !== fromTeam.id && t.fromTeamId !== toTeam.id && t.toTeamId !== toTeam.id
  );
  state.completedTrades.unshift(trade);

  appendChatMessage(room, {
    kind: 'trade_completed',
    teamId: fromTeam.id,
    teamShortName: fromTeam.shortName,
    teamColor: fromTeam.primaryColor,
    text: `TRADE DONE: ${fromTeam.shortName} (${trade.offeredPlayerName}) ↔ ${toTeam.shortName} (${trade.requestedPlayerName})`,
    meta: {
      fromTeamShortName: fromTeam.shortName,
      toTeamShortName: toTeam.shortName,
      offeredPlayerName: trade.offeredPlayerName,
      requestedPlayerName: trade.requestedPlayerName,
      cashAdjustment: trade.cashAdjustment,
    },
  });

  broadcastRoomState(room, 'trade_completed', { trade });
  return { ok: true };
}

// -------------------------------------------------------------
// WebSocket Protocol Handling
// -------------------------------------------------------------
wss.on('connection', (ws: WebSocket) => {
  let userSession: { roomId: string; userId: string } | null = null;

  ws.on('message', (messageRaw: string) => {
    try {
      const data = JSON.parse(messageRaw.toString());
      const { type, roomId, userId, userName, teamId } = data;

      if (!roomId) return;
      const room = getOrCreateRoom(roomId);

      switch (type) {
        case 'join_room': {
          userSession = { roomId: room.state.roomId, userId };
          const isHost = room.state.connectedUsers.length === 0 || !room.state.hostUserId || room.state.hostUserId === userId;
          if (isHost) {
            room.state.hostUserId = userId;
            // Apply initial host settings when creating/opening a fresh lobby room
            if (room.state.status === 'lobby' && room.state.connectedUsers.length === 0) {
              if (typeof data.bidTimerSeconds === 'number') {
                const clampedTimer = Math.max(5, Math.min(30, Math.round(data.bidTimerSeconds)));
                room.state.bidTimerSeconds = clampedTimer;
                room.state.countdown = clampedTimer;
              }
              if (typeof data.startingPurse === 'number') {
                const clampedPurse = Math.max(5000, Math.min(25000, Math.round(data.startingPurse)));
                room.state.startingPurse = clampedPurse;
                for (const t of room.state.teams) {
                  t.totalPurse = clampedPurse;
                  t.remainingPurse = clampedPurse;
                }
              }
            }
          }

          let existingUser = room.state.connectedUsers.find(u => u.userId === userId);
          const wasAlreadyConnected = Boolean(existingUser);
          let autoClaimedTeam: Team | null = null;

          if (!existingUser) {
            existingUser = {
              userId,
              userName: userName || `Manager-${userId.substring(0, 4)}`,
              teamId: null,
              isHost,
            };
            room.state.connectedUsers.push(existingUser);
          } else {
            existingUser.userName = userName || existingUser.userName;
            existingUser.isHost = room.state.hostUserId === userId;
          }

          if (teamId) {
            const team = room.state.teams.find(t => t.id === teamId);
            if (team && (!team.claimedByUserId || team.claimedByUserId === userId)) {
              const newlyClaimed = team.claimedByUserId !== userId;
              team.claimedByUserId = userId;
              team.claimedByUserName = existingUser.userName;
              team.isBot = false;
              existingUser.teamId = team.id;
              if (newlyClaimed) autoClaimedTeam = team;
            }
          }

          room.clients.set(userId, { ws, user: existingUser });

          const appendedMessages: ChatMessage[] = [];
          if (!wasAlreadyConnected) {
            const userTeam = existingUser.teamId
              ? room.state.teams.find(t => t.id === existingUser!.teamId)
              : null;
            appendedMessages.push(
              appendChatMessage(room, {
                kind: 'join',
                userId: existingUser.userId,
                userName: existingUser.userName,
                teamId: userTeam?.id || null,
                teamName: userTeam?.name,
                teamShortName: userTeam?.shortName,
                teamColor: userTeam?.primaryColor,
                text: `${existingUser.userName} joined the auction room`,
              })
            );
          }

          if (autoClaimedTeam) {
            appendedMessages.push(
              appendChatMessage(room, {
                kind: 'team_select',
                userId: existingUser.userId,
                userName: existingUser.userName,
                teamId: autoClaimedTeam.id,
                teamName: autoClaimedTeam.name,
                teamCity: autoClaimedTeam.city,
                teamShortName: autoClaimedTeam.shortName,
                teamColor: autoClaimedTeam.primaryColor,
                text: `${existingUser.userName} selected ${autoClaimedTeam.city}`,
              })
            );
          }

          // Send full state ONCE only to the newly joined client
          ws.send(
            JSON.stringify({
              type: 'init_state',
              state: room.state,
              user: existingUser,
            })
          );

          // Notify other connected friends with a tiny ~1KB presence delta (no 600-player re-broadcast!)
          broadcastRoomMetaDelta(
            room,
            'user_joined',
            { user: existingUser, newChatMessages: appendedMessages },
            userId
          );
          break;
        }

        case 'update_user_name': {
          if (!userId || !userName) return;
          const cleanName = String(userName).trim().slice(0, 32);
          if (!cleanName) return;
          const user = room.state.connectedUsers.find(u => u.userId === userId);
          if (!user) return;
          const prevName = user.userName;
          if (prevName === cleanName) return;

          user.userName = cleanName;
          const managedTeam = room.state.teams.find(t => t.claimedByUserId === userId);
          if (managedTeam) {
            managedTeam.claimedByUserName = cleanName;
          }

          const renameMsg = appendChatMessage(room, {
            kind: 'system',
            userId,
            userName: cleanName,
            teamId: managedTeam?.id || null,
            teamShortName: managedTeam?.shortName,
            teamColor: managedTeam?.primaryColor,
            text: `${prevName} is now known as ${cleanName}`,
          });

          broadcastRoomMetaDelta(room, 'user_updated', {
            userId,
            userName: cleanName,
            newChatMessages: [renameMsg],
          });
          break;
        }

        case 'claim_team': {
          if (!userId || !teamId) return;
          const user = room.state.connectedUsers.find(u => u.userId === userId);
          if (!user) return;

          const targetTeam = room.state.teams.find(t => t.id === teamId);
          if (!targetTeam) return;
          // Prevent stealing another connected human's team
          if (
            targetTeam.claimedByUserId &&
            targetTeam.claimedByUserId !== userId &&
            room.state.connectedUsers.some(u => u.userId === targetTeam.claimedByUserId)
          ) {
            ws.send(JSON.stringify({ type: 'error_toast', message: `${targetTeam.shortName} is already managed by ${targetTeam.claimedByUserName}.` }));
            return;
          }

          if (user.teamId === teamId && targetTeam.claimedByUserId === userId) {
            return;
          }

          const prevTeam = room.state.teams.find(t => t.claimedByUserId === userId);
          room.state.teams.forEach(t => {
            if (t.claimedByUserId === userId) {
              t.claimedByUserId = undefined;
              t.claimedByUserName = undefined;
              t.isBot = true;
            }
          });

          targetTeam.claimedByUserId = userId;
          targetTeam.claimedByUserName = user.userName;
          targetTeam.isBot = false;
          user.teamId = teamId;

          const claimMsg = appendChatMessage(room, {
            kind: 'team_select',
            userId,
            userName: user.userName,
            teamId: targetTeam.id,
            teamName: targetTeam.name,
            teamCity: targetTeam.city,
            teamShortName: targetTeam.shortName,
            teamColor: targetTeam.primaryColor,
            text: `${user.userName} selected ${targetTeam.city}`,
            meta: {
              previousTeamShortName: prevTeam?.shortName,
            },
          });

          broadcastRoomMetaDelta(room, 'team_claimed', {
            teamId,
            userId,
            userName: user.userName,
            newChatMessages: [claimMsg],
          });
          break;
        }

        case 'place_bid': {
          const user = room.state.connectedUsers.find(u => u.userId === userId);
          const activeTeamId = teamId || user?.teamId;
          if (!activeTeamId) return;
          placeBid(room, activeTeamId, userId, user?.userName || 'Manager');
          break;
        }

        case 'start_auction': {
          if (room.state.status === 'lobby' || room.state.status === 'paused') {
            const wasLobby = room.state.status === 'lobby';
            room.state.status = 'bidding';
            if (wasLobby) {
              appendChatMessage(room, {
                kind: 'system',
                userId,
                text: '⚡ Auction has started!',
              });
            }
            if (!room.state.activePlayer || room.state.activePlayer.status !== 'bidding') {
              const firstUpcoming = room.state.players.find(
                p => p.status === 'upcoming' && !room.state.skippedSets.includes(p.auctionSet)
              );
              if (firstUpcoming) {
                advanceToNextPlayer(room, firstUpcoming.id);
              } else {
                completeAuctionAndEvaluate(room);
              }
            } else {
              startRoomTimer(room);
              broadcastRoomState(room, 'auction_started');
            }
          }
          break;
        }

        case 'pause_auction': {
          const isRoomHost =
            room.state.hostUserId === userId ||
            room.state.connectedUsers[0]?.userId === userId;
          if (!isRoomHost) {
            ws.send(
              JSON.stringify({
                type: 'error_toast',
                message: 'Only the host can pause or resume the auction.',
              })
            );
            return;
          }

          if (room.state.status === 'bidding') {
            room.state.status = 'paused';
            stopRoomTimer(room);
            appendChatMessage(room, {
              kind: 'system',
              userId,
              text: '⏸ Auction paused by host.',
            });
            broadcastRoomState(room, 'auction_paused');
          } else if (room.state.status === 'paused') {
            room.state.status = 'bidding';
            startRoomTimer(room);
            appendChatMessage(room, {
              kind: 'system',
              userId,
              text: '▶ Auction resumed by host.',
            });
            broadcastRoomState(room, 'auction_resumed');
          }
          break;
        }

        case 'update_room_settings': {
          const isRoomHost =
            room.state.hostUserId === userId ||
            room.state.connectedUsers[0]?.userId === userId;
          if (!isRoomHost) {
            ws.send(
              JSON.stringify({
                type: 'error_toast',
                message: 'Only the host can change room settings.',
              })
            );
            return;
          }

          const changes: string[] = [];

          if (typeof data.bidTimerSeconds === 'number' && Number.isFinite(data.bidTimerSeconds)) {
            const clampedTimer = Math.max(5, Math.min(30, Math.round(data.bidTimerSeconds)));
            if (clampedTimer !== room.state.bidTimerSeconds) {
              room.state.bidTimerSeconds = clampedTimer;
              if (room.state.status === 'lobby' || room.state.countdown > clampedTimer) {
                room.state.countdown = clampedTimer;
              }
              changes.push(`Bid Timer ${clampedTimer}s`);
            }
          }

          if (typeof data.startingPurse === 'number' && Number.isFinite(data.startingPurse)) {
            const clampedPurse = Math.max(5000, Math.min(25000, Math.round(data.startingPurse / 100) * 100));
            const anyPlayerSold = room.state.teams.some(t => t.playersBought.length > 0);
            if (clampedPurse !== room.state.startingPurse) {
              if (room.state.status !== 'lobby' && anyPlayerSold) {
                ws.send(
                  JSON.stringify({
                    type: 'error_toast',
                    message: 'Starting purse can only be changed before players are sold.',
                  })
                );
              } else {
                room.state.startingPurse = clampedPurse;
                room.state.teams.forEach(t => {
                  t.totalPurse = clampedPurse;
                  t.remainingPurse = clampedPurse;
                });
                changes.push(`Starting Purse ${formatLakhsServer(clampedPurse)}`);
              }
            }
          }

          if (changes.length > 0) {
            const settingsMsg = appendChatMessage(room, {
              kind: 'system',
              userId,
              text: `⚙️ Host updated settings: ${changes.join(' · ')}`,
            });
            broadcastRoomMetaDelta(room, 'settings_updated', {
              summary: changes.join(' · '),
              newChatMessages: [settingsMsg],
            });
          }
          break;
        }

        case 'skip_player': {
          if (room.state.activePlayer) {
            const poolP = room.state.players.find(p => p.id === room.state.activePlayer?.id);
            if (poolP) poolP.status = 'unsold';
            room.state.recentSales.unshift({
              id: `skip_${Date.now()}`,
              playerName: room.state.activePlayer.name,
              role: room.state.activePlayer.role,
              outcome: 'unsold',
              timestamp: Date.now(),
            });
            room.state.recentSales = room.state.recentSales.slice(0, 12);
          }
          advanceToNextPlayer(room);
          break;
        }

        case 'vote_pass_player': {
          const voterTeamId = teamId || room.state.connectedUsers.find(u => u.userId === userId)?.teamId;
          if (!voterTeamId || room.state.status !== 'bidding') return;
          if (!room.state.passPlayerVotes.includes(voterTeamId)) {
            room.state.passPlayerVotes.push(voterTeamId);
          }
          const activeHumanTeams = Array.from(
            new Set(room.state.connectedUsers.map(u => u.teamId).filter(Boolean) as string[])
          );
          const allHumansPassed =
            activeHumanTeams.length > 0 &&
            activeHumanTeams.every(tid => room.state.passPlayerVotes.includes(tid));

          if (allHumansPassed && !room.state.currentBidderTeamId && !room.state.autoBotEnabled) {
            finalizePlayerAuction(room);
          } else {
            broadcastRoomState(room, 'pass_player_voted', { teamId: voterTeamId });
          }
          break;
        }

        case 'skip_current_set': {
          skipCurrentSet(room, 'Host skipped the current set');
          break;
        }

        case 'vote_skip_set': {
          const voterTeamId = teamId || room.state.connectedUsers.find(u => u.userId === userId)?.teamId;
          if (!voterTeamId || !room.state.activePlayer) return;

          if (!room.state.skipSetVotes.includes(voterTeamId)) {
            room.state.skipSetVotes.push(voterTeamId);
          }

          const activeHumanTeams = Array.from(
            new Set(room.state.connectedUsers.map(u => u.teamId).filter(Boolean) as string[])
          );
          const allHumansWantSkip =
            activeHumanTeams.length > 0 &&
            activeHumanTeams.every(tid => room.state.skipSetVotes.includes(tid));

          if (allHumansWantSkip) {
            skipCurrentSet(room, 'All managers voted to skip this set');
          } else {
            broadcastRoomState(room, 'skip_set_voted', {
              votes: room.state.skipSetVotes.length,
              needed: activeHumanTeams.length,
            });
          }
          break;
        }

        case 'toggle_skip_queue_set': {
          const setName: string = data.setName;
          if (!setName) return;

          // If it's the currently active set, skip it immediately
          if (room.state.activePlayer?.auctionSet === setName && room.state.status === 'bidding') {
            skipCurrentSet(room, `Skipped ${setName} in queue`);
            return;
          }

          const isAlreadySkipped = room.state.skippedSets.includes(setName);
          if (isAlreadySkipped) {
            room.state.skippedSets = room.state.skippedSets.filter(s => s !== setName);
            room.state.players.forEach(p => {
              if (p.auctionSet === setName && p.status === 'skipped') {
                p.status = 'upcoming';
              }
            });
          } else {
            room.state.skippedSets.push(setName);
            room.state.players.forEach(p => {
              if (p.auctionSet === setName && p.status === 'upcoming') {
                p.status = 'skipped';
              }
            });
          }
          broadcastRoomState(room, 'queue_set_updated', { setName, skipped: !isAlreadySkipped });
          break;
        }

        case 'select_next_player': {
          if (data.playerId) {
            advanceToNextPlayer(room, data.playerId);
          }
          break;
        }

        case 'toggle_bot': {
          // AI bots are disabled — human multiplayer only
          room.state.autoBotEnabled = false;
          broadcastRoomState(room, 'bot_toggled', { enabled: false });
          break;
        }

        case 'propose_trade': {
          const { fromTeamId, toTeamId, offeredPlayerId, requestedPlayerId, cashAdjustment = 0, note = '' } = data;
          const fromTeam = room.state.teams.find(t => t.id === fromTeamId);
          const toTeam = room.state.teams.find(t => t.id === toTeamId);

          if (!fromTeam || !toTeam || fromTeam.id === toTeam.id) return;
          if (fromTeam.tradeUsed) {
            ws.send(JSON.stringify({ type: 'error_toast', message: `${fromTeam.shortName} already used its 1-time trade.` }));
            return;
          }
          if (toTeam.tradeUsed) {
            ws.send(JSON.stringify({ type: 'error_toast', message: `${toTeam.shortName} already used its 1-time trade.` }));
            return;
          }

          const offeredPlayer = fromTeam.playersBought.find(p => p.id === offeredPlayerId);
          const requestedPlayer = toTeam.playersBought.find(p => p.id === requestedPlayerId);
          if (!offeredPlayer || !requestedPlayer) {
            ws.send(JSON.stringify({ type: 'error_toast', message: 'Selected players must belong to the respective squads.' }));
            return;
          }

          const cashNum = Number(cashAdjustment) || 0;
          if (fromTeam.remainingPurse - cashNum < 0 || toTeam.remainingPurse + cashNum < 0) {
            ws.send(JSON.stringify({ type: 'error_toast', message: 'Cash adjustment exceeds remaining team purse.' }));
            return;
          }

          const proposal: TradeProposal = {
            id: `trade_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
            fromTeamId: fromTeam.id,
            fromTeamName: fromTeam.name,
            fromTeamShortName: fromTeam.shortName,
            toTeamId: toTeam.id,
            toTeamName: toTeam.name,
            toTeamShortName: toTeam.shortName,
            offeredPlayerId: offeredPlayer.id,
            offeredPlayerName: offeredPlayer.name,
            requestedPlayerId: requestedPlayer.id,
            requestedPlayerName: requestedPlayer.name,
            cashAdjustment: cashNum,
            status: 'pending',
            note,
            createdAt: Date.now(),
          };

          room.state.pendingTrades.push(proposal);
          broadcastRoomState(room, 'trade_proposed', { trade: proposal });
          break;
        }

        case 'respond_trade': {
          const { tradeId, accept } = data;
          const trade = room.state.pendingTrades.find(t => t.id === tradeId);
          if (!trade) return;

          if (accept) {
            const res = executeTrade(room, trade);
            if (!res.ok) {
              ws.send(JSON.stringify({ type: 'error_toast', message: res.error || 'Trade could not be executed.' }));
            }
          } else {
            trade.status = 'rejected';
            trade.resolvedAt = Date.now();
            room.state.pendingTrades = room.state.pendingTrades.filter(t => t.id !== tradeId);
            broadcastRoomState(room, 'trade_rejected', {
              trade,
              reason: `${trade.toTeamShortName} declined the trade offer.`,
            });
          }
          break;
        }

        case 'cancel_trade': {
          const { tradeId } = data;
          room.state.pendingTrades = room.state.pendingTrades.filter(t => t.id !== tradeId);
          broadcastRoomState(room, 'trade_cancelled', { tradeId });
          break;
        }

        case 'finish_auction': {
          completeAuctionAndEvaluate(room);
          break;
        }

        case 'quick_sim_and_finish': {
          quickSimRemainingAuction(room);
          break;
        }

        case 'retry_final_evaluation': {
          runAutomaticAISquadEvaluation(room);
          break;
        }

        case 'reset_auction': {
          stopRoomTimer(room);
          if (room.advanceTimeoutId) clearTimeout(room.advanceTimeoutId);
          const preservedUsers = room.state.connectedUsers;
          const preservedHost = room.state.hostUserId;
          const preservedTimer = room.state.bidTimerSeconds;
          const preservedPurse = room.state.startingPurse;
          room.state = createNewRoomState(room.state.roomId, preservedHost, {
            bidTimerSeconds: preservedTimer,
            startingPurse: preservedPurse,
          });
          room.state.connectedUsers = preservedUsers;
          // Re-attach claimed teams for currently connected users
          preservedUsers.forEach(u => {
            if (u.teamId) {
              const t = room.state.teams.find(team => team.id === u.teamId);
              if (t) {
                t.claimedByUserId = u.userId;
                t.claimedByUserName = u.userName;
                t.isBot = false;
              }
            }
          });
          broadcastRoomState(room, 'auction_reset');
          break;
        }

        case 'chat_message': {
          if (data.text && String(data.text).trim()) {
            const sender = room.state.connectedUsers.find(u => u.userId === userId);
            const senderTeamId = sender?.teamId || teamId || null;
            const senderTeam = senderTeamId ? room.state.teams.find(t => t.id === senderTeamId) : null;
            const chatPayload = appendChatMessage(room, {
              kind: 'user',
              userId,
              userName: sender?.userName || userName || 'Manager',
              teamId: senderTeam?.id || null,
              teamName: senderTeam?.name,
              teamShortName: senderTeam?.shortName,
              teamColor: senderTeam?.primaryColor,
              text: String(data.text).trim().slice(0, 300),
            });
            // Send lightweight delta broadcast for user chat messages (avoids re-sending 600 players)
            broadcastDelta(room, { type: 'chat_broadcast', message: chatPayload });
          }
          break;
        }
      }
    } catch (e) {
      console.error('Error handling WebSocket message:', e);
    }
  });

  ws.on('close', () => {
    if (userSession) {
      const room = rooms.get(userSession.roomId);
      if (room) {
        const departingUser = room.state.connectedUsers.find(u => u.userId === userSession?.userId);
        const departingTeam = departingUser?.teamId
          ? room.state.teams.find(t => t.id === departingUser.teamId)
          : null;

        room.clients.delete(userSession.userId);
        room.state.connectedUsers = room.state.connectedUsers.filter(
          u => u.userId !== userSession?.userId
        );
        // Transfer host if host disconnected
        if (room.state.hostUserId === userSession.userId && room.state.connectedUsers.length > 0) {
          room.state.hostUserId = room.state.connectedUsers[0].userId;
          room.state.connectedUsers[0].isHost = true;
        }

        const leaveMessages: ChatMessage[] = [];
        if (departingUser) {
          leaveMessages.push(
            appendChatMessage(room, {
              kind: 'leave',
              userId: departingUser.userId,
              userName: departingUser.userName,
              teamId: departingTeam?.id || null,
              teamName: departingTeam?.name,
              teamShortName: departingTeam?.shortName,
              teamColor: departingTeam?.primaryColor,
              text: `${departingUser.userName} left the auction room`,
            })
          );
        }

        broadcastRoomMetaDelta(room, 'user_left', {
          userId: userSession.userId,
          newChatMessages: leaveMessages,
        });
      }
    }
  });
});

// -------------------------------------------------------------
// REST API Routes
// -------------------------------------------------------------
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', serverTime: new Date().toISOString() });
});

// Ultra-lightweight room preview (~1KB) for WhatsApp invite links before entering dashboard
app.get('/api/rooms/:roomId/preview', (req: Request, res: Response) => {
  const room = getOrCreateRoom(req.params.roomId);
  const { state } = room;
  sendCompressedJson(req, res, {
    roomId: state.roomId,
    roomName: state.roomName,
    hostUserId: state.hostUserId,
    status: state.status,
    startingPurse: state.startingPurse,
    bidTimerSeconds: state.bidTimerSeconds,
    connectedUsers: state.connectedUsers,
    teams: state.teams.map((t) => ({
      ...t,
      playersBought: [],
    })),
  });
});

app.get('/api/rooms/:roomId', (req: Request, res: Response) => {
  const room = getOrCreateRoom(req.params.roomId);
  sendCompressedJson(req, res, room.state);
});

// Individual Team AI Tactical Scout (Gemini 4 Hydrogen)
app.post('/api/analyze-squad', async (req: Request, res: Response) => {
  try {
    const { teamId, roomId, pitch = 'flat' } = req.body;
    const room = getOrCreateRoom(roomId || 'ESZGY5');
    const team = room.state.teams.find(t => t.id === teamId);

    if (!team) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const bestXI = calculateBestXI(team, pitch);
    const algorithmicRecommendations = getSuitabilityRecommendations(team, room.state.players, pitch);
    const ai = getAiClient();

    if (!ai) {
      return res.status(503).json({
        error: 'Gemini API key is not configured. Check Settings > Secrets.',
        teamId: team.id,
        teamName: team.name,
        bestXI,
        recommendations: algorithmicRecommendations,
      });
    }

    const squadNames = team.playersBought
      .map(p => `${p.name} (${p.role}, ₹${((p.soldPrice || p.basePrice) / 100).toFixed(2)}Cr)`)
      .join(', ');

    const prompt = `You are a sharp IPL Auction Strategist analyzing ${team.name} (${team.shortName}).
Purse left: ₹${(team.remainingPurse / 100).toFixed(2)} Cr / ₹${(team.totalPurse / 100).toFixed(2)} Cr.
Squad (${team.playersBought.length} players, ${team.overseasCount} overseas): ${squadNames || 'None drafted yet'}.
Pitch: ${pitch.toUpperCase()}.
Best XI Rating: ${bestXI.ratings.overall}/100 (Powerplay: ${bestXI.ratings.powerplay}, Death: ${bestXI.ratings.deathOvers}, Batting Depth: ${bestXI.ratings.battingDepth}).
Gaps: ${bestXI.gaps.join('; ') || 'None'}.

Give two short, easy-to-read paragraphs:
1) Plain-English assessment of the current squad's balance and strengths.
2) Clear next auction target advice (which player types to bid for next and purse discipline).`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
    });

    const text = (response.text || '').trim();
    const paragraphs = text.split(/\n\n+/).filter(Boolean);

    res.json({
      teamId: team.id,
      teamName: team.name,
      bestXI,
      aiEvaluation: paragraphs[0] || text,
      tacticalAdvice: paragraphs[1] || 'Stay disciplined on budget and prioritize core gaps.',
      recommendations: algorithmicRecommendations,
    });
  } catch (error) {
    console.error('Error analyzing squad:', error);
    const message = error instanceof Error ? error.message : 'Failed to analyze squad';
    res.status(500).json({ error: message });
  }
});

// -------------------------------------------------------------
// Dev vs Production Setup with Vite
// -------------------------------------------------------------
async function bootstrapServer() {
  const isDev = process.env.NODE_ENV !== 'production';

  if (isDev) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  getOrCreateRoom('ESZGY5');

  server.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`IPL Auction Arena server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrapServer().catch(err => {
  console.error('Failed to start server:', err);
});
