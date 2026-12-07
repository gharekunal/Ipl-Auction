import React, { useState, useMemo } from 'react';
import { Search, Globe, FastForward, RotateCcw, Gavel, CheckCircle2, XCircle, SkipForward } from 'lucide-react';
import { Player, PlayerRole, Team } from '../types/auction';
import { AUCTION_SETS } from '../data/players';
import { formatMoney } from './AuctionStage';
import { getRoleBadgeClasses } from './PlayersListModal';

interface PlayerPoolViewProps {
  players: Player[];
  teams: Team[];
  activePlayer: Player | null;
  skippedSets: string[];
  onToggleSkipQueueSet: (setName: string) => void;
  onSelectNextPlayer: (playerId: string) => void;
}

type SetGroupFilter = 'all' | 'marquee' | 'capped' | 'uncapped';

export const PlayerPoolView: React.FC<PlayerPoolViewProps> = ({
  players,
  teams,
  activePlayer,
  skippedSets,
  onToggleSkipQueueSet,
  onSelectNextPlayer,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSet, setSelectedSet] = useState<string>('ALL');
  const [setGroupFilter, setSetGroupFilter] = useState<SetGroupFilter>('all');
  const [roleFilter, setRoleFilter] = useState<'All' | PlayerRole>('All');
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'sold' | 'unsold' | 'skipped'>('all');
  const [visibleCount, setVisibleCount] = useState<number>(60);

  const visibleSets = useMemo(() => {
    return AUCTION_SETS.filter((setName) => {
      if (setGroupFilter === 'marquee') {
        return setName.startsWith('M1') || setName.startsWith('M2') || setName.startsWith('RET');
      }
      if (setGroupFilter === 'capped') {
        return !setName.startsWith('U') && !setName.startsWith('RET');
      }
      if (setGroupFilter === 'uncapped') {
        return setName.startsWith('U');
      }
      return true;
    });
  }, [setGroupFilter]);

  const filteredPlayers = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return players.filter((p) => {
      if (selectedSet !== 'ALL' && p.auctionSet !== selectedSet) return false;
      if (roleFilter !== 'All' && p.role !== roleFilter) return false;
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (q) {
        if (
          !p.name.toLowerCase().includes(q) &&
          !p.country.toLowerCase().includes(q) &&
          !p.role.toLowerCase().includes(q) &&
          !p.auctionSet.toLowerCase().includes(q) &&
          !p.tags.some((t) => t.toLowerCase().includes(q))
        ) {
          return false;
        }
      }
      return true;
    });
  }, [players, selectedSet, roleFilter, statusFilter, searchTerm]);

  const displayedPlayers = useMemo(
    () => filteredPlayers.slice(0, visibleCount),
    [filteredPlayers, visibleCount]
  );

  return (
    <div className="space-y-4">
      {/* Section 1: Auction Set Queue with Category Tabs & 1-Click Skip Set */}
      <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2
              className="text-base font-extrabold text-white tracking-tight"
              style={{ fontFamily: "'Outfit', sans-serif" }}
            >
              TATA IPL 2025 Auction Sets ({AUCTION_SETS.length} Sets · {players.length} Players)
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5">
              Players enter set by set in official auction order. Click Skip Set on any set nobody wants to bid on.
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {([
              { id: 'all', label: `All (${AUCTION_SETS.length})` },
              { id: 'marquee', label: 'Marquee & Icons' },
              { id: 'capped', label: 'Capped' },
              { id: 'uncapped', label: 'Uncapped' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSetGroupFilter(tab.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  setGroupFilter === tab.id
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-neutral-950 text-neutral-400 hover:text-white border border-neutral-800'
                }`}
              >
                {tab.label}
              </button>
            ))}

            {selectedSet !== 'ALL' && (
              <button
                onClick={() => setSelectedSet('ALL')}
                className="px-2.5 py-1 text-xs font-semibold text-amber-400 hover:text-amber-300"
              >
                Clear Filter
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2 max-h-60 overflow-y-auto pr-1">
          {visibleSets.map((setName) => {
            const setPlayers = players.filter((p) => p.auctionSet === setName);
            const soldCount = setPlayers.filter((p) => p.status === 'sold').length;
            const remainingCount = setPlayers.filter((p) => p.status === 'upcoming' || p.status === 'bidding').length;
            const isActiveSet = activePlayer?.auctionSet === setName;
            const isSkipped = skippedSets.includes(setName);
            const isSelectedFilter = selectedSet === setName;

            return (
              <div
                key={setName}
                onClick={() => {
                  setSelectedSet(isSelectedFilter ? 'ALL' : setName);
                  setVisibleCount(60);
                }}
                className={`p-2.5 rounded-lg border transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelectedFilter
                    ? 'bg-neutral-800/80 border-amber-500'
                    : isActiveSet
                    ? 'bg-green-500/10 border-green-500/40'
                    : isSkipped
                    ? 'bg-neutral-950/60 border-neutral-800/60 opacity-60'
                    : 'bg-neutral-800/35 border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">{setName}</div>
                    <div className="text-[10px] text-neutral-400 mt-0.5 font-mono tabular-nums">
                      {soldCount} sold · {remainingCount} left · {setPlayers.length} total
                    </div>
                  </div>

                  <span
                    className={`text-[10px] font-bold uppercase shrink-0 ${
                      isActiveSet
                        ? 'text-green-400'
                        : isSkipped
                        ? 'text-red-400'
                        : remainingCount === 0
                        ? 'text-neutral-500'
                        : 'text-amber-400'
                    }`}
                  >
                    {isActiveSet ? 'Live' : isSkipped ? 'Skipped' : remainingCount === 0 ? 'Done' : 'Queued'}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-neutral-800/80">
                  <span className="text-[10px] text-neutral-400 truncate">
                    {setPlayers
                      .slice(0, 2)
                      .map((p) => p.name.split(' ').slice(-1)[0])
                      .join(', ')}
                    {setPlayers.length > 2 ? ` +${setPlayers.length - 2}` : ''}
                  </span>

                  {(remainingCount > 0 || isSkipped) && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleSkipQueueSet(setName);
                      }}
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold flex items-center gap-1 shrink-0 transition-colors ${
                        isSkipped
                          ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                          : 'bg-neutral-800 text-neutral-200 hover:bg-red-500/20 hover:text-red-300 border border-neutral-700'
                      }`}
                    >
                      {isSkipped ? (
                        <>
                          <RotateCcw className="w-2.5 h-2.5" /> Restore
                        </>
                      ) : (
                        <>
                          <FastForward className="w-2.5 h-2.5" /> Skip Set
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 2: Easy-to-Understand Full Player Pool Table */}
      <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl overflow-hidden">
        <div className="p-3 border-b border-neutral-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-neutral-950 p-1 rounded-lg border border-neutral-800 overflow-x-auto">
              {(['All', 'Batter', 'Wicketkeeper', 'All-Rounder', 'Fast Bowler', 'Spin Bowler'] as const).map(
                (role) => (
                  <button
                    key={role}
                    onClick={() => {
                      setRoleFilter(role);
                      setVisibleCount(60);
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                      roleFilter === role
                        ? 'bg-amber-500/20 text-amber-400'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {role}
                  </button>
                )
              )}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'all' | 'upcoming' | 'sold' | 'unsold' | 'skipped');
                setVisibleCount(60);
              }}
              className="bg-neutral-950 border border-neutral-800 text-xs text-neutral-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-amber-500"
            >
              <option value="all">All Statuses ({filteredPlayers.length})</option>
              <option value="upcoming">Upcoming</option>
              <option value="sold">Sold</option>
              <option value="unsold">Unsold</option>
              <option value="skipped">Skipped</option>
            </select>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-neutral-500 absolute left-3 top-2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setVisibleCount(60);
              }}
              placeholder="Search 600 players, set, country..."
              className="w-full bg-neutral-950 border border-neutral-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-neutral-950 border-b border-neutral-800 text-neutral-400 font-semibold">
                <th className="py-2.5 px-3.5">Player & Set</th>
                <th className="py-2.5 px-3.5 text-right">Price</th>
                <th className="py-2.5 px-3.5 text-center">Status</th>
                <th className="py-2.5 px-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-800/70">
              {displayedPlayers.length > 0 ? (
                displayedPlayers.map((player) => {
                  const soldTeam = player.soldToTeamId
                    ? teams.find((t) => t.id === player.soldToTeamId)
                    : null;

                  return (
                    <tr key={player.id} className="hover:bg-neutral-800/35 transition-colors">
                      <td className="py-2.5 px-3.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-white text-sm">{player.name}</span>
                          <span className={`px-1.5 py-0.5 ${getRoleBadgeClasses(player.role)} text-[10px] font-medium rounded`}>
                            {player.role}
                          </span>
                          {player.isOverseas && (
                            <span
                              title="Overseas Player"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-purple-500/20 text-purple-400 text-[10px] font-medium rounded"
                            >
                              <Globe className="w-2.5 h-2.5" /> OS
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-neutral-500 mt-0.5">
                          {player.country} · {player.auctionSet}
                        </div>
                      </td>

                      <td className="py-2.5 px-3.5 text-right font-mono tabular-nums">
                        {player.status === 'sold' && player.soldPrice ? (
                          <div>
                            <div className="font-bold text-green-400">{formatMoney(player.soldPrice)}</div>
                            <div className="text-[10px] text-neutral-500">Base {formatMoney(player.basePrice)}</div>
                          </div>
                        ) : (
                          <span className="font-semibold text-white">{formatMoney(player.basePrice)}</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3.5 text-center">
                        {player.status === 'sold' && (
                          <span className="inline-flex items-center gap-1 font-bold text-green-400">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Sold · {soldTeam?.shortName}
                          </span>
                        )}
                        {player.status === 'unsold' && (
                          <span className="inline-flex items-center gap-1 text-red-400 font-medium">
                            <XCircle className="w-3.5 h-3.5" /> Unsold
                          </span>
                        )}
                        {player.status === 'skipped' && (
                          <span className="inline-flex items-center gap-1 text-neutral-400 font-medium">
                            <SkipForward className="w-3.5 h-3.5" /> Set Skipped
                          </span>
                        )}
                        {player.status === 'bidding' && (
                          <span className="inline-flex items-center gap-1 text-amber-400 font-bold">
                            <Gavel className="w-3.5 h-3.5" /> Live
                          </span>
                        )}
                        {player.status === 'upcoming' && (
                          <span className="text-neutral-400">Upcoming</span>
                        )}
                      </td>

                      <td className="py-2.5 px-3.5 text-right">
                        {player.status === 'upcoming' && (
                          <button
                            onClick={() => onSelectNextPlayer(player.id)}
                            className="px-2.5 py-1 bg-neutral-800 hover:bg-amber-500 hover:text-black text-neutral-200 font-semibold rounded text-xs transition-colors whitespace-nowrap"
                          >
                            Bring Now
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={4} className="py-10 text-center text-neutral-500">
                    No players match your selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Clean Pagination Footer for 600-player table */}
        {filteredPlayers.length > visibleCount && (
          <div className="p-3 border-t border-neutral-800 flex items-center justify-between gap-2 bg-neutral-950/60">
            <span className="text-xs text-neutral-400 font-mono">
              Showing {displayedPlayers.length} of {filteredPlayers.length} players
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setVisibleCount((c) => c + 100)}
                className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-semibold transition-colors"
              >
                Load +100 More
              </button>
              <button
                onClick={() => setVisibleCount(filteredPlayers.length)}
                className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 text-xs font-semibold transition-colors"
              >
                Show All ({filteredPlayers.length})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
