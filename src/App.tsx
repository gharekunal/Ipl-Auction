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
import { OfflineIndicator } from './components/PWAInstallButton';
import { useAuctionSocket } from './hooks/useAuctionSocket';
import { Gavel, ArrowLeftRight, Check, X, Settings } from 'lucide-react';

function getInitialRoomId(): string {
  if (typeof window !== 'undefined') {
    const pathMatch = window.location.pathname.match(/^\/room\/([A-Za-z0-9_-]+)/i);
    if (pathMatch && pathMatch[1]) {
      return pathMatch[1].toUpperCase();
    }
    const params = new URLSearchParams(window.location.search);
    const urlRoom = params.get('room');
    if (urlRoom) return urlRoom.toUpperCase();
  }
  return 'ESZGY5';
}

export default function App() {
  const [roomId, setRoomId] = useState<string>(getInitialRoomId);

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
    return `Manager ${Math.floor(100 + Math.random() * 900)}`;
  });

  const [myTeamId, setMyTeamId] = useState<string | null>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('ipl_auction_my_team') || 'csk';
    }
    return 'csk';
  });

  const [activeTab, setActiveTab] = useState<AppTab>('auction');
  const [inspectedTeamId, setInspectedTeamId] = useState<string | null>(null);
  const [isRoomModalOpen, setIsRoomModalOpen] = useState<boolean>(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState<boolean>(false);
  const prevStatusRef = useRef<string>('lobby');

  const {
    roomState,
    isConnected,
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
    userId,
    userName,
    teamId: myTeamId,
  });

  // Automatically switch everyone to AI Best Squad Verdict screen when auction completes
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
    }
    claimTeam(teamId);
  };

  const handleJoinRoom = (newRoomId: string, newUserName: string, newTeamId: string | null) => {
    const cleanRoom = newRoomId.toUpperCase();
    setRoomId(cleanRoom);
    if (newUserName) handleUpdateUserName(newUserName);
    if (newTeamId) handleClaimTeam(newTeamId);
    setIsRoomModalOpen(false);
    setActiveTab('auction');

    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', `/room/${cleanRoom}`);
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

  const isViewportLocked =
    activeTab === 'auction' && roomState !== null && roomState.status !== 'completed';

  return (
    <div
      className={`${
        isViewportLocked
          ? 'min-h-dvh lg:h-dvh lg:max-h-dvh lg:overflow-hidden'
          : 'min-h-screen'
      } bg-[#09090b] text-white flex flex-col font-sans selection:bg-amber-400 selection:text-black`}
    >
      {/* Compact PlayAuctionGame Room Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        roomId={roomId}
        status={roomState?.status || 'lobby'}
        connectedUsers={roomState?.connectedUsers || []}
        myTeam={myTeam}
        userName={userName}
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
        <main className="flex-1 flex flex-col items-center justify-center p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center">
            <Gavel className="w-5 h-5 animate-pulse" />
          </div>
          <p className="text-sm font-semibold text-white">Joining Room {roomId}...</p>
          <p className="text-xs text-neutral-500">Connecting to multiplayer auction room</p>
        </main>
      ) : isViewportLocked ? (
        <AuctionStage
          roomState={roomState}
          myTeam={myTeam}
          userId={userId}
          userName={userName}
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
        currentUserName={userName}
        onUpdateUserName={handleUpdateUserName}
      />

      {/* Room Settings Modal (Accessible Anytime — Purse Budget, Bid Timer, Host Pause) */}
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
