import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import {
  Play,
  Pause,
  SkipForward,
  FastForward,
  Globe,
  Flag,
  Copy,
  Check,
  Share2,
  Users,
  List,
  ArrowLeftRight,
  RotateCcw,
  MessageSquare,
  Layers,
  Shield,
  User,
  Settings,
  Crown,
  Clock,
  Timer,
} from 'lucide-react';
import { ChatMessage, RoomState, Team } from '../types/auction';
import { AUCTION_SETS } from '../data/players';
import { PlayersListModal, getRoleBadgeClasses } from './PlayersListModal';
import { DiscordChatPanel } from './DiscordChatPanel';
import { TeamSquadModal } from './TeamSquadModal';
import { TeamAccordionList } from './TeamAccordionList';
import { RoomSettingsPanel } from './RoomSettingsPanel';

interface AuctionStageProps {
  roomState: RoomState;
  myTeam: Team | null;
  userId: string;
  userName: string;
  isHost: boolean;
  onUpdateUserName: (name: string) => void;
  onPlaceBid: () => void;
  onStartAuction: () => void;
  onPauseAuction: () => void;
  onSkipPlayer: () => void;
  onVotePassPlayer: () => void;
  onSkipCurrentSet: () => void;
  onVoteSkipSet: () => void;
  onToggleSkipQueueSet: (setName: string) => void;
  onSelectNextPlayer: (playerId: string) => void;
  onToggleBot: (enabled: boolean) => void;
  onUpdateRoomSettings: (settings: { bidTimerSeconds?: number; startingPurse?: number }) => void;
  onOpenSettingsModal: () => void;
  onFinishAuction: () => void;
  onQuickSimAndFinish: () => void;
  onClaimTeam: (teamId: string) => void;
  onInspectTeam: (teamId: string) => void;
  onOpenTradeDesk: () => void;
  chatMessages: ChatMessage[];
  onSendMessage: (text: string) => void;
}

export function formatMoney(lakhs: number): string {
  if (lakhs >= 100) {
    return `₹${(lakhs / 100).toFixed(2)} Cr`;
  }
  return `₹${lakhs} L`;
}

function formatDisplayPrice(lakhs: number): string {
  if (lakhs >= 100) {
    return `${(lakhs / 100).toFixed(2)} Cr`;
  }
  return `${lakhs} L`;
}

function getNextBidIncrement(currentAmount: number): number {
  if (currentAmount < 100) return 5;
  if (currentAmount < 200) return 10;
  if (currentAmount < 500) return 20;
  return 25;
}

export const AuctionStage: React.FC<AuctionStageProps> = ({
  roomState,
  myTeam,
  userId,
  userName,
  isHost,
  onUpdateUserName,
  onPlaceBid,
  onStartAuction,
  onPauseAuction,
  onSkipPlayer,
  onVotePassPlayer,
  onSkipCurrentSet,
  onVoteSkipSet,
  onToggleSkipQueueSet,
  onSelectNextPlayer,
  onToggleBot,
  onUpdateRoomSettings,
  onFinishAuction,
  onClaimTeam,
  onInspectTeam,
  onOpenTradeDesk,
  chatMessages,
  onSendMessage,
}) => {
  const [rightTab, setRightTab] = useState<'chat' | 'teams' | 'sets' | 'settings'>('chat');
  const [lobbyTab, setLobbyTab] = useState<'users' | 'chat' | 'settings' | 'sets'>('chat');
  const [lobbySearch, setLobbySearch] = useState('');
  const [lobbyVisibleSets, setLobbyVisibleSets] = useState(10);
  const [expandedLiveSet, setExpandedLiveSet] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState(userName);
  const [nameSaved, setNameSaved] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isPlayersModalOpen, setIsPlayersModalOpen] = useState(false);
  const [squadModalTeamId, setSquadModalTeamId] = useState<string | null>(null);

  useEffect(() => {
    setNameDraft(userName);
  }, [userName]);

  const {
    activePlayer,
    currentBid,
    currentBidderTeamId,
    countdown,
    bidTimerSeconds = 10,
    startingPurse = 12000,
    status,
    teams,
    players,
    skippedSets,
    skipSetVotes,
    passPlayerVotes,
    connectedUsers,
    hostUserId,
  } = roomState;

  const leadingTeam = teams.find((t) => t.id === currentBidderTeamId);
  const soldCount = players.filter((p) => p.status === 'sold').length;
  const unsoldCount = players.filter((p) => p.status === 'unsold').length;
  const remainingCount = players.filter((p) => p.status === 'upcoming' || p.status === 'bidding').length;

  const increment = currentBidderTeamId ? getNextBidIncrement(currentBid) : 0;
  const nextBidAmount = currentBidderTeamId
    ? currentBid + increment
    : activePlayer?.basePrice || 0;

  const MAX_SQUAD_SIZE = 25;
  const MAX_OVERSEAS = 8;

  const mySquadFull = myTeam ? myTeam.playersBought.length >= MAX_SQUAD_SIZE : false;
  const myOverseasCount = myTeam ? myTeam.overseasCount : 0;
  const myOverseasFull = myTeam && activePlayer?.isOverseas ? myOverseasCount >= MAX_OVERSEAS : false;
  const hasEnoughPurse = myTeam ? myTeam.remainingPurse >= nextBidAmount : false;
  const isLeading = Boolean(myTeam && currentBidderTeamId === myTeam.id);

  const canBid = Boolean(
    status === 'bidding' &&
      myTeam &&
      activePlayer &&
      !isLeading &&
      !mySquadFull &&
      !myOverseasFull &&
      hasEnoughPurse
  );

  const myPassVoted = myTeam ? passPlayerVotes.includes(myTeam.id) : false;
  const mySkipSetVoted = myTeam ? skipSetVotes.includes(myTeam.id) : false;

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/room/${roomState.roomId}`
      : `/room/${roomState.roomId}`;

  const handleCopyInvite = () => {
    navigator.clipboard.writeText(inviteUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    });
  };

  const handleShareInvite = () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      navigator
        .share({
          title: `Join IPL Auction Room ${roomState.roomId}`,
          text: `Join my live IPL Auction room (${roomState.roomId}) and bid for players!`,
          url: inviteUrl,
        })
        .catch(() => {
          handleCopyInvite();
        });
    } else {
      handleCopyInvite();
    }
  };

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameDraft.trim()) return;
    onUpdateUserName(nameDraft.trim());
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 1800);
  };

  // ============================================================================
  // 1. EXACT PLAYAUCTIONGAME LOBBY VIEW (Invite + 5-Col Circles + 4-Tab Card)
  // ============================================================================
  if (status === 'lobby') {
    const claimedTeamsCount = teams.filter(
      (t) => t.claimedByUserId && connectedUsers.some((u) => u.userId === t.claimedByUserId)
    ).length;
    const freeTeamsCount = Math.max(0, teams.length - claimedTeamsCount);
    const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
      `Join my live IPL Auction room (${roomState.roomId})! Pick your team & bid: ${inviteUrl}`
    )}`;

    return (
      <div className="flex-1 lg:min-h-0 max-w-5xl w-full mx-auto flex flex-col lg:flex-row gap-3 p-3 lg:overflow-hidden">
        {/* LEFT COLUMN: Invite Friends + Select Your Team (5-col single-letter circles) + Start CTA */}
        <div className="w-full lg:w-[430px] flex flex-col gap-3 shrink-0">
          {/* 1. EXACT PLAYAUCTIONGAME "Invite Friends" CARD */}
          <div className="bg-[#141417] border border-neutral-800/90 rounded-xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-amber-400" />
                Invite Friends
              </h2>
              <span className="text-[11px] font-mono text-neutral-400">
                Purse <span className="text-green-400 font-bold">₹{Math.round(startingPurse / 100)}Cr</span> ·{' '}
                <span className="text-purple-400 font-bold">{bidTimerSeconds}s</span>
              </span>
            </div>

            <p className="text-xs text-neutral-400">
              <span className="text-amber-400 font-bold">
                {freeTeamsCount} {freeTeamsCount === 1 ? 'team' : 'teams'} free.
              </span>{' '}
              Share the link to start sooner.
            </p>

            <div className="flex items-center gap-1.5">
              <div className="flex-1 bg-[#0b0b0d] border border-neutral-800 rounded-lg px-2.5 py-2 text-xs font-mono text-neutral-400 truncate">
                {inviteUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyInvite}
                className="p-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 rounded-lg transition-colors shrink-0"
                title="Copy Invite Link"
              >
                {copiedLink ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
              </button>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2 bg-[#22c55e] hover:bg-[#16a34a] text-white rounded-lg transition-colors shrink-0 flex items-center justify-center"
                title="Share on WhatsApp"
                aria-label="Share on WhatsApp"
              >
                <MessageSquare className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={handleShareInvite}
                className="px-3 py-2 bg-[#F59E0B] hover:bg-amber-400 text-black rounded-lg transition-colors font-bold text-xs flex items-center gap-1.5 shrink-0"
              >
                <Share2 className="w-3.5 h-3.5" />
                {copiedLink ? 'Copied' : 'Share'}
              </button>
            </div>
          </div>

          {/* 2. EXACT PLAYAUCTIONGAME "Select Your Team" 5-COLUMN SINGLE-LETTER CIRCLE GRID */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#141417] border border-neutral-800/90 rounded-xl p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-2 text-white">
                <Users className="w-4 h-4 text-amber-400" />
                Select Your Team
              </h2>
              {myTeam && (
                <span className="text-xs font-bold text-amber-300 bg-amber-500/10 border border-amber-500/25 px-2 py-0.5 rounded-full flex items-center gap-1.5">
                  <span
                    className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-black"
                    style={{
                      backgroundColor: myTeam.primaryColor,
                      color: myTeam.id === 'csk' ? '#09090b' : '#ffffff',
                    }}
                  >
                    {myTeam.logoInitial}
                  </span>
                  <span>{myTeam.city}</span>
                </span>
              )}
            </div>

            {/* Inline Manager Name Input */}
            <form onSubmit={handleSaveName} className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <User className="w-3.5 h-3.5 text-amber-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onBlur={() => {
                    if (nameDraft.trim() && nameDraft.trim() !== userName) {
                      onUpdateUserName(nameDraft.trim());
                    }
                  }}
                  placeholder="Your display name..."
                  maxLength={28}
                  className="w-full bg-[#0b0b0d] border border-neutral-800 rounded-lg pl-8 pr-2.5 py-1.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FACC15]"
                />
              </div>
              <button
                type="submit"
                className="px-2.5 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-amber-400 text-[11px] font-bold rounded-lg transition-colors shrink-0"
              >
                {nameSaved ? 'Saved ✓' : 'Set Name'}
              </button>
            </form>

            {/* 5-Column Exact Circle Grid (M, C, B, K, D / P, R, H, G, L) */}
            <div className="grid grid-cols-5 gap-1.5">
              {teams.map((team) => {
                const isTakenByOther = Boolean(
                  team.claimedByUserId &&
                    team.claimedByUserId !== userId &&
                    connectedUsers.some((u) => u.userId === team.claimedByUserId)
                );
                const isSelected = myTeam?.id === team.id;
                const canSelect = !isTakenByOther || isSelected;
                const ownerLabel = isSelected
                  ? userName
                  : isTakenByOther
                  ? team.claimedByUserName
                  : null;

                return (
                  <button
                    key={team.id}
                    type="button"
                    onClick={() => canSelect && onClaimTeam(team.id)}
                    disabled={!canSelect}
                    title={
                      ownerLabel
                        ? `${team.name} — ${ownerLabel}`
                        : `Select ${team.name}`
                    }
                    className={`relative p-1.5 rounded-xl transition-all flex flex-col items-center text-center ${
                      isSelected
                        ? 'ring-2 ring-[#FACC15] bg-[#FACC15]/15'
                        : isTakenByOther
                        ? 'opacity-45 cursor-not-allowed bg-neutral-900/50'
                        : 'hover:bg-neutral-800/80 bg-[#1a1a1d]/70'
                    }`}
                  >
                    <div
                      className="w-10 h-10 rounded-full flex items-center justify-center font-black text-sm mb-1 shadow-sm"
                      style={{
                        backgroundColor: team.primaryColor,
                        color: team.id === 'csk' ? '#09090b' : '#ffffff',
                      }}
                    >
                      {team.logoInitial}
                    </div>
                    <p className="text-[10px] font-bold text-white truncate w-full leading-tight">
                      {team.city}
                    </p>
                    <p
                      className={`text-[9px] truncate w-full leading-tight mt-0.5 min-h-[12px] ${
                        isSelected
                          ? 'text-amber-300 font-semibold'
                          : ownerLabel
                          ? 'text-neutral-300'
                          : 'text-neutral-600'
                      }`}
                    >
                      {ownerLabel || ''}
                    </p>
                  </button>
                );
              })}
            </div>
          </motion.div>

          {/* 3. HOST START BUTTON OR GUEST WAITING PILL (Exact Reference Video 1) */}
          <div className="bg-[#141417] border border-neutral-800/90 rounded-xl p-3">
            {isHost ? (
              <button
                type="button"
                onClick={onStartAuction}
                className="w-full py-2.5 px-4 bg-[#FACC15] hover:bg-yellow-300 text-black rounded-xl font-extrabold text-sm shadow-lg shadow-yellow-500/15 flex items-center justify-center gap-1.5 transition-all"
              >
                <Play className="w-4 h-4 fill-current" /> Start Auction
              </button>
            ) : (
              <div className="w-full py-2.5 px-4 bg-[#1c1c1f] border border-neutral-800 rounded-xl text-neutral-400 text-xs font-semibold flex items-center justify-center gap-2">
                <Clock className="w-4 h-4 text-neutral-500" />
                Waiting for host to start...
              </div>
            )}
          </div>
        </div>

        {/* RIGHT / BOTTOM PANEL: Exact PlayAuctionGame Tabs (👥 X/10 | 💬 Chat | ⚙️ Settings | 📚 Sets) */}
        <div className="w-full lg:flex-1 h-[430px] lg:h-auto lg:min-h-0 flex flex-col bg-[#141417] border border-neutral-800/90 rounded-xl overflow-hidden">
          <div className="grid grid-cols-4 gap-1 p-1.5 border-b border-neutral-800 bg-[#101013] shrink-0">
            <button
              type="button"
              onClick={() => setLobbyTab('users')}
              className={`py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                lobbyTab === 'users'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono tabular-nums">{connectedUsers.length}/10</span>
            </button>

            <button
              type="button"
              onClick={() => setLobbyTab('chat')}
              className={`py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                lobbyTab === 'chat'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>Chat</span>
            </button>

            <button
              type="button"
              onClick={() => setLobbyTab('settings')}
              className={`py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                lobbyTab === 'settings'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/35'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={() => setLobbyTab('sets')}
              className={`py-2 px-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                lobbyTab === 'sets'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Sets</span>
            </button>
          </div>

          {/* TAB 1: CONNECTED MANAGERS LIST */}
          {lobbyTab === 'users' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-2">
              {connectedUsers.length === 0 ? (
                <div className="py-10 text-center text-xs text-neutral-500">
                  No managers connected yet...
                </div>
              ) : (
                connectedUsers.map((u) => {
                  const uTeam = u.teamId ? teams.find((t) => t.id === u.teamId) : null;
                  const userIsHost = u.isHost || u.userId === hostUserId;
                  const isMe = u.userId === userId;

                  return (
                    <button
                      key={u.userId}
                      type="button"
                      onClick={() => uTeam && setSquadModalTeamId(uTeam.id)}
                      className="w-full text-left flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#18181b] hover:bg-neutral-800/80 border border-neutral-800/90 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-9 h-9 rounded-full flex items-center justify-center font-black text-sm shrink-0 shadow-sm"
                          style={{
                            backgroundColor: uTeam?.primaryColor || '#3f3f46',
                            color: uTeam?.id === 'csk' ? '#09090b' : '#ffffff',
                          }}
                        >
                          {uTeam?.logoInitial || u.userName.slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-sm font-bold text-white truncate">
                              {u.userName}
                            </span>
                            {isMe && (
                              <span className="text-[10px] font-bold text-amber-400">(You)</span>
                            )}
                            {userIsHost && (
                              <Crown
                                className="w-3.5 h-3.5 text-[#FACC15] shrink-0"
                                aria-label="Host"
                              />
                            )}
                          </div>
                          <div className="text-xs text-neutral-400 truncate">
                            {uTeam ? `${uTeam.city} · ${uTeam.shortName}` : 'No team selected'}
                          </div>
                        </div>
                      </div>

                      <span className="w-2.5 h-2.5 rounded-full bg-green-400 shrink-0 shadow-sm shadow-green-400/40" />
                    </button>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 2: CHAT */}
          {lobbyTab === 'chat' && (
            <DiscordChatPanel
              messages={chatMessages}
              teams={teams}
              currentUserId={userId}
              onlineCount={connectedUsers.length}
              onSendMessage={onSendMessage}
              onInspectTeam={(tid) => setSquadModalTeamId(tid)}
            />
          )}

          {/* TAB 3: HOST-ONLY SETTINGS (Purse Budget + Bid Timer) */}
          {lobbyTab === 'settings' && (
            <RoomSettingsPanel
              roomState={roomState}
              isHost={isHost}
              onUpdateSettings={onUpdateRoomSettings}
              onToggleBot={onToggleBot}
              onPauseAuction={onPauseAuction}
            />
          )}

          {/* TAB 4: PLAYERS & SETS QUEUE */}
          {lobbyTab === 'sets' && (
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={lobbySearch}
                  onChange={(e) => setLobbySearch(e.target.value)}
                  placeholder={`Search ${players.length} players or ${AUCTION_SETS.length} sets...`}
                  className="flex-1 bg-[#0b0b0d] border border-neutral-800 rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-400"
                />
                {lobbySearch && (
                  <button
                    type="button"
                    onClick={() => setLobbySearch('')}
                    className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold px-1.5"
                  >
                    Clear
                  </button>
                )}
              </div>
              {(() => {
                const q = lobbySearch.trim().toLowerCase();
                const matchingSets = AUCTION_SETS.map((setName) => ({
                  setName,
                  setPlayers: players.filter(
                    (p) =>
                      p.auctionSet === setName &&
                      (!q ||
                        p.name.toLowerCase().includes(q) ||
                        p.country.toLowerCase().includes(q) ||
                        p.auctionSet.toLowerCase().includes(q))
                  ),
                })).filter((g) => g.setPlayers.length > 0);
                const setsToRender = q ? matchingSets : matchingSets.slice(0, lobbyVisibleSets);

                return (
                  <>
                    {setsToRender.map(({ setName, setPlayers }) => {
                      const isSkipped = skippedSets.includes(setName);
                      return (
                        <div
                          key={setName}
                          className={`rounded-xl border p-2.5 space-y-2 ${
                            isSkipped
                              ? 'bg-neutral-950/60 border-neutral-800/50 opacity-60'
                              : 'bg-[#18181b] border-neutral-800'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-xs font-bold text-white truncate">{setName}</span>
                              <span className="text-[10px] font-mono text-neutral-500">
                                ({setPlayers.length})
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleSkipQueueSet(setName)}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 transition-colors shrink-0 ${
                                isSkipped
                                  ? 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30'
                                  : 'bg-neutral-800 hover:bg-red-500/20 text-neutral-300 hover:text-red-300'
                              }`}
                            >
                              {isSkipped ? (
                                <>
                                  <RotateCcw className="w-2.5 h-2.5" /> Restore
                                </>
                              ) : (
                                <>
                                  <FastForward className="w-2.5 h-2.5" /> Skip Set
                                </>
                              )}
                            </button>
                          </div>
                          <div className="space-y-1">
                            {setPlayers.map((p) => (
                              <div
                                key={p.id}
                                className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-neutral-900/80 border border-neutral-800/70 text-xs"
                              >
                                <div className="flex items-center gap-1.5 min-w-0 truncate">
                                  <span className="text-white font-semibold truncate">{p.name}</span>
                                  <span className="text-neutral-600 shrink-0">·</span>
                                  <span className="text-[11px] text-neutral-400 shrink-0">{p.role}</span>
                                  {p.isOverseas && (
                                    <span className="text-[9px] px-1 rounded bg-purple-500/20 text-purple-400 font-bold shrink-0">
                                      OS
                                    </span>
                                  )}
                                </div>
                                <span className="text-[11px] font-mono text-amber-400 font-bold shrink-0">
                                  {formatMoney(p.basePrice)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}

                    {!q && matchingSets.length > lobbyVisibleSets && (
                      <div className="flex justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setLobbyVisibleSets((c) => c + 15)}
                          className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white transition-colors"
                        >
                          Load More ({setsToRender.length}/{matchingSets.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setLobbyVisibleSets(matchingSets.length)}
                          className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-400 transition-colors"
                        >
                          Show All {matchingSets.length} Sets
                        </button>
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </div>

        <TeamSquadModal
          isOpen={squadModalTeamId !== null}
          onClose={() => setSquadModalTeamId(null)}
          teams={teams}
          selectedTeamId={squadModalTeamId}
          onSelectTeamId={setSquadModalTeamId}
          myTeamId={myTeam?.id || null}
          onOpenBestXI={onInspectTeam}
        />
      </div>
    );
  }

  // ============================================================================
  // 2. EXACT PLAYAUCTIONGAME LIVE AUCTION VIEW (Video 2 Reference Layout)
  // ============================================================================
  return (
    <>
      <div className="flex-1 lg:min-h-0 max-w-7xl w-full mx-auto flex flex-col lg:flex-row gap-2.5 p-2.5 lg:overflow-hidden">
        {/* LEFT COLUMN: Compact Reference Bidding Card + Desktop Expandable Team Accordion */}
        <div className="w-full lg:flex-1 lg:min-w-0 lg:min-h-0 flex flex-col gap-2.5 shrink-0 lg:shrink">
          {/* EXACT REFERENCE PLAYER BIDDING CARD */}
          <motion.div
            key={activePlayer?.id || 'empty'}
            initial={{ opacity: 0.94, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-[#141417] border border-neutral-800 rounded-xl overflow-hidden relative shrink-0"
          >
            {/* Compact Top Status Strip (Set + Timer + Host Pause/End) */}
            <div className="px-3 py-1.5 border-b border-neutral-800/80 bg-[#101013] flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-0">
                {activePlayer && (
                  <span className="px-2 py-0.5 bg-neutral-800/90 text-neutral-200 text-[10px] font-bold rounded truncate max-w-[170px] sm:max-w-none">
                    {activePlayer.auctionSet}
                  </span>
                )}
                <span className="px-1.5 py-0.5 bg-purple-500/15 border border-purple-500/30 text-purple-300 text-[10px] font-mono font-bold rounded flex items-center gap-1 shrink-0">
                  <Timer className="w-2.5 h-2.5" /> {bidTimerSeconds}s
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isHost && (
                  <button
                    type="button"
                    onClick={onPauseAuction}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                      status === 'paused'
                        ? 'bg-green-500 hover:bg-green-400 text-black'
                        : 'bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/40'
                    }`}
                  >
                    {status === 'paused' ? (
                      <>
                        <Play className="w-3 h-3 fill-current" /> Resume
                      </>
                    ) : (
                      <>
                        <Pause className="w-3 h-3" /> Pause
                      </>
                    )}
                  </button>
                )}

                {isHost && (
                  <button
                    type="button"
                    onClick={onFinishAuction}
                    className="px-2 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-amber-400 border border-neutral-700 text-[11px] font-bold flex items-center gap-1 transition-colors"
                    title="End Auction & View Final Standings"
                  >
                    <Flag className="w-3 h-3" />
                    <span className="hidden sm:inline">End Auction</span>
                  </button>
                )}
              </div>
            </div>

            {/* EXACT REFERENCE FULL-CARD SOLD! / UNSOLD CELEBRATION OVERLAY (Video 2 00:02 & 00:20) */}
            {(status === 'sold' || status === 'unsold') && activePlayer && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                className="absolute inset-0 z-20 bg-[#0d0d10]/95 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center"
              >
                {status === 'sold' ? (
                  <div className="space-y-1.5">
                    <div className="text-3xl sm:text-4xl font-black text-[#22c55e] tracking-wide leading-none drop-shadow">
                      SOLD!
                    </div>
                    <div className="text-xl sm:text-2xl font-mono font-extrabold text-white tabular-nums leading-tight">
                      {formatDisplayPrice(currentBid)}
                    </div>
                    {leadingTeam && (
                      <div className="flex items-center justify-center gap-2 pt-0.5">
                        <span
                          className="w-7 h-7 rounded-md flex items-center justify-center text-xs font-black shrink-0 shadow-md"
                          style={{
                            backgroundColor: leadingTeam.primaryColor,
                            color: leadingTeam.id === 'csk' ? '#09090b' : '#ffffff',
                          }}
                        >
                          {leadingTeam.logoInitial}
                        </span>
                        <span className="text-lg font-extrabold text-white">
                          {leadingTeam.city}
                        </span>
                      </div>
                    )}
                    <div className="text-[11px] text-neutral-400 font-semibold">
                      {activePlayer.name}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <span className="inline-block px-3 py-0.5 rounded bg-red-500/20 border border-red-500/40 text-red-400 text-xs font-black tracking-widest uppercase">
                      UNSOLD
                    </span>
                    <h3 className="text-xl font-extrabold text-white">{activePlayer.name}</h3>
                    <p className="text-xs text-neutral-400">Moving to next player...</p>
                  </div>
                )}
              </motion.div>
            )}

            {/* Host-Paused Banner */}
            {status === 'paused' && (
              <div className="px-3 py-2 bg-amber-500/15 border-b border-amber-500/35 flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Pause className="w-3.5 h-3.5 shrink-0" />
                  Auction Paused by Host
                </span>
                {isHost && (
                  <button
                    type="button"
                    onClick={onPauseAuction}
                    className="px-2.5 py-1 rounded-md bg-green-500 hover:bg-green-400 text-black text-[11px] font-extrabold flex items-center gap-1 shrink-0"
                  >
                    <Play className="w-3 h-3 fill-current" /> Resume
                  </button>
                )}
              </div>
            )}

            {activePlayer ? (
              <div className="p-3.5">
                {/* EXACT REFERENCE TOP ROW: Role/OS/Country + Name | BID + Price + Colored City Pill | Countdown Box */}
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-1 flex-wrap">
                      <span
                        className={`px-2 py-0.5 ${getRoleBadgeClasses(
                          activePlayer.role
                        )} text-[10px] font-bold rounded`}
                      >
                        {activePlayer.role}
                      </span>
                      {activePlayer.isOverseas && (
                        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-neutral-300">
                          <Globe className="w-3 h-3 text-purple-400" /> OS ·
                        </span>
                      )}
                      <span className="text-[11px] font-semibold text-neutral-400 uppercase">
                        {activePlayer.country}
                      </span>
                    </div>

                    <h2 className="text-lg sm:text-xl font-extrabold text-white truncate leading-tight">
                      {activePlayer.name}
                    </h2>
                  </div>

                  {/* Price + Exact Colored City Pill */}
                  <div className="text-right shrink-0 flex flex-col items-end">
                    <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider leading-none">
                      {currentBidderTeamId ? 'BID' : 'BASE'}
                    </p>
                    <p className="text-lg sm:text-xl font-black leading-tight font-mono tabular-nums text-white mt-0.5">
                      {formatDisplayPrice(currentBidderTeamId ? currentBid : activePlayer.basePrice)}
                    </p>
                    {leadingTeam && (
                      <span
                        className="mt-0.5 px-2 py-0.5 rounded text-[10px] font-extrabold leading-tight shadow-sm"
                        style={{
                          backgroundColor: leadingTeam.primaryColor,
                          color: leadingTeam.id === 'csk' ? '#09090b' : '#ffffff',
                        }}
                      >
                        {leadingTeam.city}
                      </span>
                    )}
                  </div>

                  {/* Exact Reference Square Countdown Box (zero remount jitter) */}
                  <div
                    className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl flex flex-col items-center justify-center font-mono shrink-0 transition-colors ${
                      status === 'paused'
                        ? 'bg-amber-500/20 border border-amber-500/50'
                        : countdown <= 3
                        ? 'bg-red-500/20 border border-red-500/60'
                        : countdown <= 5
                        ? 'bg-amber-500/20 border border-amber-500/50'
                        : 'bg-[#1d1c18] border border-amber-500/35'
                    }`}
                  >
                    {status === 'paused' ? (
                      <span className="text-amber-400 text-[9px] font-black">PAUSED</span>
                    ) : (
                      <>
                        <span
                          className={`text-xl sm:text-2xl font-black leading-none tabular-nums ${
                            countdown <= 3
                              ? 'text-red-400'
                              : countdown <= 5
                              ? 'text-amber-400'
                              : 'text-amber-300'
                          }`}
                        >
                          {countdown}
                        </span>
                        <span className="text-[8px] font-bold text-neutral-400 uppercase mt-0.5">
                          SEC
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {/* BOTTOM ACTION ROW: BID CTA + Pass + Skip Set + Players */}
                {myTeam ? (
                  <div className="mt-3 pt-2.5 border-t border-neutral-800/90 space-y-2">
                    {mySquadFull && (
                      <div className="px-2 py-1 bg-red-500/10 border border-red-500/20 rounded text-red-400 text-[10px]">
                        Squad slots full ({myTeam.playersBought.length}/{MAX_SQUAD_SIZE} bought)
                      </div>
                    )}
                    {!mySquadFull && myOverseasFull && (
                      <div className="px-2 py-1 bg-red-500/10 border border-red-500/20 rounded text-red-400 text-[10px]">
                        Overseas slots full ({myOverseasCount}/{MAX_OVERSEAS} bought)
                      </div>
                    )}
                    {!mySquadFull && !myOverseasFull && !hasEnoughPurse && (
                      <div className="px-2 py-1 bg-orange-500/10 border border-orange-500/20 rounded text-orange-400 text-[10px]">
                        Not enough purse (need {formatMoney(nextBidAmount)})
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onPlaceBid()}
                        disabled={!canBid}
                        className={`w-full sm:flex-1 py-2.5 px-4 rounded-xl font-extrabold text-sm transition-transform active:scale-[0.98] whitespace-nowrap touch-manipulation select-none ${
                          isLeading
                            ? 'bg-green-500/15 border border-green-500/35 text-green-400 cursor-default'
                            : !canBid
                            ? 'bg-neutral-800/60 text-neutral-500 cursor-not-allowed'
                            : currentBidderTeamId
                            ? 'bg-gradient-to-br from-amber-400 to-orange-500 hover:from-amber-300 hover:to-orange-400 text-black shadow-lg shadow-amber-500/20'
                            : 'bg-gradient-to-br from-green-500 to-emerald-600 hover:from-green-400 hover:to-emerald-500 text-white shadow-lg shadow-green-500/20'
                        }`}
                      >
                        {status === 'paused' ? (
                          <span>AUCTION PAUSED</span>
                        ) : isLeading ? (
                          <span>LEADING BID ({myTeam.city})</span>
                        ) : currentBidderTeamId ? (
                          <span className="flex items-center justify-center gap-1.5 font-mono tabular-nums">
                            BID <span className="font-black">(+{formatMoney(increment)})</span>
                            <span className="text-xs opacity-90">→ {formatMoney(nextBidAmount)}</span>
                          </span>
                        ) : (
                          <span className="flex items-center justify-center gap-1.5 font-mono tabular-nums">
                            BID <span className="font-black">{formatMoney(activePlayer.basePrice)}</span>
                          </span>
                        )}
                      </button>

                      {/* Action Buttons Row */}
                      <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                        <div className="text-[11px] text-neutral-400 sm:hidden">
                          Purse:{' '}
                          <span className="font-mono font-bold text-green-400 tabular-nums">
                            {formatMoney(myTeam.remainingPurse)}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={isHost ? onSkipPlayer : onVotePassPlayer}
                            className={`px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                              myPassVoted
                                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                                : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-200'
                            }`}
                            title="Pass on this player"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                            <span>{isHost ? 'Pass' : 'Vote Pass'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={isHost ? onSkipCurrentSet : onVoteSkipSet}
                            className={`px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors whitespace-nowrap ${
                              mySkipSetVoted
                                ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                                : 'bg-neutral-800 hover:bg-red-500/20 text-neutral-200 hover:text-red-300'
                            }`}
                            title="Skip entire current set"
                          >
                            <FastForward className="w-3.5 h-3.5" />
                            <span>Skip Set</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setIsPlayersModalOpen(true)}
                            className="px-2.5 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold rounded-lg flex items-center gap-1 transition-colors shrink-0"
                            title="View Players List & Sets"
                          >
                            <List className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Players</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 pt-2.5 border-t border-neutral-800/90 flex items-center justify-between gap-2">
                    <span className="text-xs text-neutral-400">Select a team in the header to bid</span>
                    <button
                      type="button"
                      onClick={() => setIsPlayersModalOpen(true)}
                      className="px-3 py-1.5 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors"
                    >
                      <List className="w-3.5 h-3.5" /> Players
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="p-6 text-center text-sm text-neutral-400">
                Preparing next player in the auction queue...
              </div>
            )}
          </motion.div>

          {/* DESKTOP EXPANDABLE TEAM ACCORDION (Exact Reference Purse / Spent / OS / Role-Grouped Squads) */}
          <div className="hidden lg:flex lg:flex-1 lg:min-h-0 flex-col bg-[#141417] border border-neutral-800 rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 border-b border-neutral-800 flex items-center justify-between gap-2 flex-wrap shrink-0 bg-[#101013]">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-green-400" />
                  Teams &amp; Purses
                </span>
                <span className="text-[11px] font-mono text-neutral-500 tabular-nums">
                  Sold {soldCount} · Unsold {unsoldCount} · Left {remainingCount}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onOpenTradeDesk}
                  className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-amber-400 text-[11px] font-bold flex items-center gap-1 transition-colors"
                >
                  <ArrowLeftRight className="w-3 h-3" />
                  1-Time Trade {myTeam ? (myTeam.tradeUsed ? '(Used)' : '(1 Left)') : ''}
                </button>
              </div>
            </div>

            <TeamAccordionList
              teams={teams}
              connectedUsers={connectedUsers}
              hostUserId={hostUserId}
              myTeamId={myTeam?.id || null}
              currentBidderTeamId={currentBidderTeamId}
              onInspectBestXI={onInspectTeam}
            />
          </div>
        </div>

        {/* RIGHT COLUMN (Desktop) / EXACT REFERENCE 4-ICON TAB PANEL (Mobile: Chat | Teams | Sets | Settings) */}
        <div className="w-full lg:w-[390px] xl:w-[420px] h-[480px] lg:h-auto lg:min-h-0 flex flex-col bg-[#141417] border border-neutral-800 rounded-xl overflow-hidden shrink-0">
          <div className="flex gap-1 p-1.5 border-b border-neutral-800 bg-[#101013] shrink-0">
            {/* Tab 1: Chat with count badge */}
            <button
              type="button"
              onClick={() => setRightTab('chat')}
              className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                rightTab === 'chat'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/35'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
              title="Live Chat & Bid Feed"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="font-mono text-[11px] tabular-nums">{chatMessages.length}</span>
            </button>

            {/* Tab 2: Expandable Teams & Purses (Mobile — Green Active Highlight matching Video 2!) */}
            <button
              type="button"
              onClick={() => setRightTab('teams')}
              className={`lg:hidden flex-1 py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                rightTab === 'teams'
                  ? 'bg-green-500/20 text-green-400 border border-green-500/35'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
              title="Teams, Purses & Overseas Players"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xs:inline">Teams</span>
            </button>

            {/* Tab 3: Sets & Queue */}
            <button
              type="button"
              onClick={() => setRightTab('sets')}
              className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                rightTab === 'sets'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/35'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
              title="Sets & Queue"
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Sets</span>
            </button>

            {/* Tab 4: Room Settings (Host-Only Controls — Purple Active Highlight matching Video 2!) */}
            <button
              type="button"
              onClick={() => setRightTab('settings')}
              className={`flex-1 py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                rightTab === 'settings'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/35'
                  : 'text-neutral-400 hover:text-white hover:bg-neutral-800/60'
              }`}
              title="Room Settings (Host Only)"
            >
              <Settings className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Settings</span>
            </button>
          </div>

          {/* Mobile Teams Accordion Tab */}
          {rightTab === 'teams' && (
            <div className="flex-1 min-h-0 flex flex-col lg:hidden">
              <div className="px-3 py-1.5 border-b border-neutral-800/80 flex items-center justify-between gap-2 text-[11px] bg-[#101013] shrink-0">
                <span className="font-mono text-neutral-400">
                  Sold {soldCount} · Unsold {unsoldCount} · Left {remainingCount}
                </span>
                <button
                  type="button"
                  onClick={onOpenTradeDesk}
                  className="px-2 py-0.5 rounded bg-neutral-800 text-amber-400 font-bold flex items-center gap-1"
                >
                  <ArrowLeftRight className="w-3 h-3" /> Trade
                </button>
              </div>
              <TeamAccordionList
                teams={teams}
                connectedUsers={connectedUsers}
                hostUserId={hostUserId}
                myTeamId={myTeam?.id || null}
                currentBidderTeamId={currentBidderTeamId}
                onInspectBestXI={onInspectTeam}
              />
            </div>
          )}

          {/* Sets Tab (Tap any set to see 1-liner shuffled players + Skip Set) */}
          {rightTab === 'sets' && (
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2 text-xs overscroll-contain">
              <div className="flex items-center justify-between px-1">
                <span className="text-[11px] text-neutral-400">
                  Tap a set for 1-line players · Random order
                </span>
                <button
                  type="button"
                  onClick={() => setIsPlayersModalOpen(true)}
                  className="text-[11px] font-semibold text-amber-400 hover:text-amber-300"
                >
                  Full List
                </button>
              </div>
              {AUCTION_SETS.map((setName) => {
                const setPlayers = players.filter((p) => p.auctionSet === setName);
                const rem = setPlayers.filter((p) => p.status === 'upcoming' || p.status === 'bidding').length;
                const isLive = activePlayer?.auctionSet === setName;
                const isSkipped = skippedSets.includes(setName);
                const isExpanded = expandedLiveSet === setName || (expandedLiveSet === null && isLive);

                return (
                  <div
                    key={setName}
                    className={`rounded-xl border overflow-hidden ${
                      isLive
                        ? 'bg-green-500/10 border-green-500/35'
                        : isSkipped
                        ? 'bg-neutral-950/60 border-neutral-800/50 opacity-60'
                        : 'bg-[#18181c] border-neutral-800'
                    }`}
                  >
                    <div
                      onClick={() => setExpandedLiveSet(isExpanded ? '' : setName)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setExpandedLiveSet(isExpanded ? '' : setName);
                      }}
                      className="p-2.5 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{setName}</div>
                        <div className="text-[10px] text-neutral-400 font-mono">
                          {isLive ? 'LIVE NOW' : isSkipped ? 'SKIPPED' : rem === 0 ? 'DONE' : `${rem}/${setPlayers.length} left`}
                        </div>
                      </div>
                      {(rem > 0 || isSkipped) && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleSkipQueueSet(setName);
                          }}
                          className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                            isSkipped
                              ? 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30'
                              : 'bg-neutral-800 hover:bg-red-500/20 text-neutral-300 hover:text-red-300'
                          }`}
                        >
                          {isSkipped ? (
                            <>
                              <RotateCcw className="w-2.5 h-2.5" /> Restore
                            </>
                          ) : (
                            <>
                              <FastForward className="w-2.5 h-2.5" /> Skip Set
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {isExpanded && (
                      <div className="px-2.5 pb-2.5 pt-1 border-t border-neutral-800/70 space-y-1">
                        {setPlayers.map((p) => {
                          const soldTeam = p.soldToTeamId
                            ? teams.find((t) => t.id === p.soldToTeamId)
                            : null;
                          return (
                            <div
                              key={p.id}
                              className={`flex items-center justify-between gap-2 px-2 py-1 rounded-md text-[11px] ${
                                p.status === 'bidding'
                                  ? 'bg-amber-500/15 border border-amber-500/40'
                                  : 'bg-[#101013]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0 truncate">
                                <span
                                  className={`font-semibold truncate ${
                                    p.status === 'sold' || p.status === 'unsold'
                                      ? 'text-neutral-500 line-through'
                                      : 'text-white'
                                  }`}
                                >
                                  {p.name}
                                </span>
                                <span className="text-neutral-600 shrink-0">·</span>
                                <span className="text-[10px] text-neutral-400 shrink-0">{p.role}</span>
                                {p.isOverseas && (
                                  <span className="text-[9px] px-1 rounded bg-purple-500/20 text-purple-400 font-bold shrink-0">
                                    OS
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-[10px] font-bold shrink-0">
                                {p.status === 'sold' && soldTeam ? (
                                  <span className="text-green-400">{soldTeam.shortName}</span>
                                ) : p.status === 'unsold' ? (
                                  <span className="text-red-400">UNSOLD</span>
                                ) : (
                                  <span className="text-amber-400">{formatMoney(p.basePrice)}</span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Settings Tab (Host-Only Controls inline, exact Video 2 00:20) */}
          {rightTab === 'settings' && (
            <RoomSettingsPanel
              roomState={roomState}
              isHost={isHost}
              onUpdateSettings={onUpdateRoomSettings}
              onToggleBot={onToggleBot}
              onPauseAuction={onPauseAuction}
            />
          )}

          {/* Chat & Live SOLD/Bid Feed Tab */}
          {(rightTab === 'chat' || rightTab === 'teams') && (
            <div className={rightTab === 'teams' ? 'hidden lg:flex flex-1 min-h-0 flex-col' : 'flex flex-1 min-h-0 flex-col'}>
              <DiscordChatPanel
                messages={chatMessages}
                teams={teams}
                currentUserId={userId}
                onlineCount={connectedUsers.length}
                onSendMessage={onSendMessage}
                onInspectTeam={(tid) => setSquadModalTeamId(tid)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Players List Modal */}
      <PlayersListModal
        isOpen={isPlayersModalOpen}
        onClose={() => setIsPlayersModalOpen(false)}
        players={players}
        teams={teams}
        activePlayer={activePlayer}
        skippedSets={skippedSets}
        onToggleSkipQueueSet={onToggleSkipQueueSet}
        onSelectNextPlayer={onSelectNextPlayer}
      />

      {/* Team Squad Inspector Modal */}
      <TeamSquadModal
        isOpen={squadModalTeamId !== null}
        onClose={() => setSquadModalTeamId(null)}
        teams={teams}
        selectedTeamId={squadModalTeamId}
        onSelectTeamId={setSquadModalTeamId}
        myTeamId={myTeam?.id || null}
        onOpenBestXI={onInspectTeam}
      />
    </>
  );
};
