import React, { useState, useMemo } from 'react';
import { X, Globe, Users, Gavel, TrendingUp, FastForward, RotateCcw, Search } from 'lucide-react';
import { Player, Team } from '../types/auction';
import { AUCTION_SETS } from '../data/players';
import { formatMoney } from './AuctionStage';

interface PlayersListModalProps {
  isOpen: boolean;
  onClose: () => void;
  players: Player[];
  teams: Team[];
  activePlayer: Player | null;
  skippedSets: string[];
  onToggleSkipQueueSet: (setName: string) => void;
  onSelectNextPlayer?: (playerId: string) => void;
}

type ModalTab = 'upcoming' | 'sold' | 'unsold' | 'stats';

export function getRoleBadgeClasses(role: Player['role']): string {
  switch (role) {
    case 'Batter':
      return 'bg-blue-500/20 text-blue-400';
    case 'Fast Bowler':
    case 'Spin Bowler':
      return 'bg-red-500/20 text-red-400';
    case 'All-Rounder':
      return 'bg-amber-500/20 text-amber-400';
    case 'Wicketkeeper':
      return 'bg-emerald-500/20 text-emerald-400';
    default:
      return 'bg-neutral-700 text-neutral-300';
  }
}

export const PlayersListModal: React.FC<PlayersListModalProps> = ({
  isOpen,
  onClose,
  players,
  teams,
  activePlayer,
  skippedSets,
  onToggleSkipQueueSet,
  onSelectNextPlayer,
}) => {
  const [tab, setTab] = useState<ModalTab>('upcoming');
  const [search, setSearch] = useState('');
  const [visibleSetCount, setVisibleSetCount] = useState(12);

  const upcomingPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players.filter(
      (p) =>
        (p.status === 'upcoming' || p.status === 'bidding' || p.status === 'skipped') &&
        (!q ||
          p.name.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q) ||
          p.country.toLowerCase().includes(q) ||
          p.auctionSet.toLowerCase().includes(q))
    );
  }, [players, search]);

  const upcomingSetsWithPlayers = useMemo(() => {
    const grouped = new Map<string, Player[]>();
    for (const p of upcomingPlayers) {
      const list = grouped.get(p.auctionSet);
      if (list) list.push(p);
      else grouped.set(p.auctionSet, [p]);
    }
    return AUCTION_SETS.filter((setName) => grouped.has(setName)).map((setName) => ({
      setName,
      players: grouped.get(setName)!,
    }));
  }, [upcomingPlayers]);

  const soldPlayers = useMemo(
    () =>
      players
        .filter(
          (p) =>
            p.status === 'sold' &&
            (!search || p.name.toLowerCase().includes(search.toLowerCase()))
        )
        .sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0)),
    [players, search]
  );

  const unsoldPlayers = useMemo(
    () =>
      players.filter(
        (p) =>
          p.status === 'unsold' &&
          (!search || p.name.toLowerCase().includes(search.toLowerCase()))
      ),
    [players, search]
  );

  const mostExpensive = useMemo(() => soldPlayers.slice(0, 6), [soldPlayers]);

  const teamSpending = useMemo(
    () =>
      [...teams]
        .map((t) => ({
          team: t,
          spent: t.totalPurse - t.remainingPurse,
          pct: Math.round(((t.totalPurse - t.remainingPurse) / t.totalPurse) * 100),
        }))
        .sort((a, b) => b.spent - a.spent),
    [teams]
  );

  if (!isOpen) return null;

  const displayedSets = search.trim()
    ? upcomingSetsWithPlayers
    : upcomingSetsWithPlayers.slice(0, visibleSetCount);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="bg-neutral-900 border border-neutral-700 rounded-2xl max-w-2xl w-full max-h-[82vh] overflow-hidden shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 py-3 border-b border-neutral-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-bold text-white">Players List ({players.length})</h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player or set..."
                className="w-40 sm:w-52 bg-neutral-950 border border-neutral-800 rounded-lg pl-7 pr-2.5 py-1 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500"
              />
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition-colors"
              aria-label="Close Players List"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* PlayAuctionGame 4-Tab Bar */}
        <div className="flex gap-1 p-1.5 border-b border-neutral-800 bg-neutral-950/60 shrink-0">
          <button
            onClick={() => setTab('upcoming')}
            className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
              tab === 'upcoming'
                ? 'bg-amber-500/20 text-amber-400'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
            }`}
          >
            Upcoming ({players.filter((p) => p.status === 'upcoming' || p.status === 'bidding').length})
          </button>
          <button
            onClick={() => setTab('sold')}
            className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
              tab === 'sold'
                ? 'bg-green-500/20 text-green-400'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
            }`}
          >
            Sold ({players.filter((p) => p.status === 'sold').length})
          </button>
          <button
            onClick={() => setTab('unsold')}
            className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold transition-all whitespace-nowrap ${
              tab === 'unsold'
                ? 'bg-red-500/20 text-red-400'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
            }`}
          >
            Unsold ({players.filter((p) => p.status === 'unsold').length})
          </button>
          <button
            onClick={() => setTab('stats')}
            className={`flex-1 py-1.5 px-2 rounded-md text-xs font-semibold transition-all whitespace-nowrap flex items-center justify-center gap-1 ${
              tab === 'stats'
                ? 'bg-amber-500/20 text-amber-400'
                : 'text-neutral-400 hover:text-white hover:bg-neutral-800/50'
            }`}
          >
            <TrendingUp className="w-3 h-3" /> Stats
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
          {tab === 'upcoming' && (
            <>
              {displayedSets.map(({ setName, players: setPlayers }) => {
                const isSkipped = skippedSets.includes(setName);
                const isActiveSet = activePlayer?.auctionSet === setName;

                return (
                  <div key={setName} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 px-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-bold text-neutral-200">{setName}</h3>
                        {isActiveSet && (
                          <span className="px-1.5 py-0.5 rounded bg-green-500/20 text-green-400 text-[10px] font-bold">
                            LIVE SET
                          </span>
                        )}
                        {isSkipped && (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-400 text-[10px] font-bold">
                            SKIPPED
                          </span>
                        )}
                      </div>

                      <button
                        onClick={() => onToggleSkipQueueSet(setName)}
                        className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                          isSkipped
                            ? 'bg-amber-500/20 text-amber-400 hover:bg-amber-500/30'
                            : 'bg-neutral-800 hover:bg-red-500/20 text-neutral-300 hover:text-red-300'
                        }`}
                      >
                        {isSkipped ? (
                          <>
                            <RotateCcw className="w-3 h-3" /> Restore Set
                          </>
                        ) : (
                          <>
                            <FastForward className="w-3 h-3" /> Skip Set
                          </>
                        )}
                      </button>
                    </div>

                    <div className={`space-y-1.5 ${isSkipped ? 'opacity-50' : ''}`}>
                      {setPlayers.map((p) => (
                        <div
                          key={p.id}
                          className={`flex items-center gap-3 p-2.5 rounded-xl bg-neutral-800/50 border ${
                            p.status === 'bidding'
                              ? 'border-amber-500/50 bg-amber-500/5'
                              : 'border-neutral-700/50'
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="font-semibold text-sm truncate text-white">{p.name}</p>
                              {p.status === 'bidding' && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 text-[9px] font-bold">
                                  ON STAGE
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className={`px-1.5 py-0.5 ${getRoleBadgeClasses(p.role)} text-[10px] font-medium rounded`}>
                                {p.role}
                              </span>
                              {p.isOverseas && (
                                <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-purple-500/20 text-purple-400 text-[10px] font-medium rounded">
                                  <Globe className="w-2.5 h-2.5" /> OS
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="text-right shrink-0 flex items-center gap-2">
                            <div>
                              <p className="text-xs font-mono font-bold text-white tabular-nums">
                                {formatMoney(p.basePrice)}
                              </p>
                              <p className="text-[10px] text-neutral-500">Base</p>
                            </div>
                            {p.status === 'upcoming' && onSelectNextPlayer && (
                              <button
                                onClick={() => {
                                  onSelectNextPlayer(p.id);
                                  onClose();
                                }}
                                className="px-2 py-1 bg-neutral-700 hover:bg-amber-500 hover:text-black text-neutral-200 text-[10px] font-semibold rounded transition-colors"
                              >
                                Next
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}

              {!search.trim() && upcomingSetsWithPlayers.length > visibleSetCount && (
                <div className="pt-2 flex justify-center gap-2">
                  <button
                    onClick={() => setVisibleSetCount((c) => c + 15)}
                    className="px-3.5 py-2 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-white transition-colors"
                  >
                    Load More Sets ({displayedSets.length}/{upcomingSetsWithPlayers.length})
                  </button>
                  <button
                    onClick={() => setVisibleSetCount(upcomingSetsWithPlayers.length)}
                    className="px-3.5 py-2 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs font-semibold text-amber-400 transition-colors"
                  >
                    Show All Sets
                  </button>
                </div>
              )}

              {upcomingPlayers.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-neutral-500">
                  <Users className="w-10 h-10 mb-2 opacity-50" />
                  <p className="text-base font-medium">No more players</p>
                  <p className="text-xs">All players have been auctioned</p>
                </div>
              )}
            </>
          )}

          {tab === 'sold' && (
            <div className="space-y-2">
              {soldPlayers.map((p, idx) => {
                const buyer = teams.find((t) => t.id === p.soldToTeamId);
                return (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 p-3 rounded-xl bg-neutral-800/50 border border-neutral-700/50"
                  >
                    <div className="w-6 h-6 rounded-full bg-green-500/20 flex items-center justify-center text-xs font-bold text-green-400 shrink-0 font-mono">
                      {idx + 1}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate text-white">{p.name}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className={`px-1.5 py-0.5 ${getRoleBadgeClasses(p.role)} text-[10px] font-medium rounded`}>
                          {p.role}
                        </span>
                        {p.isOverseas && (
                          <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-purple-500/20 text-purple-400 text-[10px] font-medium rounded">
                            <Globe className="w-2.5 h-2.5" /> OS
                          </span>
                        )}
                      </div>
                    </div>
                    {buyer && (
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-black text-neutral-950 shrink-0"
                        style={{ backgroundColor: buyer.primaryColor }}
                        title={buyer.name}
                      >
                        {buyer.shortName}
                      </div>
                    )}
                    <div className="text-right shrink-0">
                      <p className="text-sm font-mono font-bold text-green-400 tabular-nums">
                        {formatMoney(p.soldPrice || p.basePrice)}
                      </p>
                      <p className="text-[10px] text-neutral-500 font-mono">
                        Base: {formatMoney(p.basePrice)}
                      </p>
                    </div>
                  </div>
                );
              })}

              {soldPlayers.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-neutral-500">
                  <Gavel className="w-10 h-10 mb-2 opacity-50" />
                  <p className="text-base font-medium">No players sold yet</p>
                  <p className="text-xs">Sold players will appear here</p>
                </div>
              )}
            </div>
          )}

          {tab === 'unsold' && (
            <div className="space-y-2">
              {unsoldPlayers.map((p, idx) => (
                <div
                  key={p.id}
                  className="flex items-center gap-3 p-3 rounded-xl bg-neutral-800/50 border border-neutral-700/50"
                >
                  <div className="w-6 h-6 rounded-full bg-red-500/20 flex items-center justify-center text-xs font-bold text-red-400 shrink-0 font-mono">
                    {idx + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm truncate text-white">{p.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className={`px-1.5 py-0.5 ${getRoleBadgeClasses(p.role)} text-[10px] font-medium rounded`}>
                        {p.role}
                      </span>
                      {p.isOverseas && (
                        <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-purple-500/20 text-purple-400 text-[10px] font-medium rounded">
                          <Globe className="w-2.5 h-2.5" /> OS
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono font-semibold text-neutral-300 tabular-nums">
                      {formatMoney(p.basePrice)}
                    </p>
                    <p className="text-[10px] text-neutral-500">Base</p>
                  </div>
                </div>
              ))}

              {unsoldPlayers.length === 0 && (
                <div className="flex flex-col items-center justify-center py-12 text-neutral-500">
                  <Users className="w-10 h-10 mb-2 opacity-50" />
                  <p className="text-base font-medium">No unsold players</p>
                  <p className="text-xs">Passed players will appear here</p>
                </div>
              )}
            </div>
          )}

          {tab === 'stats' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">
                  Most Expensive Players
                </h3>
                {mostExpensive.length > 0 ? (
                  <div className="space-y-1.5">
                    {mostExpensive.map((p, idx) => {
                      const buyer = teams.find((t) => t.id === p.soldToTeamId);
                      return (
                        <div
                          key={p.id}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-800/50 border border-neutral-700/50 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="font-mono font-bold text-amber-400 w-5">#{idx + 1}</span>
                            <span className="font-semibold text-white truncate">{p.name}</span>
                            <span className="text-[10px] text-neutral-400">{p.role}</span>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {buyer && (
                              <span
                                className="px-1.5 py-0.5 rounded text-[10px] font-black text-neutral-950"
                                style={{ backgroundColor: buyer.primaryColor }}
                              >
                                {buyer.shortName}
                              </span>
                            )}
                            <span className="font-mono font-bold text-green-400 tabular-nums">
                              {formatMoney(p.soldPrice || p.basePrice)}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-neutral-500">No players sold yet.</p>
                )}
              </div>

              <div>
                <h3 className="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-2">
                  Team Spending
                </h3>
                <div className="space-y-2">
                  {teamSpending.map(({ team, spent, pct }) => (
                    <div key={team.id} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-5 h-5 rounded flex items-center justify-center text-[9px] font-black text-neutral-950"
                            style={{ backgroundColor: team.primaryColor }}
                          >
                            {team.shortName}
                          </span>
                          <span className="text-neutral-200 font-medium">{team.name}</span>
                          <span className="text-[10px] text-neutral-500">
                            ({team.playersBought.length} players)
                          </span>
                        </div>
                        <span className="font-mono font-bold text-neutral-200 tabular-nums">
                          {formatMoney(spent)} <span className="text-neutral-500 font-normal">/ {formatMoney(team.totalPurse)}</span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-neutral-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${Math.min(100, pct)}%`, backgroundColor: team.primaryColor }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
