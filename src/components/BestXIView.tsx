import React, { useState, useEffect, useMemo, useRef } from 'react';
import { PitchCondition, Player, Team } from '../types/auction';
import { calculateBestXI } from '../utils/bestXiCalculator';
import {
  Shield,
  AlertTriangle,
  CheckCircle,
  Globe,
  Flame,
  Users,
  User,
  ArrowUpRight,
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

const MIN_SQUAD_SIZE = 18;
const MAX_SQUAD_SIZE = 25;
const MAX_OVERSEAS = 8;

export const BestXIView: React.FC<BestXIViewProps> = ({
  myTeam,
  inspectedTeamId,
  teams,
}) => {
  const [pitch, setPitch] = useState<PitchCondition>('flat');
  const [activeTeamId, setActiveTeamId] = useState<string>(
    inspectedTeamId || myTeam?.id || teams[0]?.id || 'mi'
  );
  const topSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (inspectedTeamId) {
      setActiveTeamId(inspectedTeamId);
    } else if (myTeam) {
      setActiveTeamId(myTeam.id);
    }
  }, [inspectedTeamId, myTeam]);

  // Pre-compute Best XI results for all 10 teams so switching and comparing is instant
  const allTeamResults = useMemo(() => {
    return teams.map((team) => ({
      team,
      result: calculateBestXI(team, pitch),
    }));
  }, [teams, pitch]);

  const activeEntry =
    allTeamResults.find((entry) => entry.team.id === activeTeamId) || allTeamResults[0];
  const currentTeam = activeEntry?.team;
  const bestXIResult = activeEntry?.result;

  const otherTeamEntries = useMemo(() => {
    return allTeamResults.filter((entry) => entry.team.id !== currentTeam?.id);
  }, [allTeamResults, currentTeam]);

  const handleSelectTeamToInspect = (teamId: string, scrollTop = false) => {
    setActiveTeamId(teamId);
    if (scrollTop) {
      topSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const formatMoney = (lakhs: number): string => {
    if (lakhs >= 100) return `₹${(lakhs / 100).toFixed(2)} Cr`;
    return `₹${lakhs} L`;
  };

  if (!currentTeam || !bestXIResult) return null;

  const benchExcludingImpact = bestXIResult.bench.filter(
    (p) => p.id !== bestXIResult.impactPlayer?.id
  );

  return (
    <div ref={topSectionRef} className="space-y-6 pb-8">
      {/* =================================================================== */}
      {/* 1-TAP TEAM SWITCHER BAR (No clumsy dropdown!)                        */}
      {/* =================================================================== */}
      <div className="bg-[#141414] border border-neutral-800 rounded-xl p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-bold text-neutral-300 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-amber-400" />
            Tap any franchise to view ratings &amp; Best XI
          </span>

          {/* Pitch Condition Selector */}
          <div className="flex items-center bg-[#0b0b0d] p-0.5 rounded-lg border border-neutral-800">
            {(
              [
                { id: 'flat', label: 'Flat' },
                { id: 'spin', label: 'Spin' },
                { id: 'green', label: 'Pace' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPitch(p.id)}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
                  pitch === p.id
                    ? 'bg-[#FACC15] text-black'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* 5-Column Quick-Tap Franchise Buttons */}
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {allTeamResults.map(({ team, result }) => {
            const isActive = team.id === currentTeam.id;
            const isMine = myTeam?.id === team.id;

            return (
              <button
                key={team.id}
                type="button"
                onClick={() => handleSelectTeamToInspect(team.id, false)}
                className={`p-1.5 rounded-xl border flex flex-col items-center gap-0.5 transition-all relative ${
                  isActive
                    ? 'border-[#FACC15] bg-[#FACC15]/15 ring-1 ring-[#FACC15]'
                    : 'border-neutral-800/80 bg-[#18181b] hover:border-neutral-700 hover:bg-neutral-800/80'
                }`}
              >
                {isMine && (
                  <span className="absolute -top-1 -right-1 px-1 rounded bg-[#FACC15] text-black text-[8px] font-black leading-tight">
                    YOU
                  </span>
                )}
                <span
                  className="w-7 h-7 rounded-full flex items-center justify-center font-black text-xs shadow-sm"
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
                <span className="text-[9px] font-mono text-amber-400 tabular-nums leading-tight">
                  {result.ratings.overall > 0 ? `${result.ratings.overall} XI` : `${team.playersBought.length}p`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* UPPER SECTION: SELECTED TEAM RATINGS, BEST XI & BENCH               */}
      {/* =================================================================== */}
      <section className="space-y-4">
        {/* Selected Franchise Identity Strip */}
        <div className="bg-[#141414] border border-neutral-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-12 h-12 rounded-full flex items-center justify-center font-black text-lg shadow-lg shrink-0"
              style={{
                backgroundColor: currentTeam.primaryColor,
                color: currentTeam.id === 'csk' ? '#09090b' : '#ffffff',
              }}
            >
              {currentTeam.logoInitial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-white truncate">
                  {currentTeam.name}
                </h2>
                {myTeam?.id === currentTeam.id && (
                  <span className="text-[10px] bg-amber-400/20 text-amber-400 border border-amber-400/40 px-2 py-0.5 rounded font-bold">
                    YOUR TEAM
                  </span>
                )}
              </div>
              <div className="text-xs text-neutral-400 flex items-center gap-2 mt-0.5 flex-wrap">
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3 text-amber-400" />
                  <strong className="text-neutral-200">
                    {currentTeam.claimedByUserName || 'Unclaimed'}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Purse:{' '}
                  <strong className="text-green-400 font-mono">
                    {formatMoney(currentTeam.remainingPurse)}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Spent:{' '}
                  <strong className="text-amber-400 font-mono">
                    {formatMoney(Math.max(0, currentTeam.totalPurse - currentTeam.remainingPurse))}
                  </strong>
                </span>
                <span>·</span>
                <span>
                  Squad:{' '}
                  <strong className="text-white font-mono">
                    {currentTeam.playersBought.length}/{MAX_SQUAD_SIZE}
                  </strong>{' '}
                  <span className="text-[10px] text-neutral-500">(Min {MIN_SQUAD_SIZE})</span>
                </span>
                <span>·</span>
                <span>
                  OS:{' '}
                  <strong className="text-purple-400 font-mono">
                    {currentTeam.overseasCount}/{MAX_OVERSEAS}
                  </strong>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 5-Metric Team Rating Cards (Overall, Batting, Bowling, Powerplay, Death) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          <div className="bg-[#141414] border border-amber-500/30 rounded-xl p-3.5 text-center">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Overall Best XI
            </span>
            <span className="text-3xl font-mono font-black text-amber-400 block mt-1 tabular-nums">
              {bestXIResult.ratings.overall}
              <span className="text-sm text-neutral-500 font-semibold">/100</span>
            </span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">
              {bestXIResult.playingXI.length}/11 picked
            </span>
          </div>

          <div className="bg-[#141414] border border-neutral-800 rounded-xl p-3.5 text-center">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Batting Rating
            </span>
            <span className="text-2xl font-mono font-bold text-emerald-400 block mt-1 tabular-nums">
              {bestXIResult.ratings.battingDepth}
              <span className="text-xs text-neutral-500">/100</span>
            </span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">
              Depth through #8
            </span>
          </div>

          <div className="bg-[#141414] border border-neutral-800 rounded-xl p-3.5 text-center">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Bowling Rating
            </span>
            <span className="text-2xl font-mono font-bold text-purple-400 block mt-1 tabular-nums">
              {bestXIResult.ratings.bowlingVariety}
              <span className="text-xs text-neutral-500">/100</span>
            </span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">
              Pace + Spin mix
            </span>
          </div>

          <div className="bg-[#141414] border border-neutral-800 rounded-xl p-3.5 text-center">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Powerplay (1-6)
            </span>
            <span className="text-2xl font-mono font-bold text-cyan-400 block mt-1 tabular-nums">
              {bestXIResult.ratings.powerplay}
              <span className="text-xs text-neutral-500">/100</span>
            </span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">
              Early overs strike
            </span>
          </div>

          <div className="bg-[#141414] border border-neutral-800 rounded-xl p-3.5 text-center col-span-2 sm:col-span-1">
            <span className="text-[10px] font-bold text-neutral-400 uppercase tracking-wider block">
              Death (16-20)
            </span>
            <span className="text-2xl font-mono font-bold text-rose-400 block mt-1 tabular-nums">
              {bestXIResult.ratings.deathOvers}
              <span className="text-xs text-neutral-500">/100</span>
            </span>
            <span className="text-[10px] text-neutral-500 block mt-0.5">
              Clutch execution
            </span>
          </div>
        </div>

        {/* Best XI Lineup + Bench & Strengths/Gaps */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left (7 cols): Best XI Lineup + Impact Player */}
          <div className="lg:col-span-7 bg-[#141414] border border-neutral-800 rounded-xl p-4">
            <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5 mb-3 gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-white flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-amber-400" />
                  Best XI Lineup ({pitch.toUpperCase()})
                </h3>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  Max 4 overseas · balanced batting, keeper &amp; bowling attack
                </p>
              </div>
              <span className="text-xs font-mono font-semibold text-neutral-400 shrink-0">
                OS in XI:{' '}
                <strong className="text-purple-400">
                  {bestXIResult.squadSummary.overseasInXI}/4
                </strong>
              </span>
            </div>

            {bestXIResult.playingXI.length > 0 ? (
              <div className="space-y-1.5">
                {bestXIResult.playingXI.map((player, idx) => (
                  <div
                    key={player.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#0d0d0f] border border-neutral-800/80 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-5 font-mono text-neutral-500 font-bold text-[11px] shrink-0">
                        #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span className="font-bold text-white text-sm truncate">
                          {player.name}
                        </span>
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

                    <span className="text-xs font-mono font-bold text-green-400 tabular-nums shrink-0 ml-2">
                      {formatMoney(player.soldPrice || player.basePrice)}
                    </span>
                  </div>
                ))}

                {bestXIResult.impactPlayer && (
                  <div className="mt-3 pt-2.5 border-t border-neutral-800">
                    <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                      <Flame className="w-3.5 h-3.5" /> Impact Player
                    </span>
                    <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-cyan-950/20 border border-cyan-800/50 text-xs">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-white text-sm">
                          {bestXIResult.impactPlayer.name}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${getRoleBadgeClasses(
                            bestXIResult.impactPlayer.role
                          )}`}
                        >
                          {bestXIResult.impactPlayer.role}
                        </span>
                      </div>
                      <span className="text-xs font-mono font-bold text-green-400 tabular-nums">
                        {formatMoney(
                          bestXIResult.impactPlayer.soldPrice ||
                            bestXIResult.impactPlayer.basePrice
                        )}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="py-10 text-center text-neutral-500 text-xs space-y-1.5">
                <Shield className="w-8 h-8 text-neutral-700 mx-auto" />
                <p className="text-sm font-semibold text-white">No Players Purchased Yet</p>
                <p className="text-xs text-neutral-400 max-w-xs mx-auto">
                  Buy players in the Live Auction to build {currentTeam.shortName}&apos;s Best XI.
                </p>
              </div>
            )}
          </div>

          {/* Right (5 cols): Bench Players + Strengths & Gaps */}
          <div className="lg:col-span-5 space-y-4">
            {/* Bench / Reserve Players in this Team */}
            <div className="bg-[#141414] border border-neutral-800 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Bench &amp; Reserves ({benchExcludingImpact.length})
                </h4>
                <span className="text-[10px] font-mono text-neutral-500">
                  Total Squad: {currentTeam.playersBought.length}/{MAX_SQUAD_SIZE}
                </span>
              </div>
              {benchExcludingImpact.length > 0 ? (
                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                  {benchExcludingImpact.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#0d0d0f] border border-neutral-800/80 text-xs"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold text-neutral-200 truncate">{p.name}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-medium shrink-0 ${getRoleBadgeClasses(
                            p.role
                          )}`}
                        >
                          {p.role}
                        </span>
                        {p.isOverseas && (
                          <span className="text-[9px] px-1 rounded bg-purple-500/20 text-purple-400 shrink-0">
                            OS
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-green-400 shrink-0 ml-2">
                        {formatMoney(p.soldPrice || p.basePrice)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-500 py-3 text-center">
                  No extra bench players yet.
                </p>
              )}
            </div>

            {/* Strengths */}
            <div className="bg-[#141414] border border-neutral-800 rounded-xl p-4">
              <h4 className="text-xs font-bold text-emerald-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <CheckCircle className="w-3.5 h-3.5" /> Strengths
              </h4>
              <ul className="space-y-1.5 text-xs text-neutral-300">
                {bestXIResult.strengths.map((s, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-emerald-400">✓</span>
                    <span>{s}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Gaps */}
            <div className="bg-[#141414] border border-neutral-800 rounded-xl p-4">
              <h4 className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Squad Gaps
              </h4>
              <ul className="space-y-1.5 text-xs text-neutral-300">
                {bestXIResult.gaps.length > 0 ? (
                  bestXIResult.gaps.map((g, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-rose-400">•</span>
                      <span>{g}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-emerald-400 text-xs">Balanced squad — no major gaps!</li>
                )}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================== */}
      {/* LOWER SECTION: ALL REMAINING TEAMS (Scores, Ratings & Bought Squads) */}
      {/* =================================================================== */}
      <section className="space-y-3 pt-2 border-t border-neutral-800/80">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              Remaining Teams ({otherTeamEntries.length})
            </h3>
            <p className="text-xs text-neutral-400 mt-0.5">
              Compare every other franchise&apos;s ratings, purse, and players at a glance — tap any card to open its full Best XI above.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {otherTeamEntries.map(({ team, result }) => {
            const isMine = myTeam?.id === team.id;

            return (
              <div
                key={team.id}
                onClick={() => handleSelectTeamToInspect(team.id, true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectTeamToInspect(team.id, true);
                  }
                }}
                className="bg-[#141414] hover:bg-[#19191d] border border-neutral-800 hover:border-amber-400/50 rounded-xl p-4 transition-all cursor-pointer flex flex-col justify-between gap-3"
              >
                {/* Team Card Header */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-full flex items-center justify-center font-black text-sm shrink-0 shadow-sm"
                      style={{
                        backgroundColor: team.primaryColor,
                        color: team.id === 'csk' ? '#09090b' : '#ffffff',
                      }}
                    >
                      {team.logoInitial}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-white truncate">
                          {team.name}
                        </span>
                        {isMine && (
                          <span className="px-1 py-0.5 rounded bg-amber-400/20 text-amber-400 text-[8px] font-black shrink-0">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-neutral-400 truncate">
                        {team.claimedByUserName || 'Unclaimed'} ·{' '}
                        <span className="font-mono text-green-400 font-semibold">
                          {formatMoney(team.remainingPurse)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-lg font-mono font-black text-amber-400 leading-none tabular-nums">
                      {result.ratings.overall}
                    </div>
                    <div className="text-[9px] text-neutral-500 uppercase font-bold mt-0.5">
                      XI Score
                    </div>
                  </div>
                </div>

                {/* Compact Rating Breakdown Strip */}
                <div className="grid grid-cols-4 gap-1.5 text-center">
                  <div className="bg-[#0d0d0f] border border-neutral-800/80 rounded-lg py-1 px-1">
                    <div className="text-[9px] text-neutral-500 uppercase">Bat</div>
                    <div className="text-xs font-mono font-bold text-emerald-400 tabular-nums">
                      {result.ratings.battingDepth}
                    </div>
                  </div>
                  <div className="bg-[#0d0d0f] border border-neutral-800/80 rounded-lg py-1 px-1">
                    <div className="text-[9px] text-neutral-500 uppercase">Bowl</div>
                    <div className="text-xs font-mono font-bold text-purple-400 tabular-nums">
                      {result.ratings.bowlingVariety}
                    </div>
                  </div>
                  <div className="bg-[#0d0d0f] border border-neutral-800/80 rounded-lg py-1 px-1">
                    <div className="text-[9px] text-neutral-500 uppercase">PP</div>
                    <div className="text-xs font-mono font-bold text-cyan-400 tabular-nums">
                      {result.ratings.powerplay}
                    </div>
                  </div>
                  <div className="bg-[#0d0d0f] border border-neutral-800/80 rounded-lg py-1 px-1">
                    <div className="text-[9px] text-neutral-500 uppercase">Death</div>
                    <div className="text-xs font-mono font-bold text-rose-400 tabular-nums">
                      {result.ratings.deathOvers}
                    </div>
                  </div>
                </div>

                {/* Bought Players Preview (Name & Price only — NO stats/OVR) */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] text-neutral-500 font-mono">
                    <span>
                      Squad {team.playersBought.length}/{MAX_SQUAD_SIZE} (Min {MIN_SQUAD_SIZE})
                    </span>
                    <span className="text-purple-400">
                      OS {team.overseasCount}/{MAX_OVERSEAS}
                    </span>
                  </div>

                  {team.playersBought.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {team.playersBought.slice(0, 6).map((p) => (
                        <span
                          key={p.id}
                          className="px-1.5 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-[10px] text-neutral-200 truncate max-w-[130px]"
                        >
                          {p.name}
                        </span>
                      ))}
                      {team.playersBought.length > 6 && (
                        <span className="px-1.5 py-0.5 rounded bg-neutral-800 text-[10px] text-amber-400 font-semibold">
                          +{team.playersBought.length - 6} more
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="text-[11px] text-neutral-500 italic">No players purchased yet</p>
                  )}
                </div>

                <div className="pt-2 border-t border-neutral-800/70 flex items-center justify-end">
                  <span className="text-[11px] font-bold text-amber-400 flex items-center gap-1">
                    View Full XI &amp; Squad <ArrowUpRight className="w-3 h-3" />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
