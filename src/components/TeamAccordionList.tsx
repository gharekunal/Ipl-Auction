import React, { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, Globe, Shield, ArrowUpRight } from 'lucide-react';
import { Player, RoomUser, Team } from '../types/auction';

interface TeamAccordionListProps {
  teams: Team[];
  connectedUsers: RoomUser[];
  hostUserId: string;
  myTeamId: string | null;
  currentBidderTeamId: string | null;
  onInspectBestXI?: (teamId: string) => void;
}

function formatCompactCr(lakhs: number): string {
  if (lakhs >= 100) {
    const cr = lakhs / 100;
    const rounded = Number(cr.toFixed(2));
    return `${rounded % 1 === 0 ? rounded.toFixed(1) : rounded} Cr`;
  }
  return `${lakhs} L`;
}

function groupPlayersByRole(players: Player[]) {
  const keepers: Player[] = [];
  const batters: Player[] = [];
  const allRounders: Player[] = [];
  const bowlers: Player[] = [];

  for (const p of players) {
    if (p.role === 'Wicketkeeper') keepers.push(p);
    else if (p.role === 'Batter') batters.push(p);
    else if (p.role === 'All-Rounder') allRounders.push(p);
    else bowlers.push(p);
  }

  return [
    { label: 'WICKET-KEEPER', players: keepers },
    { label: 'BATSMAN', players: batters },
    { label: 'ALL-ROUNDER', players: allRounders },
    { label: 'BOWLER', players: bowlers },
  ].filter((g) => g.players.length > 0);
}

export const TeamAccordionList: React.FC<TeamAccordionListProps> = ({
  teams,
  connectedUsers,
  hostUserId,
  myTeamId,
  currentBidderTeamId,
  onInspectBestXI,
}) => {
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(myTeamId);
  const [showUnclaimed, setShowUnclaimed] = useState(false);

  const { activeTeams, unclaimedTeams } = useMemo(() => {
    const claimed: Team[] = [];
    const unclaimed: Team[] = [];

    for (const t of teams) {
      const isHumanOnline = Boolean(
        t.claimedByUserId && connectedUsers.some((u) => u.userId === t.claimedByUserId)
      );
      const hasPlayers = t.playersBought.length > 0;
      if (isHumanOnline || t.claimedByUserName || hasPlayers) {
        claimed.push(t);
      } else {
        unclaimed.push(t);
      }
    }

    // Sort: Host first, then Your Team, then others
    claimed.sort((a, b) => {
      if (a.claimedByUserId === hostUserId) return -1;
      if (b.claimedByUserId === hostUserId) return 1;
      if (a.id === myTeamId) return -1;
      if (b.id === myTeamId) return 1;
      return b.playersBought.length - a.playersBought.length;
    });

    return { activeTeams: claimed, unclaimedTeams: unclaimed };
  }, [teams, connectedUsers, hostUserId, myTeamId]);

  const toggleTeam = (teamId: string) => {
    setExpandedTeamId((prev) => (prev === teamId ? null : teamId));
  };

  const renderTeamRow = (team: Team) => {
    const isExpanded = expandedTeamId === team.id;
    const isOnline = Boolean(
      team.claimedByUserId && connectedUsers.some((u) => u.userId === team.claimedByUserId)
    );
    const isHostTeam = Boolean(team.claimedByUserId && team.claimedByUserId === hostUserId);
    const isMyTeam = team.id === myTeamId;
    const isHighestBidder = team.id === currentBidderTeamId;
    const spent = Math.max(0, team.totalPurse - team.remainingPurse);
    const grouped = groupPlayersByRole(team.playersBought);

    return (
      <div
        key={team.id}
        className={`rounded-xl border transition-all overflow-hidden ${
          isHighestBidder
            ? 'bg-[#18181c] border-amber-400/70'
            : isExpanded
            ? 'bg-[#161619] border-neutral-700'
            : 'bg-[#141417] border-neutral-800/90 hover:border-neutral-700/80'
        }`}
      >
        {/* Exact Reference Collapsed Header Row */}
        <button
          type="button"
          onClick={() => toggleTeam(team.id)}
          className="w-full px-3.5 py-3 flex items-center justify-between gap-2 text-left"
        >
          <div className="min-w-0 space-y-1">
            {/* Row 1: Online dot + Manager Name + HOST / YOU / BID badges */}
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isOnline ? 'bg-green-400' : 'bg-neutral-600'
                }`}
              />
              <span className="text-sm font-bold text-white truncate">
                {team.claimedByUserName || team.city}
              </span>
              {isHostTeam && (
                <span className="px-1.5 py-0.5 rounded bg-neutral-800 border border-neutral-700 text-[9px] font-extrabold text-neutral-300 tracking-wider uppercase">
                  HOST
                </span>
              )}
              {isMyTeam && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-400/40 text-[9px] font-extrabold text-amber-400 tracking-wider uppercase">
                  YOU
                </span>
              )}
              {isHighestBidder && (
                <span className="px-1.5 py-0.5 rounded bg-amber-400 text-black text-[9px] font-black tracking-wider uppercase">
                  BIDDING
                </span>
              )}
            </div>

            {/* Row 2: Colored mini initial square + City + Player count + Purse quick peek */}
            <div className="flex items-center gap-2 text-xs text-neutral-400 pl-4 flex-wrap">
              <span
                className="w-4 h-4 rounded-[4px] flex items-center justify-center text-[9px] font-black shrink-0"
                style={{
                  backgroundColor: team.primaryColor,
                  color: team.id === 'csk' ? '#09090b' : '#ffffff',
                }}
              >
                {team.logoInitial}
              </span>
              <span className="font-semibold text-neutral-200">{team.city}</span>
              <span className="text-neutral-600">·</span>
              <span className="font-mono text-[11px] text-neutral-400">
                {team.playersBought.length} players
              </span>
              <span className="text-neutral-600">·</span>
              <span className="font-mono text-[11px] text-green-400 font-semibold tabular-nums">
                {formatCompactCr(team.remainingPurse)}
              </span>
            </div>
          </div>

          <div className="text-neutral-500 shrink-0 pl-1">
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </div>
        </button>

        {/* Exact Reference Expanded Body: OS | Purse | Spent + Role-Grouped Players */}
        {isExpanded && (
          <div className="px-3.5 pb-3.5 pt-2 border-t border-neutral-800/90 space-y-3 bg-[#111114]">
            {/* EXACT 3-STAT SUMMARY BAR (OS: X | Purse: X Cr | Spent: X Cr) */}
            <div className="flex items-center justify-between gap-2 flex-wrap text-xs font-bold py-1">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-purple-400 font-mono tabular-nums">
                  OS: {team.overseasCount}
                  <span className="text-neutral-500 font-normal">/8</span>
                </span>
                <span className="text-green-400 font-mono tabular-nums">
                  Purse: {formatCompactCr(team.remainingPurse)}
                </span>
              </div>
              <span className="text-amber-400 font-mono tabular-nums">
                Spent: {formatCompactCr(spent)}
              </span>
            </div>

            {/* Squad Count Progress Info (Min 18 / Max 25) */}
            <div className="flex items-center justify-between text-[11px] text-neutral-400 pb-1 border-b border-neutral-800/70">
              <span>
                Squad:{' '}
                <strong className="text-white font-mono">
                  {team.playersBought.length}/25
                </strong>{' '}
                <span className="text-neutral-500">(Min 18)</span>
              </span>
              {onInspectBestXI && (
                <button
                  type="button"
                  onClick={() => onInspectBestXI(team.id)}
                  className="text-amber-400 hover:text-amber-300 font-bold flex items-center gap-0.5 transition-colors"
                >
                  Best XI <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Role-Grouped Purchased Players (Exact Reference Layout) */}
            {grouped.length > 0 ? (
              <div className="space-y-3">
                {grouped.map((group) => (
                  <div key={group.label} className="space-y-1.5">
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-400/90">
                      {group.label} ({group.players.length})
                    </div>
                    <div className="space-y-1">
                      {group.players.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#18181c] border border-neutral-800/70"
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-bold text-white truncate">
                              {p.name}
                            </span>
                            {p.isOverseas && (
                              <span
                                className="inline-flex items-center gap-0.5 px-1 py-0.5 rounded bg-purple-500/20 text-purple-400 text-[9px] font-bold shrink-0"
                                title="Overseas Player"
                              >
                                <Globe className="w-2.5 h-2.5" /> OS
                              </span>
                            )}
                          </div>
                          <span className="text-xs font-mono font-extrabold text-amber-400 tabular-nums shrink-0">
                            {formatCompactCr(p.soldPrice || p.basePrice)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-5 text-center text-xs text-neutral-500 flex flex-col items-center gap-1">
                <Shield className="w-5 h-5 text-neutral-700" />
                <span>No players purchased yet</span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
      {activeTeams.map(renderTeamRow)}

      {unclaimedTeams.length > 0 && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => setShowUnclaimed((v) => !v)}
            className="w-full py-2 px-3 rounded-lg bg-neutral-900/70 hover:bg-neutral-800/80 border border-neutral-800/80 text-[11px] font-semibold text-neutral-400 flex items-center justify-between transition-colors"
          >
            <span>Unclaimed Franchises ({unclaimedTeams.length})</span>
            {showUnclaimed ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showUnclaimed && (
            <div className="mt-2 space-y-2 opacity-75">
              {unclaimedTeams.map(renderTeamRow)}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
