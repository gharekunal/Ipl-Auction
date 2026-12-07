import React, { useState, useEffect, useMemo } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Crown,
  Users,
  Sparkles,
  Wallet,
  Clock,
  ArrowRight,
  Share2,
} from 'lucide-react';
import { INITIAL_TEAMS } from '../data/teams';
import { RoomState, Team } from '../types/auction';
import { PWAInstallButton } from './PWAInstallButton';
import { getApiUrl } from '../utils/serverConfig';

interface LandingWizardProps {
  /** Present when the user opened a direct WhatsApp invite link like /room/RL4MUA */
  inviteRoomId: string | null;
  initialName: string;
  initialTeamId: string | null;
  lastPlayedRoom: { roomId: string; teamId: string } | null;
  onEnterRoom: (params: {
    roomId: string;
    userName: string;
    teamId: string;
    initialSettings?: { bidTimerSeconds: number; startingPurse: number };
  }) => void;
  onClearInvite: () => void;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const PURSE_OPTIONS = [
  { label: '₹100 Cr', value: 10000 },
  { label: '₹120 Cr', value: 12000 },
  { label: '₹150 Cr', value: 15000 },
  { label: '₹200 Cr', value: 20000 },
];

const TIMER_OPTIONS = [5, 10, 15, 20];

export const LandingWizard: React.FC<LandingWizardProps> = ({
  inviteRoomId,
  initialName,
  initialTeamId,
  lastPlayedRoom,
  onEnterRoom,
  onClearInvite,
}) => {
  const [name, setName] = useState<string>(() =>
    initialName.startsWith('Manager ') ? '' : initialName
  );
  const [selectedTeamId, setSelectedTeamId] = useState<string>(initialTeamId || 'csk');
  const [homeTab, setHomeTab] = useState<'new' | 'join'>('new');
  const [step, setStep] = useState<1 | 2>(1);
  const [playMode, setPlayMode] = useState<'create' | 'join'>('create');
  const [joinCode, setJoinCode] = useState<string>('');
  const [startingPurse, setStartingPurse] = useState<number>(12000);
  const [bidTimerSeconds, setBidTimerSeconds] = useState<number>(10);
  const [nameError, setNameError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  // Live room preview when a friend opens a direct WhatsApp invite link (/room/CODE)
  const [invitePreview, setInvitePreview] = useState<RoomState | null>(null);
  const [loadingInvite, setLoadingInvite] = useState<boolean>(Boolean(inviteRoomId));

  useEffect(() => {
    if (!inviteRoomId) {
      setInvitePreview(null);
      setLoadingInvite(false);
      return;
    }

    let cancelled = false;
    const fetchRoomSnapshot = async () => {
      try {
        const res = await fetch(getApiUrl(`/api/rooms/${encodeURIComponent(inviteRoomId)}/preview`));
        if (!res.ok) {
          if (!cancelled) setLoadingInvite(false);
          return;
        }
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) {
          if (!cancelled) setLoadingInvite(false);
          return;
        }
        const data: RoomState = await res.json();
        if (!cancelled) {
          setInvitePreview(data);
          setLoadingInvite(false);
        }
      } catch {
        if (!cancelled) setLoadingInvite(false);
      }
    };

    fetchRoomSnapshot();
    const interval = setInterval(fetchRoomSnapshot, 3000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [inviteRoomId]);

  const previewTeams: Team[] = invitePreview?.teams || INITIAL_TEAMS;

  const takenTeamIds = useMemo(() => {
    if (!invitePreview) return new Set<string>();
    const onlineIds = new Set(invitePreview.connectedUsers.map((u) => u.userId));
    const taken = new Set<string>();
    for (const t of invitePreview.teams) {
      if (t.claimedByUserId && onlineIds.has(t.claimedByUserId)) {
        taken.add(t.id);
      }
    }
    return taken;
  }, [invitePreview]);

  // If the pre-selected team is already taken in the invited room, auto-pick the first free team
  useEffect(() => {
    if (!inviteRoomId || takenTeamIds.size === 0) return;
    if (takenTeamIds.has(selectedTeamId)) {
      const firstFree = previewTeams.find((t) => !takenTeamIds.has(t.id));
      if (firstFree) setSelectedTeamId(firstFree.id);
    }
  }, [inviteRoomId, takenTeamIds, selectedTeamId, previewTeams]);

  const selectedTeam =
    previewTeams.find((t) => t.id === selectedTeamId) || INITIAL_TEAMS[0];

  const lastPlayedTeam = lastPlayedRoom
    ? INITIAL_TEAMS.find((t) => t.id === lastPlayedRoom.teamId) || INITIAL_TEAMS[0]
    : null;

  const resolveDisplayName = (): string | null => {
    const clean = name.trim();
    if (!clean) {
      setNameError('Please enter your name first');
      return null;
    }
    setNameError(null);
    return clean;
  };

  // Direct WhatsApp Invite Link Join Submit
  const handleDirectInviteJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteRoomId) return;
    const cleanName = resolveDisplayName();
    if (!cleanName) return;
    if (takenTeamIds.has(selectedTeamId)) return;

    onEnterRoom({
      roomId: inviteRoomId.toUpperCase(),
      userName: cleanName,
      teamId: selectedTeamId,
    });
  };

  // Home Step 1 -> Step 2
  const handleHomeStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = resolveDisplayName();
    if (!cleanName) return;

    if (homeTab === 'join') {
      const cleanCode = joinCode.trim().toUpperCase();
      if (cleanCode.length < 3) {
        setCodeError('Enter a valid room code');
        return;
      }
      setCodeError(null);
      onEnterRoom({
        roomId: cleanCode,
        userName: cleanName,
        teamId: selectedTeamId,
      });
      return;
    }

    setStep(2);
  };

  // Home Step 2 -> Create or Join Room
  const handleHomeStep2Submit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = resolveDisplayName();
    if (!cleanName) {
      setStep(1);
      return;
    }

    if (playMode === 'join') {
      const cleanCode = joinCode.trim().toUpperCase();
      if (cleanCode.length < 3) {
        setCodeError('Enter a valid room code');
        return;
      }
      setCodeError(null);
      onEnterRoom({
        roomId: cleanCode,
        userName: cleanName,
        teamId: selectedTeamId,
      });
      return;
    }

    const freshRoomCode = generateRoomCode();
    onEnterRoom({
      roomId: freshRoomCode,
      userName: cleanName,
      teamId: selectedTeamId,
      initialSettings: {
        startingPurse,
        bidTimerSeconds,
      },
    });
  };

  const renderTeamCircleGrid = (isInviteMode: boolean) => (
    <div className="grid grid-cols-5 gap-2">
      {previewTeams.map((team) => {
        const isTaken = isInviteMode && takenTeamIds.has(team.id);
        const isSelected = selectedTeamId === team.id && !isTaken;
        const claimedByName = isTaken ? team.claimedByUserName : null;

        return (
          <button
            key={team.id}
            type="button"
            disabled={isTaken}
            onClick={() => !isTaken && setSelectedTeamId(team.id)}
            className={`relative p-1.5 rounded-xl flex flex-col items-center text-center transition-all ${
              isSelected
                ? 'bg-[#FACC15]/10 ring-2 ring-[#FACC15]'
                : isTaken
                ? 'opacity-40 cursor-not-allowed bg-neutral-900/50'
                : 'hover:bg-neutral-800/70'
            }`}
            title={
              claimedByName
                ? `${team.name} (Taken by ${claimedByName})`
                : `Pick ${team.name}`
            }
          >
            <div className="relative mb-1">
              <div
                className="w-11 h-11 rounded-full flex items-center justify-center font-black text-sm shadow-md transition-transform"
                style={{
                  backgroundColor: team.primaryColor,
                  color: team.id === 'csk' ? '#09090b' : '#ffffff',
                }}
              >
                {isSelected ? <Check className="w-5 h-5 stroke-[3]" /> : team.logoInitial}
              </div>
            </div>
            <span
              className={`text-[11px] font-bold truncate w-full leading-tight ${
                isSelected ? 'text-[#FACC15]' : 'text-neutral-200'
              }`}
            >
              {team.city}
            </span>
            {isInviteMode && (
              <span className="text-[9px] text-neutral-400 truncate w-full leading-tight mt-0.5 min-h-[12px]">
                {claimedByName || (isSelected ? 'Selected' : '')}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  // ============================================================================
  // MODE A: DIRECT WHATSAPP INVITE LINK SCREEN (/room/CODE)
  // Friend clicks link -> Directly picks team + enters name -> Joins Dashboard!
  // ============================================================================
  if (inviteRoomId) {
    const joinedCount = invitePreview?.connectedUsers.length || 0;
    const freeCount = Math.max(0, 10 - takenTeamIds.size);
    const hostUser = invitePreview?.connectedUsers.find(
      (u) => u.isHost || u.userId === invitePreview.hostUserId
    );
    const roomPurseCr = Math.round((invitePreview?.startingPurse || 12000) / 100);
    const roomTimerSec = invitePreview?.bidTimerSeconds || 10;

    return (
      <div className="min-h-dvh bg-[#0a0a0c] text-white flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md space-y-5">
          {/* Invite Hero */}
          <div className="text-center space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#141417] border border-neutral-800 text-xs font-semibold text-neutral-300">
              <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span>
                Invited to Room{' '}
                <strong className="font-mono text-[#FACC15] tracking-wider">
                  {inviteRoomId}
                </strong>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
              Pick your team &amp; <span className="text-[#FACC15]">join auction</span>
            </h1>

            <p className="text-xs text-neutral-400">
              {loadingInvite ? (
                'Loading room details...'
              ) : (
                <>
                  {hostUser ? (
                    <>
                      Hosted by <strong className="text-neutral-200">{hostUser.userName}</strong> ·{' '}
                    </>
                  ) : null}
                  <strong className="text-green-400">{joinedCount}/10 joined</strong> ·{' '}
                  {freeCount} {freeCount === 1 ? 'team' : 'teams'} free
                </>
              )}
            </p>
          </div>

          {/* Direct Join Card */}
          <form
            onSubmit={handleDirectInviteJoin}
            className="bg-[#131316] border border-neutral-800/90 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            {/* Room Rules Summary Pill */}
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#0d0d10] border border-neutral-800/80 text-xs">
              <div className="flex items-center gap-1.5 text-neutral-300">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                <span className="font-semibold">
                  {invitePreview?.status === 'bidding' ? 'Auction Live' : 'Waiting in Lobby'}
                </span>
              </div>
              <div className="font-mono text-[11px] text-neutral-400">
                Purse <strong className="text-green-400">₹{roomPurseCr}Cr</strong> ·{' '}
                <strong className="text-purple-400">{roomTimerSec}s</strong>
              </div>
            </div>

            {/* Your Name */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-neutral-300 block">Your name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (nameError) setNameError(null);
                }}
                placeholder="Enter your name"
                maxLength={28}
                autoFocus
                className="w-full bg-[#1b1b1f] border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#FACC15] font-medium"
              />
              {nameError && <p className="text-[11px] text-red-400 font-semibold">{nameError}</p>}
            </div>

            {/* Pick Your Team (Live Taken Status) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-neutral-300">Pick your team</label>
                <span className="text-[11px] font-bold text-[#FACC15]">
                  {selectedTeam.city} ({selectedTeam.shortName})
                </span>
              </div>
              {renderTeamCircleGrid(true)}
            </div>

            {/* Big Yellow Join Room Button */}
            <button
              type="submit"
              disabled={freeCount === 0}
              className="w-full py-3 bg-[#FACC15] hover:bg-yellow-300 disabled:bg-neutral-800 disabled:text-neutral-500 text-black font-extrabold text-sm rounded-xl shadow-lg shadow-yellow-500/15 transition-all flex items-center justify-center gap-2"
            >
              <span>
                {freeCount === 0
                  ? 'Room Full (10/10 Teams Taken)'
                  : `Join Room as ${selectedTeam.city}`}
              </span>
              {freeCount > 0 && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="flex items-center justify-center gap-4 text-xs text-neutral-500">
            <button
              type="button"
              onClick={onClearInvite}
              className="hover:text-neutral-300 transition-colors underline underline-offset-4"
            >
              Start my own room instead
            </button>
            <PWAInstallButton />
          </div>
        </div>
      </div>
    );
  }

  // ============================================================================
  // MODE B: EXACT PLAYAUCTIONGAME NEW PLAYER LANDING WIZARD (Video 00:00–00:13)
  // ============================================================================
  return (
    <div className="min-h-dvh bg-[#0a0a0c] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        {/* Top Hero Header (Exact Reference Video) */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-400">
            <span className="w-2 h-2 rounded-full bg-green-400" />
            <span>Ready for the IPL auction</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-[1.1]">
            Play the IPL auction
            <span className="block text-[#FACC15]">with friends</span>
          </h1>

          <p className="text-xs sm:text-sm text-neutral-400 max-w-xs mx-auto leading-relaxed">
            Bid for real players with your friends.
            <br />
            Free to play. No sign-up.
          </p>
        </div>

        {/* Main Dark Wizard Card */}
        <div className="bg-[#131316] border border-neutral-800/90 rounded-2xl overflow-hidden shadow-2xl">
          {step === 1 ? (
            <>
              {/* Top Tabs: New game | Join room */}
              <div className="grid grid-cols-2 border-b border-neutral-800 bg-[#101013]">
                <button
                  type="button"
                  onClick={() => setHomeTab('new')}
                  className={`py-3 text-xs font-bold transition-all relative ${
                    homeTab === 'new' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  New game
                  {homeTab === 'new' && (
                    <span className="absolute bottom-0 left-4 right-4 h-0.5 bg-[#FACC15] rounded-full" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setHomeTab('join')}
                  className={`py-3 text-xs font-bold transition-all relative ${
                    homeTab === 'join' ? 'text-white' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  Join with code
                  {homeTab === 'join' && (
                    <span className="absolute bottom-0 left-4 right-4 h-0.5 bg-[#FACC15] rounded-full" />
                  )}
                </button>
              </div>

              <form onSubmit={handleHomeStep1Next} className="p-5 space-y-4">
                {/* Play Again Strip (Exact Reference Video 00:00) */}
                {lastPlayedRoom && lastPlayedTeam && homeTab === 'new' && (
                  <button
                    type="button"
                    onClick={() => {
                      const cleanName = name.trim() || initialName || 'Manager';
                      onEnterRoom({
                        roomId: lastPlayedRoom.roomId,
                        userName: cleanName,
                        teamId: lastPlayedRoom.teamId,
                      });
                    }}
                    className="w-full p-3 rounded-xl bg-[#1c1a13] hover:bg-[#232016] border border-[#FACC15]/45 flex items-center justify-between gap-3 transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0"
                        style={{
                          backgroundColor: lastPlayedTeam.primaryColor,
                          color: lastPlayedTeam.id === 'csk' ? '#09090b' : '#ffffff',
                        }}
                      >
                        {lastPlayedTeam.logoInitial}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-white">Play again</div>
                        <div className="text-[11px] text-neutral-400 truncate">
                          Room {lastPlayedRoom.roomId} as {lastPlayedTeam.city}
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-[#FACC15] shrink-0" />
                  </button>
                )}

                {/* Room Code Input (only on Join with code tab) */}
                {homeTab === 'join' && (
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold text-neutral-300 block">Room code</label>
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => {
                        setJoinCode(e.target.value.toUpperCase());
                        if (codeError) setCodeError(null);
                      }}
                      placeholder="Enter 6-letter code (e.g. RL4MUA)"
                      maxLength={12}
                      className="w-full bg-[#1b1b1f] border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-[#FACC15] tracking-wider"
                    />
                    {codeError && (
                      <p className="text-[11px] text-red-400 font-semibold">{codeError}</p>
                    )}
                  </div>
                )}

                {/* Your Name */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-neutral-300 block">Your name</label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (nameError) setNameError(null);
                    }}
                    placeholder="Enter your name"
                    maxLength={28}
                    className="w-full bg-[#1b1b1f] border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#FACC15] font-medium"
                  />
                  {nameError && (
                    <p className="text-[11px] text-red-400 font-semibold">{nameError}</p>
                  )}
                </div>

                {/* Pick Your Team — Exact 5-Col Circles */}
                <div className="space-y-2">
                  <label className="text-xs font-bold text-neutral-300 block">Pick your team</label>
                  {renderTeamCircleGrid(false)}
                </div>

                {/* Big Yellow Next / Join Button */}
                <div className="space-y-2 pt-1">
                  <button
                    type="submit"
                    className="w-full py-3 bg-[#FACC15] hover:bg-yellow-300 text-black font-extrabold text-sm rounded-xl shadow-lg shadow-yellow-500/15 transition-all"
                  >
                    {homeTab === 'join' ? 'Join room' : 'Next'}
                  </button>
                  <p className="text-[11px] text-neutral-500 text-center">
                    {homeTab === 'join'
                      ? 'Or ask your friend to send the WhatsApp invite link.'
                      : 'Next: create your room & invite friends.'}
                  </p>
                </div>
              </form>
            </>
          ) : (
            /* STEP 2: EXACT REFERENCE VIDEO 00:08–00:11 (< Back + Team Pill + How do you want to play?) */
            <form onSubmit={handleHomeStep2Submit} className="p-5 space-y-4">
              {/* Top Row: < Back | Selected Team & Name Pill */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-800/80">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="text-xs font-bold text-neutral-400 hover:text-white flex items-center gap-1 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" /> Back
                </button>

                <div className="flex items-center gap-2 text-xs">
                  <span
                    className="w-6 h-6 rounded-full flex items-center justify-center font-black text-[10px]"
                    style={{
                      backgroundColor: selectedTeam.primaryColor,
                      color: selectedTeam.id === 'csk' ? '#09090b' : '#ffffff',
                    }}
                  >
                    {selectedTeam.logoInitial}
                  </span>
                  <span className="font-bold text-white">{name.trim()}</span>
                  <span className="text-neutral-600">·</span>
                  <span className="text-neutral-400">{selectedTeam.city}</span>
                </div>
              </div>

              <div className="text-xs text-neutral-400">
                Auction: <strong className="text-white">IPL Mega Auction (600 Players)</strong>
              </div>

              {/* How do you want to play? */}
              <div className="space-y-2.5">
                <label className="text-xs font-bold text-white block">How do you want to play?</label>

                {/* Option 1: Start my own room */}
                <div
                  onClick={() => setPlayMode('create')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setPlayMode('create');
                  }}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-3 ${
                    playMode === 'create'
                      ? 'border-[#FACC15]/75 bg-[#FACC15]/10'
                      : 'border-neutral-800 bg-[#18181c] hover:border-neutral-700'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0 ${
                        playMode === 'create' ? 'border-[#FACC15]' : 'border-neutral-600'
                      }`}
                    >
                      {playMode === 'create' && (
                        <span className="w-2 h-2 rounded-full bg-[#FACC15]" />
                      )}
                    </span>
                    <div>
                      <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        Start my own room
                        <Crown className="w-3.5 h-3.5 text-[#FACC15]" />
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        You are the host. Share your WhatsApp link so friends pick a team &amp; join.
                      </p>
                    </div>
                  </div>

                  {/* Host Starting Purse & Timer Quick Presets */}
                  {playMode === 'create' && (
                    <div
                      className="pt-2.5 border-t border-neutral-800/80 space-y-2.5 pl-6"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
                          <Wallet className="w-3 h-3 text-green-400" /> Starting Purse (Host)
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {PURSE_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => setStartingPurse(opt.value)}
                              className={`py-1 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                                startingPurse === opt.value
                                  ? 'bg-[#FACC15] text-black'
                                  : 'bg-[#121215] text-neutral-300 border border-neutral-800 hover:border-neutral-700'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-400 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-purple-400" /> Bid Timer (Host)
                        </span>
                        <div className="grid grid-cols-4 gap-1.5">
                          {TIMER_OPTIONS.map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => setBidTimerSeconds(sec)}
                              className={`py-1 rounded-lg text-[11px] font-mono font-bold transition-colors ${
                                bidTimerSeconds === sec
                                  ? 'bg-purple-500 text-white'
                                  : 'bg-[#121215] text-neutral-300 border border-neutral-800 hover:border-neutral-700'
                              }`}
                            >
                              {sec}s
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Option 2: Join a friend's room */}
                <div
                  onClick={() => setPlayMode('join')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setPlayMode('join');
                  }}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2.5 ${
                    playMode === 'join'
                      ? 'border-[#FACC15]/75 bg-[#FACC15]/10'
                      : 'border-neutral-800 bg-[#18181c] hover:border-neutral-700'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`w-4 h-4 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0 ${
                        playMode === 'join' ? 'border-[#FACC15]' : 'border-neutral-600'
                      }`}
                    >
                      {playMode === 'join' && (
                        <span className="w-2 h-2 rounded-full bg-[#FACC15]" />
                      )}
                    </span>
                    <div>
                      <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                        Join a friend&apos;s room
                        <Share2 className="w-3 h-3 text-amber-400" />
                      </div>
                      <p className="text-[11px] text-neutral-400 mt-0.5">
                        Enter a room code, or click your friend&apos;s WhatsApp link directly.
                      </p>
                    </div>
                  </div>

                  {playMode === 'join' && (
                    <div className="pl-6" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        value={joinCode}
                        onChange={(e) => {
                          setJoinCode(e.target.value.toUpperCase());
                          if (codeError) setCodeError(null);
                        }}
                        placeholder="Room code (e.g. RL4MUA)"
                        maxLength={12}
                        className="w-full bg-[#0d0d10] border border-neutral-800 rounded-lg px-3 py-2 text-xs font-mono uppercase text-white placeholder-neutral-500 focus:outline-none focus:border-[#FACC15]"
                      />
                      {codeError && (
                        <p className="text-[11px] text-red-400 font-semibold mt-1">{codeError}</p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Big Yellow Create Room / Join Room CTA */}
              <button
                type="submit"
                className="w-full py-3 bg-[#FACC15] hover:bg-yellow-300 text-black font-extrabold text-sm rounded-xl shadow-lg shadow-yellow-500/15 transition-all flex items-center justify-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{playMode === 'create' ? 'Create room' : 'Join room'}</span>
              </button>
            </form>
          )}
        </div>

        <div className="flex flex-col items-center gap-2 text-center">
          <PWAInstallButton />
          <p className="text-[11px] text-neutral-600">
            Fan-made multiplayer IPL auction game. Play live with 5–10 friends.
          </p>
        </div>
      </div>
    </div>
  );
};
