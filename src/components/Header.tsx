import React, { useState } from 'react';
import {
  Volume2,
  VolumeX,
  Copy,
  Check,
  ArrowLeft,
  ArrowLeftRight,
  Trophy,
  ListOrdered,
  Gavel,
  Settings,
  Pause,
  Play,
} from 'lucide-react';
import { Team, RoomUser, RoomState } from '../types/auction';
import { auctionAudio } from '../utils/audio';
import { PWAInstallButton } from './PWAInstallButton';

export type AppTab = 'auction' | 'queue' | 'trade' | 'squad' | 'results';

interface HeaderProps {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  roomId: string;
  status: RoomState['status'];
  connectedUsers: RoomUser[];
  myTeam: Team | null;
  userName: string;
  isHost: boolean;
  pendingTradesForMe: number;
  isCompleted: boolean;
  onOpenTeamSelect: () => void;
  onOpenSettings?: () => void;
  onPauseAuction?: () => void;
  isConnected: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  roomId,
  status,
  myTeam,
  userName,
  isHost,
  pendingTradesForMe,
  isCompleted,
  onOpenTeamSelect,
  onOpenSettings,
  onPauseAuction,
  isConnected,
}) => {
  const [soundOn, setSoundOn] = useState(true);
  const [copied, setCopied] = useState(false);

  const toggleSound = () => {
    const nextState = !soundOn;
    setSoundOn(nextState);
    auctionAudio.soundEnabled = nextState;
  };

  const copyRoomInvite = () => {
    const url = `${window.location.origin}/room/${roomId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const isLiveOrPaused = status === 'bidding' || status === 'paused';

  return (
    <header className="sticky top-0 z-40 bg-[#0b0b0c]/95 backdrop-blur-xl border-b border-neutral-800/90 shrink-0">
      <div className="max-w-7xl mx-auto px-3 sm:px-4 h-12 flex items-center justify-between gap-2">
        {/* Left: PlayAuctionGame Back/Room Button + Room Code */}
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={onOpenTeamSelect}
            className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800/80 transition-colors shrink-0"
            title="Switch Room / Setup Profile"
            aria-label="Room Setup"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            onClick={copyRoomInvite}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg text-xs text-neutral-300 transition-colors whitespace-nowrap shrink-0"
            title="Copy Room Invite Link"
          >
            <span className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-500'}`} />
            <span className="text-neutral-400 hidden sm:inline">Room:</span>
            <span className="font-mono font-extrabold text-amber-400 tracking-wider">{roomId}</span>
            {copied ? (
              <Check className="w-3 h-3 text-green-400" />
            ) : (
              <Copy className="w-3 h-3 text-neutral-500" />
            )}
          </button>

          {status === 'paused' && (
            <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] font-black text-amber-400 uppercase tracking-wider shrink-0">
              PAUSED
            </span>
          )}
        </div>

        {/* Center: Desktop Segmented Nav */}
        <nav className="hidden md:flex items-center gap-1 bg-neutral-950 border border-neutral-800/90 p-0.5 rounded-lg">
          <button
            onClick={() => setActiveTab('auction')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
              activeTab === 'auction'
                ? 'bg-amber-400/20 text-amber-400'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            Auction
          </button>
          <button
            onClick={() => setActiveTab('queue')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
              activeTab === 'queue'
                ? 'bg-amber-400/20 text-amber-400'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            Sets & Queue
          </button>
          <button
            onClick={() => setActiveTab('trade')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap flex items-center gap-1.5 ${
              activeTab === 'trade'
                ? 'bg-amber-400/20 text-amber-400'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            <span>1-Time Trade</span>
            {pendingTradesForMe > 0 && (
              <span className="text-[10px] font-black bg-amber-400 text-black px-1 rounded">
                {pendingTradesForMe}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('squad')}
            className={`px-3 py-1 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
              activeTab === 'squad'
                ? 'bg-amber-400/20 text-amber-400'
                : 'text-neutral-400 hover:text-white'
            }`}
          >
            Squads & XI
          </button>
          {isCompleted && (
            <button
              onClick={() => setActiveTab('results')}
              className={`px-3 py-1 rounded-md text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'results'
                  ? 'bg-green-500/20 text-green-400'
                  : 'text-green-400/80 hover:text-green-300'
              }`}
            >
              Results
            </button>
          )}
        </nav>

        {/* Right: Host Quick Pause, Install App, Settings, Audio, Active Franchise Badge */}
        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton />

          {isLiveOrPaused && isHost && onPauseAuction && (
            <button
              onClick={onPauseAuction}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors shrink-0 ${
                status === 'paused'
                  ? 'bg-green-500 hover:bg-green-400 text-black'
                  : 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/40'
              }`}
              title={status === 'paused' ? 'Resume Auction (Host)' : 'Pause Auction (Host)'}
            >
              {status === 'paused' ? (
                <>
                  <Play className="w-3 h-3 fill-current" />
                  <span className="hidden sm:inline">Resume</span>
                </>
              ) : (
                <>
                  <Pause className="w-3 h-3" />
                  <span className="hidden sm:inline">Pause</span>
                </>
              )}
            </button>
          )}

          {onOpenSettings && (
            <button
              onClick={onOpenSettings}
              aria-label="Room Settings"
              className="p-1.5 text-neutral-300 hover:text-amber-400 bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-colors shrink-0"
              title="Room Settings (Purse Budget & Bid Timer)"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            onClick={toggleSound}
            aria-label="Toggle Sound Effects"
            className="p-1.5 text-neutral-400 hover:text-white bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 rounded-lg transition-colors shrink-0"
            title={soundOn ? 'Mute Sound' : 'Unmute Sound'}
          >
            {soundOn ? (
              <Volume2 className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-neutral-500" />
            )}
          </button>

          <button
            onClick={onOpenTeamSelect}
            className="px-2 py-1 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 border bg-neutral-900 hover:bg-neutral-800 border-neutral-800"
          >
            {myTeam ? (
              <>
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black text-white shrink-0 shadow-sm"
                  style={{
                    backgroundColor: myTeam.primaryColor,
                    color: myTeam.id === 'csk' ? '#09090b' : '#ffffff',
                  }}
                >
                  {myTeam.logoInitial}
                </span>
                <span className="hidden lg:inline text-white font-semibold max-w-[90px] truncate">
                  {userName}
                </span>
                <span className="font-mono font-bold tabular-nums text-green-400">
                  ₹{(myTeam.remainingPurse / 100).toFixed(1)}Cr
                </span>
              </>
            ) : (
              <span className="text-amber-400">Pick Team</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Compact Navigation Row */}
      <div className="md:hidden flex items-center justify-around border-t border-neutral-800/80 px-2 py-1 bg-[#09090b]">
        <button
          onClick={() => setActiveTab('auction')}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-semibold ${
            activeTab === 'auction' ? 'text-amber-400' : 'text-neutral-400'
          }`}
        >
          <Gavel className="w-3.5 h-3.5" /> Auction
        </button>
        <button
          onClick={() => setActiveTab('queue')}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-semibold ${
            activeTab === 'queue' ? 'text-amber-400' : 'text-neutral-400'
          }`}
        >
          <ListOrdered className="w-3.5 h-3.5" /> Sets
        </button>
        <button
          onClick={() => setActiveTab('trade')}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-semibold ${
            activeTab === 'trade' ? 'text-amber-400' : 'text-neutral-400'
          }`}
        >
          <ArrowLeftRight className="w-3.5 h-3.5" /> Trade
          {pendingTradesForMe > 0 && (
            <span className="text-[9px] bg-amber-400 text-black px-1 rounded">{pendingTradesForMe}</span>
          )}
        </button>
        <button
          onClick={() => setActiveTab('squad')}
          className={`flex items-center gap-1 px-2 py-1 text-[11px] font-semibold ${
            activeTab === 'squad' ? 'text-amber-400' : 'text-neutral-400'
          }`}
        >
          <Trophy className="w-3.5 h-3.5" /> Squads
        </button>
        {isCompleted && (
          <button
            onClick={() => setActiveTab('results')}
            className={`px-2 py-1 text-[11px] font-bold ${
              activeTab === 'results' ? 'text-green-400' : 'text-green-400/70'
            }`}
          >
            Results
          </button>
        )}
      </div>
    </header>
  );
};
