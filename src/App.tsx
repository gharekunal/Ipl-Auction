/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Header, AppTab } from './components/Header';
import { AuctionStage } from './components/AuctionStage';
import { PlayerPoolView } from './components/PlayerPoolView';
import { TradeDeskView } from './components/TradeDeskView';
import { BestXIView } from './components/BestXIView';
import { FinalAIEvaluationView } from './components/FinalAIEvaluationView';
import { RoomModal } from './components/RoomModal';
import { RoomSettingsPanel } from './components/RoomSettingsPanel';
import { LandingWizard } from './components/LandingWizard';
import { OfflineIndicator } from './components/PWAInstallButton';
import { useAuctionSocket } from './hooks/useAuctionSocket';
import { getCustomServerUrl, setCustomServerUrl } from './utils/serverConfig';
import { Gavel, ArrowLeftRight, Check, X, Settings, WifiOff, RefreshCw } from 'lucide-react';

function getRoomIdFromUrl(): string | null {
  if (typeof window !== 'undefined') {
    const pathMatch = window.location.pathname.match(/^\/room\/([A-Za-z0-9_-]+)/i);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1].toUpperCase();
    }
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    if (urlRoom) return urlRoom.toUpperCase();
  }
  return null;
}

function hasJoinedRoomInSession(code: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return sessionStorage.getItem(`ipl_joined_room_${code.toUpperCase()}`) === '1';
  } catch {
    return false;
  }
}

function markRoomJoinedInSession(code: string) {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(`ipl_joined_room_${code.toUpperCase()}`, '1');
  } catch {
    // Ignore storage errors
  }
}

function getLastPlayedRoom(): { roomId: string; teamId: string } | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('ipl_auction_last_room');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.roomId && parsed?.teamId) return parsed;
  } catch {
    // Ignore parse errors
  }
  return null;
}

export default function App() {
  const initialUrlRoom = useMemo(() => getRoomIdFromUrl(), []);

  // Active room inside the dashboard (null while on LandingWizard or Invite Join screen)
  const [roomId, setRoomId] = useState<string | null>(() => {
    if (initialUrlRoom && hasJoinedRoomInSession(initialUrlRoom)) {
      return initialUrlRoom;
    }
    return null;
  });

  // When a friend opens a WhatsApp invite link (/room/CODE), show the direct team-pick + join screen first
  const [pendingInviteRoomId, setPendingInviteRoomId] = useState<string | null>(() => {
    if (initialUrlRoom && !hasJoinedRoomInSession(initialUrlRoom)) {
      return initialUrlRoom;
    }
    return null;
  });

  const [initialHostSettings, setInitialHostSettings] = useState<{
    bidTimerSeconds: number;
    startingPurse: number;
  } | null>(null);

  const [userId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('ipl_auction_user_id');
      if (stored) return stored;
      const newId = `user_${Math.random().toString(36).substring(2, 9)}`;
      localStorage.setItem('ipl_auction_user_id', newId);
      return newId;
    }
    return 'user_default';
  });

  const [userName, setUserName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('ipl_auction_user_name');
      if (stored) return stored;
    }
    return '';
  });

  const [myTeamId, setMyTeamId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('ipl_auction_my_team') || 'csk';
    }
    return 'csk';
  });

  const [lastPlayedRoom, setLastPlayedRoom] = useState<{ roomId: string; teamId: string } | null>(
    getLastPlayedRoom
  );

  const [activeTab, setActiveTab] = useState<AppTab>('auction');
  const [inspectedTeamId, setInspectedTeamId] = useState<string | null>(null);
  const [isRoomModalOpen, setIsRoomModalOpen] = useState<boolean>(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const [serverUrlInput, setServerUrlInput] = useState<string>(() => getCustomServerUrl());
  const prevStatusRef = useRef<string>('lobby');

  const {
    roomState,
    isConnected,
    connectionError,
    serverUnavailable,
    retryConnection,
    lastNotification,
    chatMessages,
    placeBid,
    claimTeam,
    updateUserName,
    startAuction,
    pauseAuction,
    skipPlayer,
    votePassPlayer,
    skipCurrentSet,
    voteSkipSet,
    toggleSkipQueueSet,
    selectNextPlayer,
    toggleBot,
    updateRoomSettings,
    finishAuction,
    quickSimAndFinish,
    retryFinalEvaluation,
    resetAuction,
    proposeTrade,
    respondTrade,
    cancelTrade,
    sendChatMessage,
  } = useAuctionSocket({
    roomId,
    enabled: Boolean(roomId),
    userId,
    userName: userName || `Manager-${userId.slice(-4)}`,
    teamId: myTeamId,
    initialSettings: initialHostSettings,
  });

  // Handle browser Back/Forward navigation smoothly
  useEffect(() => {
    const onPopState = () => {
      const urlCode = getRoomIdFromUrl();
      if (!urlCode) {
        setRoomId(null);
        setPendingInviteRoomId(null);
      } else if (hasJoinedRoomInSession(urlCode)) {
        setPendingInviteRoomId(null);
        setRoomId(urlCode);
      } else {
        setRoomId(null);
        setPendingInviteRoomId(urlCode);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Automatically switch everyone to Results screen when auction completes
  useEffect(() => {
    if (!roomState) return;
    if (roomState.status === 'completed' && prevStatusRef.current !== 'completed') {
      setActiveTab('results');
    } else if (roomState.status === 'lobby' && prevStatusRef.current === 'completed') {
      setActiveTab('auction');
    }
    prevStatusRef.current = roomState.status;
  }, [roomState]);

  const handleUpdateUserName = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setUserName(clean);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ipl_auction_user_name', clean);
    }
    updateUserName(clean);
  };

  const handleClaimTeam = (teamId: string) => {
    setMyTeamId(teamId);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ipl_auction_my_team', teamId);
      if (roomId) {
        const entry = { roomId, teamId };
        localStorage.setItem('ipl_auction_last_room', JSON.stringify(entry));
        setLastPlayedRoom(entry);
      }
    }
    claimTeam(teamId);
  };

  const handleEnterRoomFromWizard = ({
    roomId: targetRoomId,
    userName: chosenName,
    teamId: chosenTeamId,
    initialSettings,
  }: {
    roomId: string;
    userName: string;
    teamId: string;
    initialSettings?: { bidTimerSeconds: number; startingPurse: number };
  }) => {
    const cleanCode = targetRoomId.toUpperCase();
    const cleanName = chosenName.trim() || `Manager-${userId.slice(-4)}`;

    setUserName(cleanName);
    setMyTeamId(chosenTeamId);
    setInitialHostSettings(initialSettings || null);
    setPendingInviteRoomId(null);
    setRoomId(cleanCode);
    setActiveTab('auction');

    markRoomJoinedInSession(cleanCode);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ipl_auction_user_name', cleanName);
      localStorage.setItem('ipl_auction_my_team', chosenTeamId);
      const entry = { roomId: cleanCode, teamId: chosenTeamId };
      localStorage.setItem('ipl_auction_last_room', JSON.stringify(entry));
      setLastPlayedRoom(entry);
      window.history.pushState({}, '', `/room/${cleanCode}`);
    }
  };

  const handleJoinRoom = (newRoomId: string, newUserName: string, newTeamId: string | null) => {
    const cleanRoom = newRoomId.toUpperCase();
    const chosenTeam = newTeamId || myTeamId || 'csk';
    const cleanName = newUserName.trim() || userName || `Manager-${userId.slice(-4)}`;

    setUserName(cleanName);
    setMyTeamId(chosenTeam);
    setInitialHostSettings(null);
    setPendingInviteRoomId(null);
    setRoomId(cleanRoom);
    setIsRoomModalOpen(false);
    setActiveTab('auction');

    markRoomJoinedInSession(cleanRoom);
    if (typeof window !== 'undefined') {
      localStorage.setItem('ipl_auction_user_name', cleanName);
      localStorage.setItem('ipl_auction_my_team', chosenTeam);
      const entry = { roomId: cleanRoom, teamId: chosenTeam };
      localStorage.setItem('ipl_auction_last_room', JSON.stringify(entry));
      setLastPlayedRoom(entry);
      window.history.pushState({}, '', `/room/${cleanRoom}`);
    }
  };

  const handleClearInviteToHome = () => {
    setPendingInviteRoomId(null);
    setRoomId(null);
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/');
    }
  };

  const handleInspectTeam = (teamId: string) => {
    setInspectedTeamId(teamId);
    setActiveTab('squad');
  };

  const myTeam = useMemo(() => {
    if (!roomState || !myTeamId) return null;
    return roomState.teams.find((t) => t.id === myTeamId) || null;
  }, [roomState, myTeamId]);

  const isHost = useMemo(() => {
    if (!roomState) return true;
    return roomState.hostUserId === userId || roomState.connectedUsers[0]?.userId === userId;
  }, [roomState, userId]);

  const incomingTradesForMe = useMemo(() => {
    if (!roomState || !myTeam) return [];
    return roomState.pendingTrades.filter((t) => t.toTeamId === myTeam.id);
  }, [roomState, myTeam]);

  // Show Home Onboarding Wizard (on /) OR Direct WhatsApp Invite Join Screen (on /room/CODE before joining)
  if (!roomId) {
    return (
      <>
        <LandingWizard
          inviteRoomId={pendingInviteRoomId}
          initialName={userName}
          initialTeamId={myTeamId}
          lastPlayedRoom={lastPlayedRoom}
          onEnterRoom={handleEnterRoomFromWizard}
          onClearInvite={handleClearInviteToHome}
        />
        <OfflineIndicator />
      </>
    );
  }

  const isViewportLocked =
    activeTab === 'auction' && roomState !== null && roomState.status !== 'completed';

  return (
    <div
      className={`${
        isViewportLocked
          ? 'min-h-dvh lg:h-dvh lg:max-h-dvh lg:overflow-hidden'
          : 'min-h-screen'
      } bg-[#0a0a0c] text-white flex flex-col font-sans selection:bg-amber-400 selection:text-black`}
    >
      {/* Compact PlayAuctionGame Room Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        roomId={roomId}
        status={roomState?.status || 'lobby'}
        connectedUsers={roomState?.connectedUsers || []}
        myTeam={myTeam}
        userName={userName || `Manager-${userId.slice(-4)}`}
        isHost={isHost}
        pendingTradesForMe={incomingTradesForMe.length}
        isCompleted={roomState?.status === 'completed'}
        onOpenTeamSelect={() => setIsRoomModalOpen(true)}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onPauseAuction={pauseAuction}
        isConnected={isConnected}
      />

      {/* Global Incoming 1-Time Trade Offer Banner */}
      {incomingTradesForMe.length > 0 && activeTab !== 'trade' && (
        <div className="bg-amber-500/15 border-b border-amber-500/40 px-3 py-2 shrink-0">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-amber-200 font-medium">
              <ArrowLeftRight className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>
                <strong>1-Time Trade Offer:</strong> {incomingTradesForMe[0].fromTeamShortName} offers{' '}
                <strong>{incomingTradesForMe[0].offeredPlayerName}</strong> for{' '}
                <strong>{incomingTradesForMe[0].requestedPlayerName}</strong>
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => respondTrade(incomingTradesForMe[0].id, true)}
                className="px-2.5 py-1 bg-green-500 hover:bg-green-400 text-black font-bold rounded flex items-center gap-1"
              >
                <Check className="w-3 h-3" /> Accept
              </button>
              <button
                onClick={() => respondTrade(incomingTradesForMe[0].id, false)}
                className="px-2.5 py-1 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-semibold rounded flex items-center gap-1"
              >
                <X className="w-3 h-3" /> Decline
              </button>
              <button
                onClick={() => setActiveTab('trade')}
                className="px-2 py-1 text-amber-300 hover:text-amber-200 font-semibold underline"
              >
                View
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Compact Toast Notification */}
      {lastNotification && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm pointer-events-none">
          <div
            className={`px-3.5 py-2.5 rounded-xl shadow-2xl border flex items-center gap-2 text-xs font-semibold ${
              lastNotification.type === 'sold'
                ? 'bg-green-500 text-black border-green-400'
                : lastNotification.type === 'trade'
                ? 'bg-amber-500 text-black border-amber-400'
                : lastNotification.type === 'error'
                ? 'bg-red-950 text-red-200 border-red-800'
                : 'bg-neutral-900 text-neutral-200 border-neutral-700'
            }`}
          >
            <Gavel className="w-3.5 h-3.5 shrink-0" />
            <span>{lastNotification.message}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      {!roomState ? (
        <main className="flex-1 flex flex-col items-center justify-center p-6">
          {serverUnavailable ? (
            <div className="w-full max-w-md bg-[#131316] border border-neutral-800 rounded-2xl p-5 space-y-4 shadow-2xl text-center">
              <div className="w-11 h-11 rounded-full bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center mx-auto">
                <WifiOff className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-white">
                  Live Auction Server Not Reachable
                </h2>
                <p className="text-xs text-neutral-400 leading-relaxed">
                  <strong className="text-neutral-200">{window.location.host}</strong> is serving the
                  static website without the live multiplayer WebSocket server. Deploy on Cloud Run
                  / Render, or connect a live server URL below.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setCustomServerUrl(serverUrlInput);
                  retryConnection();
                }}
                className="space-y-2 text-left"
              >
                <label className="text-[11px] font-bold text-neutral-300 block">
                  Live Server URL (optional)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={serverUrlInput}
                    onChange={(e) => setServerUrlInput(e.target.value)}
                    placeholder="https://your-live-server.run.app"
                    className="flex-1 bg-[#1b1b1f] border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#FACC15]"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-xl bg-[#FACC15] hover:bg-yellow-300 text-black text-xs font-extrabold transition-colors shrink-0"
                  >
                    Connect
                  </button>
                </div>
              </form>

              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={retryConnection}
                  className="px-3.5 py-2 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-xs text-white font-bold flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Retry
                </button>
                <button
                  type="button"
                  onClick={handleClearInviteToHome}
                  className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 font-semibold transition-colors"
                >
                  Back to Home
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center space-y-3">
              <div className="w-10 h-10 rounded-full border-2 border-amber-400/30 border-t-amber-400 animate-spin" />
              <p className="text-sm font-semibold text-white">Connecting to Room {roomId}...</p>
              <p className="text-xs text-neutral-500">
                {connectionError || 'Loading live auction room'}
              </p>
              <button
                type="button"
                onClick={handleClearInviteToHome}
                className="mt-2 px-3 py-1.5 rounded-lg bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-xs text-neutral-300 font-semibold transition-colors"
              >
                Back to Home
              </button>
            </div>
          )}
        </main>
      ) : isViewportLocked ? (
        <AuctionStage
          roomState={roomState}
          myTeam={myTeam}
          userId={userId}
          userName={userName || `Manager-${userId.slice(-4)}`}
          isHost={isHost}
          onUpdateUserName={handleUpdateUserName}
          onPlaceBid={placeBid}
          onStartAuction={startAuction}
          onPauseAuction={pauseAuction}
          onSkipPlayer={skipPlayer}
          onVotePassPlayer={votePassPlayer}
          onSkipCurrentSet={skipCurrentSet}
          onVoteSkipSet={voteSkipSet}
          onToggleSkipQueueSet={toggleSkipQueueSet}
          onSelectNextPlayer={selectNextPlayer}
          onToggleBot={toggleBot}
          onUpdateRoomSettings={updateRoomSettings}
          onOpenSettingsModal={() => setIsSettingsModalOpen(true)}
          onFinishAuction={finishAuction}
          onQuickSimAndFinish={quickSimAndFinish}
          onClaimTeam={handleClaimTeam}
          onInspectTeam={handleInspectTeam}
          onOpenTradeDesk={() => setActiveTab('trade')}
          chatMessages={chatMessages}
          onSendMessage={sendChatMessage}
        />
      ) : (
        <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-5 py-4">
          {activeTab === 'auction' && roomState.status === 'completed' && (
            <FinalAIEvaluationView
              roomState={roomState}
              myTeam={myTeam}
              isHost={isHost}
              onRetryEvaluation={retryFinalEvaluation}
              onResetAuction={resetAuction}
              onInspectTeam={handleInspectTeam}
            />
          )}

          {activeTab === 'queue' && (
            <PlayerPoolView
              players={roomState.players}
              teams={roomState.teams}
              activePlayer={roomState.activePlayer}
              skippedSets={roomState.skippedSets}
              onToggleSkipQueueSet={toggleSkipQueueSet}
              onSelectNextPlayer={(playerId) => {
                selectNextPlayer(playerId);
                setActiveTab('auction');
              }}
            />
          )}

          {activeTab === 'trade' && (
            <TradeDeskView
              roomState={roomState}
              myTeam={myTeam}
              onProposeTrade={proposeTrade}
              onRespondTrade={respondTrade}
              onCancelTrade={cancelTrade}
              onOpenTeamSelect={() => setIsRoomModalOpen(true)}
            />
          )}

          {activeTab === 'squad' && (
            <BestXIView
              myTeam={myTeam}
              inspectedTeamId={inspectedTeamId}
              teams={roomState.teams}
              players={roomState.players}
              roomId={roomId}
              onSelectTeam={handleClaimTeam}
              onSelectPlayerToAuction={(playerId) => {
                selectNextPlayer(playerId);
                setActiveTab('auction');
              }}
            />
          )}

          {activeTab === 'results' && (
            <FinalAIEvaluationView
              roomState={roomState}
              myTeam={myTeam}
              isHost={isHost}
              onRetryEvaluation={retryFinalEvaluation}
              onResetAuction={resetAuction}
              onInspectTeam={handleInspectTeam}
            />
          )}
        </main>
      )}

      {/* Room & Team Selector Modal */}
      <RoomModal
        isOpen={isRoomModalOpen}
        onClose={() => setIsRoomModalOpen(false)}
        roomId={roomId}
        onJoinRoom={handleJoinRoom}
        teams={roomState?.teams || []}
        myTeam={myTeam}
        onClaimTeam={handleClaimTeam}
        connectedUsers={roomState?.connectedUsers || []}
        currentUserName={userName || `Manager-${userId.slice(-4)}`}
        onUpdateUserName={handleUpdateUserName}
      />

      {/* Room Settings Modal (Host-Only Editable) */}
      {isSettingsModalOpen && roomState && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3"
          onClick={() => setIsSettingsModalOpen(false)}
        >
          <div
            className="bg-[#121212] border border-neutral-800 rounded-2xl max-w-md w-full overflow-hidden shadow-2xl flex flex-col max-h-[88dvh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-amber-400" />
                <h3 className="text-sm font-extrabold text-white">Room Settings</h3>
              </div>
              <button
                onClick={() => setIsSettingsModalOpen(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <RoomSettingsPanel
              roomState={roomState}
              isHost={isHost}
              onUpdateSettings={updateRoomSettings}
              onToggleBot={toggleBot}
              onPauseAuction={pauseAuction}
            />
          </div>
        </div>
      )}
      <OfflineIndicator />
    </div>
  );
}
