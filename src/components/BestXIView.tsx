import React, { useState, useEffect, useMemo } from 'react';
import { Player, Team } from '../types/auction';
import { calculateBestXI } from '../utils/bestXiCalculator';
import {
  Shield,
  Globe,
  User,
  ArrowLeftRight,
  RotateCcw,
  PlusCircle,
  Trophy,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { getRoleBadgeClasses } from './PlayersListModal';

interface BestXIViewProps {
  myTeam: Team | null;
  inspectedTeamId?: string | null;
  teams: Team[];
  players: Player[];
  roomId: string;
  onSelectTeam: (teamId: string) => void;
  onSelectPlayerToAuction?: (playerId: string) => void;
}

type RatingTab = 'batting' | 'bowling' | 'bestxi' | 'squad';

const MAX_SQUAD_SIZE = 25;
const MAX_OVERSEAS = 8;

function formatCompactCr(lakhs: number): string {
  if (lakhs >= 100) {
    const cr = lakhs / 100;
    const rounded = Number(cr.toFixed(2));
    return `₹${rounded % 1 === 0 ? rounded.toFixed(1) : rounded} Cr`;
  }
  return `₹${lakhs} L`;
}

// Compute Full-Squad rating (evaluates ENTIRE bought squad depth, balance & quality — not just 11)
function computeSquadRating(team: Team, xiOverall: number): number {
  const squad = team.playersBought;
  if (squad.length === 0) return 0;

  const avgQuality = squad.reduce((sum, p) => sum + p.rating, 0) / squad.length;
  const wks = squad.filter((p) => p.role === 'Wicketkeeper').length;
  const bats = squad.filter((p) => p.role === 'Batter').length;
  const ars = squad.filter((p) => p.role === 'All-Rounder').length;
  const pacers = squad.filter((p) => p.role === 'Fast Bowler').length;
  const spinners = squad.filter((p) => p.role === 'Spin Bowler').length;

  let depthBonus = 0;
  if (squad.length >= 18) depthBonus += 10;
  else if (squad.length >= 14) depthBonus += 6;
  else if (squad.length >= 11) depthBonus += 3;
  else depthBonus -= (11 - squad.length) * 3;

  let roleBalance = 0;
  if (wks >= 2) roleBalance += 3;
  else if (wks === 1) roleBalance += 1;
  else roleBalance -= 5;

  if (bats >= 4) roleBalance += 2;
  if (ars >= 3) roleBalance += 3;
  if (pacers >= 3) roleBalance += 3;
  if (spinners >= 2) roleBalance += 3;

  const raw = Math.round(avgQuality * 0.48 + xiOverall * 0.42 + depthBonus + roleBalance);
  return Math.max(10, Math.min(99, raw));
}

function getPositionGroup(role: Player['role']): 'wk' | 'bat' | 'ar' | 'bowl' {
  if (role === 'Wicketkeeper') return 'wk';
  if (role === 'Batter') return 'bat';
  if (role === 'All-Rounder') return 'ar';
  return 'bowl';
}

export const BestXIView: React.FC<BestXIViewProps> = ({
  myTeam,
  inspectedTeamId,
  teams,
}) => {
  const [activeTeamId, setActiveTeamId] = useState<string>(
    inspectedTeamId || myTeam?.id || teams[0]?.id || 'mi'
  );
  const [activeRatingTab, setActiveRatingTab] = useState<RatingTab>('bestxi');
  const [showCompareDrawer, setShowCompareDrawer] = useState<boolean>(false);

  // Per-team custom Best XI overrides (player IDs)
  const [customXIByTeam, setCustomXIByTeam] = useState<Record<string, string[]>>({});
  const [swappingSlotIdx, setSwappingSlotIdx] = useState<number | null>(null);

  useEffect(() => {
    if (inspectedTeamId) {
      setActiveTeamId(inspectedTeamId);
    } else if (myTeam) {
      setActiveTeamId(myTeam.id);
    }
  }, [inspectedTeamId, myTeam]);

  useEffect(() => {
    setSwappingSlotIdx(null);
  }, [activeTeamId]);

  // Compute all 4 ratings for every franchise (instant & deterministic)
  const allTeamMetrics = useMemo(() => {
    return teams.map((team) => {
      const xiResult = calculateBestXI(team, 'flat');
      const squadRating = computeSquadRating(team, xiResult.ratings.overall);
      return {
        team,
        xiResult,
        ratings: {
          batting: xiResult.ratings.battingDepth,
          bowling: xiResult.ratings.bowlingVariety,
          bestxi: xiResult.ratings.overall,
          squad: squadRating,
        },
      };
    });
  }, [teams]);

  const activeEntry =
    allTeamMetrics.find((m) => m.team.id === activeTeamId) || allTeamMetrics[0];
  const currentTeam = activeEntry?.team;
  const xiResult = activeEntry?.xiResult;

  // Ranked list for the selected rating tab (only teams with players, or all teams)
  const rankedForTab = useMemo(() => {
    return [...allTeamMetrics].sort((a, b) => {
      const diff = b.ratings[activeRatingTab] - a.ratings[activeRatingTab];
      if (diff !== 0) return diff;
      return b.team.playersBought.length - a.team.playersBought.length;
    });
  }, [allTeamMetrics, activeRatingTab]);

  // Resolve current displayed Best XI (auto-suggested or user-swapped)
  const displayedXI = useMemo(() => {
    if (!currentTeam || !xiResult) return [];
    const customIds = customXIByTeam[currentTeam.id];
    if (!customIds || customIds.length === 0) return xiResult.playingXI;
    const byId = new Map(currentTeam.playersBought.map((p) => [p.id, p]));
    const resolved = customIds.map((id) => byId.get(id)).filter(Boolean) as Player[];
    if (resolved.length === xiResult.playingXI.length) return resolved;
    return xiResult.playingXI;
  }, [currentTeam, xiResult, customXIByTeam]);

  // Suggested missing roles to add in the auction
  const suggestedAdditions = useMemo(() => {
    if (!currentTeam) return [];
    const squad = currentTeam.playersBought;
    const tips: string[] = [];
    const wks = squad.filter((p) => p.role === 'Wicketkeeper').length;
    const bats = squad.filter((p) => p.role === 'Batter').length;
    const ars = squad.filter((p) => p.role === 'All-Rounder').length;
    const pacers = squad.filter((p) => p.role === 'Fast Bowler').length;
    const spinners = squad.filter((p) => p.role === 'Spin Bowler').length;

    if (wks === 0) tips.push('Add a Wicketkeeper');
    if (bats < 3) tips.push(`Add ${3 - bats} Top-Order Batter${3 - bats > 1 ? 's' : ''}`);
    if (ars < 2) tips.push('Add an All-Rounder for balance');
    if (pacers < 2) tips.push('Add a Fast Bowler');
    if (spinners < 1) tips.push('Add a Spin Bowler');
    if (squad.length < 11 && tips.length === 0) {
      tips.push(`Need ${11 - squad.length} more player${11 - squad.length > 1 ? 's' : ''} for a full XI`);
    }
    return tips.slice(0, 3);
  }, [currentTeam]);

  if (!currentTeam || !xiResult) return null;

  const spent = Math.max(0, currentTeam.totalPurse - currentTeam.remainingPurse);
  const xiPlayerIds = new Set(displayedXI.map((p) => p.id));
  const overseasInDisplayedXI = displayedXI.filter((p) => p.isOverseas).length;

  // Column 1: Batting unit (Wicketkeepers + Batters)
  const wicketkeepers = currentTeam.playersBought.filter((p) => p.role === 'Wicketkeeper');
  const batters = currentTeam.playersBought.filter((p) => p.role === 'Batter');

  // Column 2: Bowling & All-Round unit (All-Rounders + Bowlers)
  const allRounders = currentTeam.playersBought.filter((p) => p.role === 'All-Rounder');
  const bowlers = currentTeam.playersBought.filter(
    (p) => p.role === 'Fast Bowler' || p.role === 'Spin Bowler'
  );

  // Find similar squad alternatives for the slot being swapped
  const getSimilarAlternatives = (slotPlayer: Player): Player[] => {
    const slotGroup = getPositionGroup(slotPlayer.role);
    const othersNotInXI = currentTeam.playersBought.filter((p) => !xiPlayerIds.has(p.id));
    // Respect max 4 overseas rule when swapping an Indian player for an OS player
    const valid = othersNotInXI.filter((cand) => {
      const nextOS =
        overseasInDisplayedXI - (slotPlayer.isOverseas ? 1 : 0) + (cand.isOverseas ? 1 : 0);
      return nextOS <= 4;
    });

    // Prioritize exact same role first, then same position group, then best remaining
    return valid.sort((a, b) => {
      const aExact = a.role === slotPlayer.role ? 2 : getPositionGroup(a.role) === slotGroup ? 1 : 0;
      const bExact = b.role === slotPlayer.role ? 2 : getPositionGroup(b.role) === slotGroup ? 1 : 0;
      if (bExact !== aExact) return bExact - aExact;
      return b.rating - a.rating;
    });
  };

  const handleSwapPlayer = (slotIdx: number, replacementId: string) => {
    const currentIds = displayedXI.map((p) => p.id);
    currentIds[slotIdx] = replacementId;
    setCustomXIByTeam((prev) => ({
      ...prev,
      [currentTeam.id]: currentIds,
    }));
    setSwappingSlotIdx(null);
  };

  const handleResetCustomXI = () => {
    setCustomXIByTeam((prev) => {
      const copy = { ...prev };
      delete copy[currentTeam.id];
      return copy;
    });
    setSwappingSlotIdx(null);
  };

  const hasCustomXI = Boolean(customXIByTeam[currentTeam.id]);

  const ratingTabs: { id: RatingTab; label: string; score: number; color: string }[] = [
    { id: 'batting', label: 'Best Batting', score: activeEntry.ratings.batting, color: 'text-emerald-400' },
    { id: 'bowling', label: 'Best Bowling', score: activeEntry.ratings.bowling, color: 'text-purple-400' },
    { id: 'bestxi', label: 'Best XI', score: activeEntry.ratings.bestxi, color: 'text-amber-400' },
    { id: 'squad', label: 'Best Squad', score: activeEntry.ratings.squad, color: 'text-cyan-400' },
  ];

  const renderSquadPlayerRow = (p: Player) => {
    const inXI = xiPlayerIds.has(p.id);
    return (
      <div
        key={p.id}
        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#18181c] border border-neutral-800/80 text-xs"
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold text-white truncate">{p.name}</span>
          {p.isOverseas && (
            <span className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-purple-500/20 text-purple-400 text-[9px] font-bold shrink-0">
              <Globe className="w-2.5 h-2.5" /> OS
            </span>
          )}
          {inXI && (
            <span className="px-1 py-0.5 rounded bg-amber-400/15 text-amber-400 text-[9px] font-extrabold shrink-0">
              XI
            </span>
          )}
        </div>
        <span className="font-mono font-extrabold text-amber-400 tabular-nums shrink-0 text-[11px]">
          {formatCompactCr(p.soldPrice || p.basePrice)}
        </span>
      </div>
    );
  };

  return (
    <div className="space-y-3.5 pb-6">
      {/* 1. COMPACT 1-TAP 10-TEAM SELECTOR */}
      <div className="bg-[#141417] border border-neutral-800 rounded-xl p-2.5">
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {allTeamMetrics.map(({ team }) => {
            const isActive = team.id === currentTeam.id;
            const isMine = myTeam?.id === team.id;

            return (
              <button
                key={team.id}
                type="button"
                onClick={() => setActiveTeamId(team.id)}
                className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-colors relative touch-manipulation ${
                  isActive
                    ? 'border-[#FACC15] bg-[#FACC15]/15'
                    : 'border-neutral-800/80 bg-[#18181c] hover:border-neutral-700'
                }`}
              >
                {isMine && (
                  <span className="absolute -top-1 -right-1 px-1 rounded bg-[#FACC15] text-black text-[8px] font-black leading-tight">
                    YOU
                  </span>
                )}
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center font-black text-xs"
                  style={{
                    backgroundColor: team.primaryColor,
                    color: team.id === 'csk' ? '#09090b' : '#ffffff',
                  }}
                >
                  {team.logoInitial}
                </span>
                <span className="text-[10px] font-bold text-white leading-tight">
                  {team.shortName}
                </span>
                <span className="text-[9px] font-mono text-neutral-400 tabular-nums leading-tight">
                  {team.playersBought.length}p
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. EXACT REFERENCE PURSE / SPENT / OVERSEAS HEADER + 4 MINIMAL RATING TABS */}
      <div className="bg-[#141417] border border-neutral-800 rounded-xl p-3.5 space-y-3">
        {/* Team Name + Reference Purse / Spent / OS Line */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2.5 border-b border-neutral-800/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center font-black text-sm shrink-0"
              style={{
                backgroundColor: currentTeam.primaryColor,
                color: currentTeam.id === 'csk' ? '#09090b' : '#ffffff',
              }}
            >
              {currentTeam.logoInitial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-extrabold text-white truncate">{currentTeam.name}</h2>
                <span className="text-xs text-neutral-400 flex items-center gap-1">
                  <User className="w-3 h-3 text-amber-400" />
                  {currentTeam.claimedByUserName || 'Unclaimed'}
                </span>
              </div>
              <div className="text-[11px] text-neutral-500 font-mono">
                Squad {currentTeam.playersBought.length}/{MAX_SQUAD_SIZE}
              </div>
            </div>
          </div>

          {/* Exact Reference 3-Metric Spend Bar: OS | Purse | Spent */}
          <div className="flex items-center gap-3.5 flex-wrap text-xs font-mono font-extrabold tabular-nums">
            <span className="text-purple-400">
              OS: {currentTeam.overseasCount}
              <span className="text-neutral-500 font-normal">/{MAX_OVERSEAS}</span>
            </span>
            <span className="text-green-400">
              Purse: {formatCompactCr(currentTeam.remainingPurse)}
            </span>
            <span className="text-amber-400">
              Spent: {formatCompactCr(spent)}
            </span>
          </div>
        </div>

        {/* 4 Minimal Rating Tabs (Best Batting | Best Bowling | Best XI | Best Squad) */}
        <div className="space-y-2">
          <div className="grid grid-cols-4 gap-1.5">
            {ratingTabs.map((tab) => {
              const selected = activeRatingTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (activeRatingTab === tab.id) {
                      setShowCompareDrawer((v) => !v);
                    } else {
                      setActiveRatingTab(tab.id);
                      setShowCompareDrawer(true);
                    }
                  }}
                  className={`px-2 py-2 rounded-xl border text-center transition-colors touch-manipulation ${
                    selected
                      ? 'bg-[#1c1c21] border-[#FACC15]/70'
                      : 'bg-[#101013] border-neutral-800/90 hover:border-neutral-700'
                  }`}
                >
                  <div className="text-[10px] font-bold text-neutral-400 truncate">{tab.label}</div>
                  <div className={`text-lg sm:text-xl font-mono font-black tabular-nums leading-tight mt-0.5 ${tab.color}`}>
                    {tab.score}
                    <span className="text-[10px] text-neutral-600 font-normal">/100</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Toggleable Compact League Comparison Strip for the Active Rating Tab */}
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-neutral-500">
              Tap any rating above to compare all teams on{' '}
              <strong className="text-neutral-300">
                {ratingTabs.find((t) => t.id === activeRatingTab)?.label}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setShowCompareDrawer((v) => !v)}
              className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-0.5"
            >
              <Trophy className="w-3 h-3" />
              <span>{showCompareDrawer ? 'Hide Rankings' : 'Compare Teams'}</span>
              {showCompareDrawer ? (
                <ChevronUp className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          </div>

          {showCompareDrawer && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 pt-1">
              {rankedForTab.map((entry, idx) => {
                const isSelected = entry.team.id === currentTeam.id;
                return (
                  <button
                    key={entry.team.id}
                    type="button"
                    onClick={() => setActiveTeamId(entry.team.id)}
                    className={`px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-1.5 text-xs transition-colors ${
                      isSelected
                        ? 'bg-[#FACC15]/15 border-[#FACC15]/60'
                        : 'bg-[#101013] border-neutral-800 hover:border-neutral-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[10px] font-mono text-neutral-500">#{idx + 1}</span>
                      <span
                        className="w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-black shrink-0"
                        style={{
                          backgroundColor: entry.team.primaryColor,
                          color: entry.team.id === 'csk' ? '#09090b' : '#ffffff',
                        }}
                      >
                        {entry.team.logoInitial}
                      </span>
                      <span className="font-bold text-white truncate">{entry.team.shortName}</span>
                    </div>
                    <span className="font-mono font-extrabold text-amber-400 tabular-nums">
                      {entry.ratings[activeRatingTab]}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 3. CLEAN 3-COLUMN SQUAD & INTERACTIVE BEST XI (Batting | Bowling | Suggested Best XI) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5 items-start">
        {/* COLUMN 1: BATTING (Wicket-Keepers & Batsmen) */}
        <div className="bg-[#141417] border border-neutral-800 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
              Batting ({wicketkeepers.length + batters.length})
            </h3>
            <span className="text-[11px] font-mono font-bold text-emerald-400">
              {activeEntry.ratings.batting}/100
            </span>
          </div>

          {wicketkeepers.length === 0 && batters.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">No batters or keepers bought yet.</p>
          ) : (
            <div className="space-y-3">
              {wicketkeepers.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400/90">
                    WICKET-KEEPER ({wicketkeepers.length})
                  </div>
                  <div className="space-y-1">{wicketkeepers.map(renderSquadPlayerRow)}</div>
                </div>
              )}

              {batters.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400/90">
                    BATSMAN ({batters.length})
                  </div>
                  <div className="space-y-1">{batters.map(renderSquadPlayerRow)}</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* COLUMN 2: BOWLING (All-Rounders & Bowlers) */}
        <div className="bg-[#141417] border border-neutral-800 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-400">
              Bowling &amp; All-Round ({allRounders.length + bowlers.length})
            </h3>
            <span className="text-[11px] font-mono font-bold text-purple-400">
              {activeEntry.ratings.bowling}/100
            </span>
          </div>

          {allRounders.length === 0 && bowlers.length === 0 ? (
            <p className="text-xs text-neutral-500 py-6 text-center">No bowlers or all-rounders bought yet.</p>
          ) : (
            <div className="space-y-3">
              {allRounders.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400/90">
                    ALL-ROUNDER ({allRounders.length})
                  </div>
                  <div className="space-y-1">{allRounders.map(renderSquadPlayerRow)}</div>
                </div>
              )}

              {bowlers.length > 0 && (
                <div className="space-y-1">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400/90">
                    BOWLER ({bowlers.length})
                  </div>
                  <div className="space-y-1">{bowlers.map(renderSquadPlayerRow)}</div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* COLUMN 3: SUGGESTED BEST XI (With 1-Tap Same-Position Swap & Missing Position Hints) */}
        <div className="bg-[#141417] border border-neutral-800 rounded-xl p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2 gap-2">
            <div>
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5" />
                Best XI ({displayedXI.length}/11)
              </h3>
              <p className="text-[10px] text-neutral-500 mt-0.5">
                OS: {overseasInDisplayedXI}/4 · Tap Swap for same-position options
              </p>
            </div>
            {hasCustomXI && (
              <button
                type="button"
                onClick={handleResetCustomXI}
                className="px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-[10px] font-bold text-amber-400 flex items-center gap-1 shrink-0"
              >
                <RotateCcw className="w-2.5 h-2.5" /> Auto XI
              </button>
            )}
          </div>

          {displayedXI.length > 0 ? (
            <div className="space-y-1.5">
              {displayedXI.map((player, idx) => {
                const isSwapping = swappingSlotIdx === idx;
                const alternatives = getSimilarAlternatives(player);

                return (
                  <div key={`${player.id}_${idx}`} className="space-y-1">
                    <div
                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs ${
                        isSwapping
                          ? 'bg-amber-500/10 border-amber-400/60'
                          : 'bg-[#18181c] border-neutral-800/80'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="w-5 font-mono text-[10px] font-bold text-neutral-500 shrink-0">
                          {idx + 1}.
                        </span>
                        <span className="font-bold text-white truncate">{player.name}</span>
                        <span
                          className={`px-1 py-0.5 rounded text-[9px] font-semibold shrink-0 ${getRoleBadgeClasses(
                            player.role
                          )}`}
                        >
                          {player.role === 'Wicketkeeper'
                            ? 'WK'
                            : player.role === 'All-Rounder'
                            ? 'AR'
                            : player.role === 'Fast Bowler'
                            ? 'PACE'
                            : player.role === 'Spin Bowler'
                            ? 'SPIN'
                            : 'BAT'}
                        </span>
                        {player.isOverseas && (
                          <span className="text-[9px] px-1 rounded bg-purple-500/20 text-purple-400 font-bold shrink-0">
                            OS
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-mono text-[11px] font-bold text-green-400 tabular-nums">
                          {formatCompactCr(player.soldPrice || player.basePrice)}
                        </span>
                        {alternatives.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSwappingSlotIdx(isSwapping ? null : idx)}
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-0.5 transition-colors ${
                              isSwapping
                                ? 'bg-amber-400 text-black'
                                : 'bg-neutral-800 hover:bg-neutral-700 text-neutral-300'
                            }`}
                            title="Swap with a similar player from your squad"
                          >
                            <ArrowLeftRight className="w-2.5 h-2.5" />
                            <span>Swap</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Same-Position Similar Player Picker */}
                    {isSwapping && (
                      <div className="ml-5 p-2 rounded-lg bg-[#0d0d10] border border-amber-500/30 space-y-1">
                        <div className="text-[10px] font-bold text-amber-400">
                          Similar players in squad ({player.role}):
                        </div>
                        {alternatives.slice(0, 5).map((alt) => (
                          <button
                            key={alt.id}
                            type="button"
                            onClick={() => handleSwapPlayer(idx, alt.id)}
                            className="w-full flex items-center justify-between gap-2 px-2 py-1 rounded bg-[#18181c] hover:bg-amber-400/15 border border-neutral-800 hover:border-amber-400/50 text-left text-[11px] transition-colors"
                          >
                            <span className="font-semibold text-white truncate">
                              {alt.name}{' '}
                              <span className="text-[10px] text-neutral-400 font-normal">
                                · {alt.role}
                                {alt.isOverseas ? ' · OS' : ''}
                              </span>
                            </span>
                            <span className="font-mono text-[10px] text-amber-400 shrink-0">
                              Pick
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-6 text-center text-xs text-neutral-500">
              Buy players in the auction to auto-build {currentTeam.shortName}&apos;s Best XI.
            </div>
          )}

          {/* Suggested Positions to Add to Complete Best XI */}
          {suggestedAdditions.length > 0 && (
            <div className="pt-2.5 border-t border-neutral-800 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-cyan-400 flex items-center gap-1">
                <PlusCircle className="w-3 h-3" /> Suggested Positions to Add
              </div>
              <div className="flex flex-wrap gap-1.5">
                {suggestedAdditions.map((tip, i) => (
                  <span
                    key={i}
                    className="px-2 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-[11px] font-semibold text-cyan-300"
                  >
                    {tip}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
