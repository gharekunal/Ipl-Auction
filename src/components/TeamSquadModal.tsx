import React, { useMemo } from 'react';
import { X, Globe, Shield, User, CheckCircle2, AlertCircle, ArrowLeftRight } from 'lucide-react';
import { Team } from '../types/auction';
import { formatMoney } from './AuctionStage';
import { getRoleBadgeClasses } from './PlayersListModal';

interface TeamSquadModalProps {
  isOpen: boolean;
  onClose: () => void;
  teams: Team[];
  selectedTeamId: string | null;
  onSelectTeamId: (teamId: string) => void;
  myTeamId: string | null;
  onOpenBestXI?: (teamId: string) => void;
}

const MIN_SQUAD_SIZE = 18;
const MAX_SQUAD_SIZE = 25;
const MAX_OVERSEAS = 8;

export const TeamSquadModal: React.FC<TeamSquadModalProps> = ({
  isOpen,
  onClose,
  teams,
  selectedTeamId,
  onSelectTeamId,
  myTeamId,
  onOpenBestXI,
}) => {
  const activeTeam = useMemo(() => {
    if (!selectedTeamId) return teams[0] || null;
    return teams.find((t) => t.id === selectedTeamId) || teams[0] || null;
  }, [teams, selectedTeamId]);

  const roleCounts = useMemo(() => {
    const counts = {
      batters: 0,
      keepers: 0,
      allRounders: 0,
      bowlers: 0,
    };
    if (!activeTeam) return counts;
    for (const p of activeTeam.playersBought) {
      if (p.role === 'Batter') counts.batters += 1;
      else if (p.role === 'Wicketkeeper') counts.keepers += 1;
      else if (p.role === 'All-Rounder') counts.allRounders += 1;
      else counts.bowlers += 1;
    }
    return counts;
  }, [activeTeam]);

  if (!isOpen || !activeTeam) return null;

  const isMyTeam = activeTeam.id === myTeamId;
  const squadCount = activeTeam.playersBought.length;
  const spent = activeTeam.totalPurse - activeTeam.remainingPurse;
  const pursePct = Math.max(0, Math.min(100, (activeTeam.remainingPurse / activeTeam.totalPurse) * 100));
  const minNeeded = Math.max(0, MIN_SQUAD_SIZE - squadCount);
  const meetsMin = squadCount >= MIN_SQUAD_SIZE;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-neutral-900 border border-neutral-700 rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top 10-Team Quick Switcher Strip (Inspect ANY team's squad & stats in 1 click) */}
        <div className="px-3 py-2 border-b border-neutral-800 bg-neutral-950/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
            {teams.map((t) => {
              const active = t.id === activeTeam.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onSelectTeamId(t.id)}
                  className={`px-2 py-1 rounded-md text-[11px] font-bold flex items-center gap-1.5 transition-all shrink-0 ${
                    active
                      ? 'bg-amber-500/20 text-white ring-1 ring-amber-500'
                      : 'bg-neutral-900 text-neutral-400 hover:text-white hover:bg-neutral-800'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: t.primaryColor }}
                  />
                  <span>{t.shortName}</span>
                  <span className="font-mono text-[10px] opacity-75">{t.playersBought.length}</span>
                </button>
              );
            })}
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors shrink-0"
            aria-label="Close Team Squad"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Team Identity Header */}
        <div
          className="px-4 py-3.5 border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0"
          style={{
            background: `linear-gradient(90deg, ${activeTeam.primaryColor}20 0%, rgba(23,23,23,0) 75%)`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center font-black text-neutral-950 text-xs shadow-md shrink-0"
              style={{ backgroundColor: activeTeam.primaryColor }}
            >
              {activeTeam.shortName}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold text-white truncate">{activeTeam.name}</h2>
                {isMyTeam && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500 text-black text-[9px] font-black uppercase">
                    YOUR TEAM
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-neutral-300 mt-0.5">
                {activeTeam.claimedByUserName ? (
                  <>
                    <User className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      Manager: <strong className="text-white">{activeTeam.claimedByUserName}</strong>
                    </span>
                  </>
                ) : (
                  <>
                    <Shield className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
                    <span className="text-neutral-400">Unclaimed Franchise</span>
                  </>
                )}
              </div>
            </div>
          </div>

          {onOpenBestXI && (
            <button
              onClick={() => {
                onOpenBestXI(activeTeam.id);
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 border border-neutral-700 text-amber-400 text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors"
            >
              <Shield className="w-3.5 h-3.5" /> Best XI
            </button>
          )}
        </div>

        {/* PlayAuctionGame Squad Stats Strip (Purse, Min 18 / Max 25, Overseas, Roles, Trade) */}
        <div className="p-4 border-b border-neutral-800 space-y-3 bg-neutral-950/40 shrink-0">
          {/* Top 4 Key Stat Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-2.5">
              <div className="text-[10px] text-neutral-500 uppercase font-semibold">Purse Left</div>
              <div className="text-sm font-mono font-black text-green-400 tabular-nums mt-0.5">
                {formatMoney(activeTeam.remainingPurse)}
              </div>
              <div className="text-[10px] text-neutral-500 font-mono">Spent {formatMoney(spent)}</div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-2.5">
              <div className="text-[10px] text-neutral-500 uppercase font-semibold">Squad Size</div>
              <div className="text-sm font-mono font-black text-white tabular-nums mt-0.5">
                {squadCount} <span className="text-neutral-500 font-normal">/ {MAX_SQUAD_SIZE}</span>
              </div>
              <div
                className={`text-[10px] font-semibold flex items-center gap-1 ${
                  meetsMin ? 'text-green-400' : 'text-amber-400'
                }`}
              >
                {meetsMin ? (
                  <>
                    <CheckCircle2 className="w-2.5 h-2.5" /> Min {MIN_SQUAD_SIZE} Met
                  </>
                ) : (
                  <>
                    <AlertCircle className="w-2.5 h-2.5" /> Min {MIN_SQUAD_SIZE} ({minNeeded} left)
                  </>
                )}
              </div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-2.5">
              <div className="text-[10px] text-neutral-500 uppercase font-semibold">Overseas (OS)</div>
              <div className="text-sm font-mono font-black text-purple-400 tabular-nums mt-0.5">
                {activeTeam.overseasCount}{' '}
                <span className="text-neutral-500 font-normal">/ {MAX_OVERSEAS}</span>
              </div>
              <div className="text-[10px] text-neutral-500">
                {MAX_OVERSEAS - activeTeam.overseasCount} OS slots left
              </div>
            </div>

            <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-2.5">
              <div className="text-[10px] text-neutral-500 uppercase font-semibold">1-Time Trade</div>
              <div
                className={`text-sm font-bold mt-0.5 flex items-center gap-1 ${
                  activeTeam.tradeUsed ? 'text-neutral-400' : 'text-amber-400'
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                {activeTeam.tradeUsed ? 'Used' : '1 Left'}
              </div>
              <div className="text-[10px] text-neutral-500">
                {activeTeam.tradeUsed ? 'Quota exhausted' : 'Available'}
              </div>
            </div>
          </div>

          {/* Purse Bar + Role Breakdown Pills */}
          <div className="space-y-2">
            <div className="h-1.5 w-full rounded-full bg-neutral-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pursePct}%`, backgroundColor: activeTeam.primaryColor }}
              />
            </div>

            <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
              <div className="bg-neutral-900/80 border border-neutral-800 rounded-lg py-1 px-2 flex items-center justify-between">
                <span className="text-blue-400 font-semibold">BAT</span>
                <span className="font-mono font-bold text-white">{roleCounts.batters}</span>
              </div>
              <div className="bg-neutral-900/80 border border-neutral-800 rounded-lg py-1 px-2 flex items-center justify-between">
                <span className="text-emerald-400 font-semibold">WK</span>
                <span className="font-mono font-bold text-white">{roleCounts.keepers}</span>
              </div>
              <div className="bg-neutral-900/80 border border-neutral-800 rounded-lg py-1 px-2 flex items-center justify-between">
                <span className="text-amber-400 font-semibold">AR</span>
                <span className="font-mono font-bold text-white">{roleCounts.allRounders}</span>
              </div>
              <div className="bg-neutral-900/80 border border-neutral-800 rounded-lg py-1 px-2 flex items-center justify-between">
                <span className="text-red-400 font-semibold">BOWL</span>
                <span className="font-mono font-bold text-white">{roleCounts.bowlers}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Purchased Players List (Name, Role, OS, Bought Price — NO player stats/OVR) */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-bold text-neutral-300 uppercase tracking-wider text-[11px]">
              Purchased Players ({squadCount} / {MAX_SQUAD_SIZE} · Min {MIN_SQUAD_SIZE})
            </span>
            <span className="text-[11px] text-neutral-500 font-mono">
              Indian: {squadCount - activeTeam.overseasCount} · Overseas: {activeTeam.overseasCount}
            </span>
          </div>

          {activeTeam.playersBought.length > 0 ? (
            <div className="space-y-1.5">
              {activeTeam.playersBought.map((player, idx) => (
                <div
                  key={player.id}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-neutral-800/50 border border-neutral-700/50"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-[11px] font-mono text-neutral-500 font-bold shrink-0">
                      {idx + 1}.
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-semibold text-sm text-white truncate">{player.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${getRoleBadgeClasses(
                            player.role
                          )}`}
                        >
                          {player.role}
                        </span>
                        {player.isOverseas && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-400 text-[10px] font-medium">
                            <Globe className="w-2.5 h-2.5" /> OS
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span className="font-mono font-bold text-sm text-green-400 tabular-nums shrink-0">
                    {formatMoney(player.soldPrice || player.basePrice)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-neutral-500 space-y-1">
              <Shield className="w-8 h-8 mx-auto opacity-40" />
              <p className="text-sm font-semibold text-neutral-300">No players purchased yet</p>
              <p className="text-xs">
                {activeTeam.shortName} needs at least {MIN_SQUAD_SIZE} players (max {MAX_SQUAD_SIZE}, max {MAX_OVERSEAS} overseas).
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
