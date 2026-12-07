import React from 'react';
import { Timer, Wallet, Pause, Play, ShieldCheck, Lock, Minus, Plus } from 'lucide-react';
import { RoomState } from '../types/auction';

interface RoomSettingsPanelProps {
  roomState: RoomState;
  isHost: boolean;
  onUpdateSettings: (settings: { bidTimerSeconds?: number; startingPurse?: number }) => void;
  onToggleBot?: (enabled: boolean) => void;
  onPauseAuction?: () => void;
}

const TIMER_PRESETS = [5, 8, 10, 15, 20, 30];
const PURSE_PRESETS_CR = [80, 100, 120, 150, 200];

export const RoomSettingsPanel: React.FC<RoomSettingsPanelProps> = ({
  roomState,
  isHost,
  onUpdateSettings,
  onPauseAuction,
}) => {
  const currentTimer = roomState.bidTimerSeconds ?? 10;
  const currentPurseLakhs = roomState.startingPurse ?? 12000;
  const currentPurseCr = Math.round(currentPurseLakhs / 100);
  const anyPlayerSold = roomState.teams.some((t) => t.playersBought.length > 0);
  const canEditPurse = isHost && (roomState.status === 'lobby' || !anyPlayerSold);
  const isLiveOrPaused = roomState.status === 'bidding' || roomState.status === 'paused';

  const handleStepPurse = (deltaCr: number) => {
    if (!canEditPurse) return;
    const nextCr = Math.max(50, Math.min(250, currentPurseCr + deltaCr));
    onUpdateSettings({ startingPurse: nextCr * 100 });
  };

  return (
    <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
      <div className="text-[10px] font-extrabold uppercase tracking-wider text-neutral-500 px-0.5">
        Room Settings {isHost ? '· Host Controls' : '· Read Only'}
      </div>

      {/* Live Auction Pause / Resume Host Control */}
      {isLiveOrPaused && onPauseAuction && (
        <div className="bg-[#16161a] border border-neutral-800 rounded-xl p-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              {roomState.status === 'paused' ? (
                <Pause className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Play className="w-3.5 h-3.5 text-green-400" />
              )}
              <span>Auction Status</span>
            </div>
            <p className="text-[11px] text-neutral-400 mt-0.5">
              {roomState.status === 'paused'
                ? 'Timer paused by host.'
                : 'Bidding timer running live.'}
            </p>
          </div>

          {isHost ? (
            <button
              type="button"
              onClick={onPauseAuction}
              className={`px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition-colors ${
                roomState.status === 'paused'
                  ? 'bg-green-500 hover:bg-green-400 text-black'
                  : 'bg-[#FACC15] hover:bg-yellow-300 text-black'
              }`}
            >
              {roomState.status === 'paused' ? (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" /> Resume
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" /> Pause
                </>
              )}
            </button>
          ) : (
            <span className="text-[11px] font-semibold text-amber-400 shrink-0">
              Only host can pause
            </span>
          )}
        </div>
      )}

      {/* 1. BID TIMER CARD (Host-only editable — Exact Reference) */}
      <div className="bg-[#16161a] border border-neutral-800 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Timer className="w-4 h-4 text-purple-400 shrink-0" />
            <span className="text-sm font-bold text-white">Bid Timer</span>
          </div>
          <span className="text-sm font-mono font-extrabold text-purple-400 tabular-nums">
            {currentTimer}s
          </span>
        </div>

        <p className="text-xs text-neutral-400">
          Time allowed for each bid round
        </p>

        {isHost ? (
          <div className="grid grid-cols-6 gap-1.5 pt-0.5">
            {TIMER_PRESETS.map((sec) => {
              const active = currentTimer === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onUpdateSettings({ bidTimerSeconds: sec })}
                  className={`py-1.5 rounded-lg text-xs font-mono font-bold transition-all ${
                    active
                      ? 'bg-[#FACC15] text-black shadow-sm'
                      : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
                  }`}
                >
                  {sec}s
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-amber-400 flex items-center gap-1.5">
            <Lock className="w-3 h-3 shrink-0" />
            Only the host can change this setting
          </p>
        )}
      </div>

      {/* 2. STARTING PURSE CARD (Host-only editable — Exact Reference) */}
      <div className="bg-[#16161a] border border-neutral-800 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wallet className="w-4 h-4 text-green-400 shrink-0" />
            <span className="text-sm font-bold text-white">Starting Purse</span>
          </div>
          <span className="text-sm font-mono font-extrabold text-green-400 tabular-nums">
            ₹{currentPurseCr} Cr
          </span>
        </div>

        <p className="text-xs text-neutral-400">
          Purse budget decided by host per team
        </p>

        {canEditPurse ? (
          <div className="space-y-2 pt-0.5">
            <div className="grid grid-cols-5 gap-1.5">
              {PURSE_PRESETS_CR.map((cr) => {
                const active = currentPurseCr === cr;
                return (
                  <button
                    key={cr}
                    type="button"
                    onClick={() => onUpdateSettings({ startingPurse: cr * 100 })}
                    className={`py-1.5 rounded-lg text-[11px] font-mono font-bold transition-all ${
                      active
                        ? 'bg-[#FACC15] text-black shadow-sm'
                        : 'bg-neutral-900 hover:bg-neutral-800 text-neutral-300 border border-neutral-800'
                    }`}
                  >
                    ₹{cr}Cr
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between bg-neutral-950/70 border border-neutral-800 rounded-lg px-2.5 py-1.5">
              <span className="text-[11px] text-neutral-400">Custom (₹50–₹250 Cr)</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleStepPurse(-10)}
                  disabled={currentPurseCr <= 50}
                  className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-white transition-colors"
                  title="Decrease ₹10 Cr"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="text-xs font-mono font-bold text-green-400 min-w-[54px] text-center tabular-nums">
                  ₹{currentPurseCr} Cr
                </span>
                <button
                  type="button"
                  onClick={() => handleStepPurse(10)}
                  disabled={currentPurseCr >= 250}
                  className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 disabled:opacity-40 text-white transition-colors"
                  title="Increase ₹10 Cr"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        ) : isHost ? (
          <p className="text-xs text-neutral-400 flex items-center gap-1.5">
            <Lock className="w-3 h-3 shrink-0 text-neutral-500" />
            Starting purse locks after players are sold
          </p>
        ) : (
          <p className="text-xs text-amber-400 flex items-center gap-1.5">
            <Lock className="w-3 h-3 shrink-0" />
            Only the host can change this setting
          </p>
        )}
      </div>

      {/* 3. AUCTION MODE & RULES (Zero AI Bots — Pure Multiplayer) */}
      <div className="bg-[#16161a] border border-neutral-800 rounded-xl p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-neutral-400">Auction Mode</span>
          <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-bold">
            Mega Auction
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5 pt-0.5 text-center">
          <div className="bg-[#0d0d10] border border-neutral-800/80 rounded-lg py-1.5 px-1">
            <div className="text-[9px] text-neutral-500 uppercase">Squad</div>
            <div className="text-xs font-mono font-bold text-white">18–25</div>
          </div>
          <div className="bg-[#0d0d10] border border-neutral-800/80 rounded-lg py-1.5 px-1">
            <div className="text-[9px] text-neutral-500 uppercase">Overseas</div>
            <div className="text-xs font-mono font-bold text-purple-400">Max 8</div>
          </div>
          <div className="bg-[#0d0d10] border border-neutral-800/80 rounded-lg py-1.5 px-1">
            <div className="text-[9px] text-neutral-500 uppercase">Trades</div>
            <div className="text-xs font-mono font-bold text-amber-400">1 / Team</div>
          </div>
        </div>

        <div className="text-[11px] text-neutral-500 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <span>Friends-only live room · {roomState.players.length} official players</span>
        </div>
      </div>
    </div>
  );
};
