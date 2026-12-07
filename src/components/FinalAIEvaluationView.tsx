import React, { useEffect, useState, useMemo } from 'react';
import { Trophy, Sparkles, RotateCcw, AlertCircle, CheckCircle2, Award, RefreshCw, Shield, Crown, Users, TrendingUp } from 'lucide-react';
import { RoomState, Team } from '../types/auction';
import { formatMoney } from './AuctionStage';
import { calculateBestXI } from '../utils/bestXiCalculator';
import confetti from 'canvas-confetti';

interface FinalAIEvaluationViewProps {
  roomState: RoomState;
  myTeam: Team | null;
  isHost: boolean;
  onRetryEvaluation: () => void;
  onResetAuction: () => void;
  onInspectTeam: (teamId: string) => void;
}

type CompletedTab = 'ai' | 'squads' | 'leaderboard';

export const FinalAIEvaluationView: React.FC<FinalAIEvaluationViewProps> = ({
  roomState,
  myTeam,
  isHost,
  onRetryEvaluation,
  onResetAuction,
  onInspectTeam,
}) => {
  const { finalEvaluation, teams, players } = roomState;
  const [trophyImgFailed, setTrophyImgFailed] = useState(false);
  const [completedTab, setCompletedTab] = useState<CompletedTab>('ai');

  useEffect(() => {
    if (finalEvaluation.status === 'ready') {
      confetti({
        particleCount: 110,
        spread: 85,
        origin: { y: 0.55 },
        colors: ['#F59E0B', '#22C55E', '#F97316', '#FACC15'],
      });
    }
  }, [finalEvaluation.status]);

  const mostExpensive = useMemo(() => {
    return players
      .filter((p) => p.status === 'sold' && p.soldPrice)
      .sort((a, b) => (b.soldPrice || 0) - (a.soldPrice || 0))
      .slice(0, 10);
  }, [players]);

  const championTeam = teams.find((t) => t.id === finalEvaluation.championTeamId);
  const myRanking = finalEvaluation.rankings.find((r) => r.teamId === myTeam?.id);

  // Loading / Generating State
  if (finalEvaluation.status === 'generating' || finalEvaluation.status === 'idle') {
    return (
      <div className="bg-neutral-900/70 border border-neutral-800 rounded-2xl p-10 text-center space-y-5 max-w-2xl mx-auto my-8">
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center mx-auto">
          <Sparkles className="w-8 h-8 animate-spin" />
        </div>
        <div className="space-y-2">
          <h2
            className="text-2xl font-extrabold text-white tracking-tight"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            All Players Auctioned · Generating AI Squad Ratings
          </h2>
          <p className="text-sm text-neutral-400 max-w-md mx-auto">
            Analyzing batting depth, bowling variety, overseas balance, and purse value across all squads to crown the Best Squad winner...
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2">
          {teams.map((t) => (
            <div
              key={t.id}
              className="p-2.5 rounded-lg bg-neutral-800/50 border border-neutral-700/50 text-xs text-center"
            >
              <span className="font-bold text-white block">{t.shortName}</span>
              <span className="text-[11px] text-neutral-400 font-mono">
                {t.playersBought.length} players
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Error State (never masks errors; provides Retry + transparent Best XI standings)
  if (finalEvaluation.status === 'error') {
    const mathRankings = teams
      .filter((t) => t.playersBought.length > 0)
      .map((t) => ({ team: t, xi: calculateBestXI(t, 'flat') }))
      .sort((a, b) => b.xi.ratings.overall - a.xi.ratings.overall);

    return (
      <div className="space-y-5">
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-white">AI Squad Rating Unavailable</h2>
              <p className="text-xs text-red-200/90 mt-1">{finalEvaluation.errorMessage}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onRetryEvaluation}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-lg flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry AI Rating
            </button>
            {isHost && (
              <button
                onClick={onResetAuction}
                className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-semibold text-xs rounded-lg flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" /> New Auction
              </button>
            )}
          </div>
        </div>

        {mathRankings.length > 0 && (
          <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Squad Standings (Best XI Rating)</h3>
            <div className="space-y-2">
              {mathRankings.map(({ team, xi }, idx) => (
                <div
                  key={team.id}
                  className="flex items-center justify-between p-3 rounded-lg bg-neutral-800/50 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-amber-400 w-5">#{idx + 1}</span>
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-black text-neutral-950"
                      style={{ backgroundColor: team.primaryColor }}
                    >
                      {team.shortName}
                    </span>
                    <span className="font-bold text-white">{team.name}</span>
                    <span className="text-neutral-400">({team.playersBought.length} players)</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="font-mono font-bold text-amber-400 tabular-nums">
                      XI: {xi.ratings.overall}/100
                    </span>
                    <button
                      onClick={() => onInspectTeam(team.id)}
                      className="text-amber-400 hover:text-amber-300 font-semibold"
                    >
                      Inspect
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* #1 Best Squad Champion Hero Banner (PlayAuctionGame Warm Amber Gradient Card) */}
      <div className="bg-gradient-to-br from-amber-500/10 via-orange-500/10 to-red-500/10 border border-amber-500/30 rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-20 h-20 rounded-xl overflow-hidden border border-amber-500/40 bg-neutral-950 shrink-0 flex items-center justify-center">
            {!trophyImgFailed ? (
              <img
                src="/src/assets/images/ipl_trophy_gold_1794428325376.jpg"
                alt="Best IPL Auction Squad Trophy"
                referrerPolicy="no-referrer"
                onError={() => setTrophyImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Trophy className="w-9 h-9 text-amber-400" />
            )}
          </div>

          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-1.5 text-[11px] text-amber-400 font-bold uppercase tracking-wider">
              <Crown className="w-3.5 h-3.5" />
              <span>Auction Completed · Automatic AI Best Squad Champion</span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              {championTeam && (
                <span
                  className="px-2 py-0.5 rounded text-xs font-black text-neutral-950"
                  style={{ backgroundColor: championTeam.primaryColor }}
                >
                  {championTeam.shortName}
                </span>
              )}
              <h1
                className="text-xl sm:text-2xl font-extrabold text-white tracking-tight text-balance"
                style={{ fontFamily: "'Outfit', sans-serif" }}
              >
                {finalEvaluation.headline || `${finalEvaluation.championTeamName} Built the Best Squad!`}
              </h1>
            </div>

            <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed">
              {finalEvaluation.overallVerdict}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={onRetryEvaluation}
            className="px-3 py-2 bg-neutral-900 hover:bg-neutral-800 border border-neutral-700 text-neutral-200 text-xs font-semibold rounded-lg flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Re-grade
          </button>

          {isHost && (
            <button
              onClick={onResetAuction}
              className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs rounded-lg flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" /> New Auction
            </button>
          )}
        </div>
      </div>

      {/* Personal Team Verdict Highlight */}
      {myTeam && myRanking && (
        <div className="bg-neutral-900/70 border border-neutral-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-lg bg-amber-500 text-black flex flex-col items-center justify-center shrink-0">
              <span className="text-[9px] font-bold uppercase leading-none">Rank</span>
              <span className="text-lg font-mono font-black leading-none mt-0.5">#{myRanking.rank}</span>
            </div>
            <div>
              <div className="text-xs text-neutral-400">
                Your Squad · <strong className="text-white">{myTeam.name}</strong>
              </div>
              <div className="text-sm font-bold text-white mt-0.5">
                AI Rating: <span className="text-amber-400 font-mono">{myRanking.aiRating}/100</span> · Grade{' '}
                <span className="text-green-400 font-mono">{myRanking.grade}</span> · MVP: {myRanking.mvpPlayer}
              </div>
              <p className="text-xs text-neutral-300 mt-0.5">{myRanking.summary}</p>
            </div>
          </div>

          <button
            onClick={() => onInspectTeam(myTeam.id)}
            className="px-3.5 py-2 bg-neutral-800 hover:bg-neutral-700 text-white text-xs font-semibold rounded-lg shrink-0 flex items-center gap-1.5 self-start md:self-center"
          >
            <Shield className="w-3.5 h-3.5 text-amber-400" /> View Best XI
          </button>
        </div>
      )}

      {/* PlayAuctionGame Completed Tabs: AI Best Squad Ratings | Squads | Leaderboard */}
      <div className="flex gap-1 p-1 bg-neutral-900/80 border border-neutral-800 rounded-lg max-w-md">
        <button
          onClick={() => setCompletedTab('ai')}
          className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            completedTab === 'ai'
              ? 'bg-amber-500/20 text-amber-400'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" /> AI Ratings
        </button>
        <button
          onClick={() => setCompletedTab('squads')}
          className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            completedTab === 'squads'
              ? 'bg-amber-500/20 text-amber-400'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <Users className="w-3.5 h-3.5" /> Squads
        </button>
        <button
          onClick={() => setCompletedTab('leaderboard')}
          className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
            completedTab === 'leaderboard'
              ? 'bg-amber-500/20 text-amber-400'
              : 'text-neutral-400 hover:text-white'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Top Buys
        </button>
      </div>

      {/* TAB 1: Automatic AI Squad Ratings Leaderboard */}
      {completedTab === 'ai' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
          {finalEvaluation.rankings.map((entry) => {
            const team = teams.find((t) => t.id === entry.teamId);
            const isChampion = entry.rank === 1;
            const isMine = myTeam?.id === entry.teamId;
            const spent = team ? team.totalPurse - team.remainingPurse : 0;

            return (
              <div
                key={entry.teamId}
                className={`bg-neutral-900/70 border rounded-xl p-4 space-y-3.5 ${
                  isChampion
                    ? 'border-amber-500/60'
                    : isMine
                    ? 'border-green-500/50'
                    : 'border-neutral-800'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-7 h-7 rounded-lg font-mono font-black text-xs flex items-center justify-center shrink-0 ${
                        isChampion
                          ? 'bg-amber-500 text-black'
                          : 'bg-neutral-800 text-neutral-200'
                      }`}
                    >
                      #{entry.rank}
                    </span>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-black text-neutral-950"
                          style={{ backgroundColor: team?.primaryColor || '#F59E0B' }}
                        >
                          {entry.teamShortName}
                        </span>
                        <h3 className="font-bold text-white text-sm">{entry.teamName}</h3>
                        {isChampion && (
                          <span className="text-[10px] font-bold text-amber-400">Best Squad</span>
                        )}
                      </div>
                      <div className="text-[11px] text-neutral-400 mt-0.5 font-mono tabular-nums">
                        {team?.claimedByUserName || 'Unclaimed'} · {team?.playersBought.length || 0} players · Spent {formatMoney(spent)}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xl font-mono font-black text-amber-400 leading-none tabular-nums">
                      {entry.aiRating}
                      <span className="text-[11px] font-normal text-neutral-500">/100</span>
                    </div>
                    <div className="text-[11px] font-bold text-green-400 mt-0.5">Grade {entry.grade}</div>
                  </div>
                </div>

                {/* 4 Clean Sub-Scores */}
                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="bg-neutral-800/50 rounded-lg py-1.5 px-1">
                    <div className="text-[10px] text-neutral-400">Batting</div>
                    <div className="text-sm font-mono font-bold text-white tabular-nums">
                      {entry.battingScore}
                    </div>
                  </div>
                  <div className="bg-neutral-800/50 rounded-lg py-1.5 px-1">
                    <div className="text-[10px] text-neutral-400">Bowling</div>
                    <div className="text-sm font-mono font-bold text-amber-300 tabular-nums">
                      {entry.bowlingScore}
                    </div>
                  </div>
                  <div className="bg-neutral-800/50 rounded-lg py-1.5 px-1">
                    <div className="text-[10px] text-neutral-400">Balance</div>
                    <div className="text-sm font-mono font-bold text-green-400 tabular-nums">
                      {entry.balanceScore}
                    </div>
                  </div>
                  <div className="bg-neutral-800/50 rounded-lg py-1.5 px-1">
                    <div className="text-[10px] text-neutral-400">Value</div>
                    <div className="text-sm font-mono font-bold text-neutral-200 tabular-nums">
                      {entry.valueScore}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-neutral-300 leading-relaxed">{entry.summary}</p>

                <div className="space-y-1 text-xs pt-2 border-t border-neutral-800">
                  <div className="flex items-center gap-1.5 text-amber-400 font-semibold">
                    <Award className="w-3.5 h-3.5 shrink-0" />
                    <span>MVP: {entry.mvpPlayer}</span>
                  </div>
                  {entry.strengths.map((s, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-neutral-300">
                      <CheckCircle2 className="w-3.5 h-3.5 text-green-400 shrink-0 mt-0.5" />
                      <span>{s}</span>
                    </div>
                  ))}
                  <div className="flex items-start gap-1.5 text-neutral-400">
                    <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                    <span>Watchout: {entry.weakness}</span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={() => onInspectTeam(entry.teamId)}
                    className="text-xs font-semibold text-amber-400 hover:text-amber-300"
                  >
                    Inspect Squad & Best XI →
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: PlayAuctionGame Completed Squads Grid */}
      {completedTab === 'squads' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {teams.map((team) => (
            <div
              key={team.id}
              className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-black text-neutral-950"
                    style={{ backgroundColor: team.primaryColor }}
                  >
                    {team.shortName}
                  </span>
                  <div>
                    <h3 className="text-sm font-bold text-white">{team.name}</h3>
                    <div className="text-[11px] text-neutral-400 font-mono">
                      {team.playersBought.length} players · Purse Left {formatMoney(team.remainingPurse)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => onInspectTeam(team.id)}
                  className="text-xs font-semibold text-amber-400 hover:text-amber-300"
                >
                  Best XI →
                </button>
              </div>

              {team.playersBought.length > 0 ? (
                <div className="space-y-1.5">
                  {team.playersBought.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-neutral-800/50 border border-neutral-700/40 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-white font-medium truncate">{p.name}</span>
                        <span className="text-[10px] text-neutral-400">{p.role}</span>
                      </div>
                      <span className="font-mono font-bold text-green-400 tabular-nums shrink-0">
                        {formatMoney(p.soldPrice || p.basePrice)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-neutral-500">No players signed.</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: PlayAuctionGame Most Expensive Players Leaderboard */}
      {completedTab === 'leaderboard' && (
        <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-4 space-y-2.5">
          <h2 className="text-xs font-bold text-neutral-400 uppercase tracking-wider">
            Most Expensive Players
          </h2>
          {mostExpensive.length > 0 ? (
            <div className="space-y-2">
              {mostExpensive.map((player, idx) => {
                const buyer = teams.find((t) => t.id === player.soldToTeamId);
                return (
                  <div
                    key={player.id}
                    className="flex items-center justify-between p-3 rounded-xl bg-neutral-800/50 border border-neutral-700/50 text-xs"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-6 h-6 rounded-full bg-amber-500/20 text-amber-400 font-mono font-bold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="font-bold text-white text-sm truncate">{player.name}</div>
                        <div className="text-[11px] text-neutral-400">
                          {player.role}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      {buyer && (
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center text-[10px] font-black text-neutral-950"
                          style={{ backgroundColor: buyer.primaryColor }}
                        >
                          {buyer.shortName}
                        </span>
                      )}
                      <div className="text-right">
                        <div className="text-sm font-mono font-black text-green-400 tabular-nums">
                          {formatMoney(player.soldPrice || player.basePrice)}
                        </div>
                        <div className="text-[10px] text-neutral-500 font-mono">
                          Base: {formatMoney(player.basePrice)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-neutral-500 py-8 text-center">No players were sold.</p>
          )}
        </div>
      )}
    </div>
  );
};
