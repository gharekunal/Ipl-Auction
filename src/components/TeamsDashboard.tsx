import React from 'react';
import { Trophy, Globe, User, Bot, Check, ArrowRight } from 'lucide-react';
import { Team } from '../types/auction';

interface TeamsDashboardProps {
  teams: Team[];
  myTeam: Team | null;
  onClaimTeam: (teamId: string) => void;
}

export const TeamsDashboard: React.FC<TeamsDashboardProps> = ({
  teams,
  myTeam,
  onClaimTeam,
}) => {
  const formatMoney = (lakhs: number): string => {
    if (lakhs >= 100) return `₹${(lakhs / 100).toFixed(2)} Cr`;
    return `₹${lakhs} L`;
  };

  return (
    <div className="space-y-6">
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white tracking-tight flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            IPL Franchise Purses & Squad Tracker
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time auction financial ledger across all 10 franchises with live purse balances and recruitment rosters.
          </p>
        </div>

        <div className="text-xs text-slate-400 bg-slate-950 px-3 py-2 rounded-lg border border-slate-800 font-mono">
          Starting Purse: <strong className="text-amber-400">₹120.00 Cr</strong> · Squad Size: <strong className="text-white">18-25</strong>
        </div>
      </div>

      {/* 10 Team Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {teams.map((team) => {
          const isSelected = myTeam?.id === team.id;
          const spent = team.totalPurse - team.remainingPurse;
          const pursePercent = (team.remainingPurse / team.totalPurse) * 100;

          return (
            <div
              key={team.id}
              className={`bg-slate-900 border rounded-xl overflow-hidden transition-all duration-200 flex flex-col justify-between ${
                isSelected
                  ? 'border-amber-500 shadow-lg shadow-amber-500/10'
                  : 'border-slate-800 hover:border-slate-700'
              }`}
            >
              {/* Team Header */}
              <div
                className="p-4 border-b border-slate-800/80 flex items-center justify-between"
                style={{
                  background: `linear-gradient(90deg, ${team.primaryColor}25 0%, rgba(15,23,42,0) 100%)`,
                }}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center font-black text-slate-950 text-sm shadow-md"
                    style={{ backgroundColor: team.primaryColor }}
                  >
                    {team.shortName}
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">
                      {team.name}
                    </h3>
                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span>{team.city}</span>
                      <span>·</span>
                      <span className="text-amber-400 font-semibold">{team.trophies} Trophies</span>
                    </div>
                  </div>
                </div>

                {isSelected ? (
                  <span className="text-[10px] bg-amber-500 text-slate-950 font-bold px-2 py-0.5 rounded">
                    YOU
                  </span>
                ) : (
                  <button
                    onClick={() => onClaimTeam(team.id)}
                    className="text-[11px] text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1 rounded font-medium border border-slate-700 transition-colors"
                  >
                    Claim
                  </button>
                )}
              </div>

              {/* Financial Progress & Squad Summary */}
              <div className="p-4 space-y-4 flex-1">
                {/* Purse Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400 font-medium">Remaining Purse</span>
                    <span className="font-mono font-bold text-amber-400 tabular-nums">
                      {formatMoney(team.remainingPurse)}
                    </span>
                  </div>
                  <div className="w-full bg-slate-950 h-2 rounded-full overflow-hidden border border-slate-800">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        backgroundColor: team.primaryColor,
                        width: `${pursePercent}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                    <span>Spent: {formatMoney(spent)}</span>
                    <span>Total: ₹120.00 Cr</span>
                  </div>
                </div>

                {/* Squad Count & Overseas Slots */}
                <div className="grid grid-cols-2 gap-2 text-center text-xs">
                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-500 block uppercase">Squad Size</span>
                    <span className="font-mono font-bold text-white text-sm">
                      {team.playersBought.length} <span className="text-slate-500 font-normal">/ 25</span>
                    </span>
                  </div>
                  <div className="bg-slate-950 p-2 rounded-lg border border-slate-800">
                    <span className="text-[10px] text-slate-500 block uppercase">Overseas</span>
                    <span className="font-mono font-bold text-sky-400 text-sm">
                      {team.overseasCount} <span className="text-slate-500 font-normal">/ 8</span>
                    </span>
                  </div>
                </div>

                {/* Top Recruits List */}
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1.5">
                    Acquired Players ({team.playersBought.length})
                  </span>
                  {team.playersBought.length > 0 ? (
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {team.playersBought.map((player) => (
                        <div
                          key={player.id}
                          className="flex items-center justify-between p-1.5 rounded bg-slate-950 border border-slate-850 text-xs"
                        >
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="font-semibold text-slate-200 truncate">
                              {player.name}
                            </span>
                            {player.isOverseas && <Globe className="w-2.5 h-2.5 text-sky-400 shrink-0" />}
                          </div>
                          <span className="font-mono font-bold text-amber-400 text-[11px] shrink-0 tabular-nums">
                            {formatMoney(player.soldPrice || player.basePrice)}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-500 italic py-2">
                      No signings yet. Ready for auction!
                    </p>
                  )}
                </div>
              </div>

              {/* Card Footer: Owner Info */}
              <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span className="flex items-center gap-1.5">
                  {team.claimedByUserName ? (
                    <>
                      <User className="w-3.5 h-3.5 text-cyan-400" />
                      <span className="font-medium text-slate-200">{team.claimedByUserName}</span>
                    </>
                  ) : (
                    <>
                      <Bot className="w-3.5 h-3.5 text-slate-500" />
                      <span>AI Managed</span>
                    </>
                  )}
                </span>

                {!isSelected && (
                  <button
                    onClick={() => onClaimTeam(team.id)}
                    className="text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                  >
                    Select <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
