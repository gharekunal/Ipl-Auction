import React, { useState, useMemo } from 'react';
import { ArrowLeftRight, Check, X, AlertCircle, Globe, ShieldCheck, Clock, Shield, User } from 'lucide-react';
import { RoomState, Team } from '../types/auction';
import { formatMoney } from './AuctionStage';

interface TradeDeskViewProps {
  roomState: RoomState;
  myTeam: Team | null;
  onProposeTrade: (params: {
    fromTeamId: string;
    toTeamId: string;
    offeredPlayerId: string;
    requestedPlayerId: string;
    cashAdjustment: number;
    note?: string;
  }) => void;
  onRespondTrade: (tradeId: string, accept: boolean) => void;
  onCancelTrade: (tradeId: string) => void;
  onOpenTeamSelect: () => void;
}

export const TradeDeskView: React.FC<TradeDeskViewProps> = ({
  roomState,
  myTeam,
  onProposeTrade,
  onRespondTrade,
  onCancelTrade,
  onOpenTeamSelect,
}) => {
  const { teams, pendingTrades, completedTrades, connectedUsers } = roomState;

  const eligibleTargetTeams = useMemo(() => {
    return teams.filter(
      (t) => t.id !== myTeam?.id && !t.tradeUsed && t.playersBought.length > 0
    );
  }, [teams, myTeam]);

  const [targetTeamId, setTargetTeamId] = useState<string>('');
  const [offeredPlayerId, setOfferedPlayerId] = useState<string>('');
  const [requestedPlayerId, setRequestedPlayerId] = useState<string>('');
  const [cashAdjustment, setCashAdjustment] = useState<number>(0); // In Lakhs (positive = you pay target)
  const [note, setNote] = useState<string>('');

  const effectiveTargetTeamId = useMemo(() => {
    if (eligibleTargetTeams.some((t) => t.id === targetTeamId)) return targetTeamId;
    return eligibleTargetTeams[0]?.id || '';
  }, [eligibleTargetTeams, targetTeamId]);

  const targetTeam = teams.find((t) => t.id === effectiveTargetTeamId) || null;

  const effectiveOfferedId = useMemo(() => {
    if (myTeam?.playersBought.some((p) => p.id === offeredPlayerId)) return offeredPlayerId;
    return myTeam?.playersBought[0]?.id || '';
  }, [myTeam, offeredPlayerId]);

  const effectiveRequestedId = useMemo(() => {
    if (targetTeam?.playersBought.some((p) => p.id === requestedPlayerId)) return requestedPlayerId;
    return targetTeam?.playersBought[0]?.id || '';
  }, [targetTeam, requestedPlayerId]);

  const offeredPlayer = myTeam?.playersBought.find((p) => p.id === effectiveOfferedId) || null;
  const requestedPlayer = targetTeam?.playersBought.find((p) => p.id === effectiveRequestedId) || null;

  const incomingOffers = pendingTrades.filter((t) => t.toTeamId === myTeam?.id);
  const outgoingOffers = pendingTrades.filter((t) => t.fromTeamId === myTeam?.id);

  // Validation before submitting trade
  const purseValid = Boolean(
    myTeam &&
      targetTeam &&
      myTeam.remainingPurse - cashAdjustment >= 0 &&
      targetTeam.remainingPurse + cashAdjustment >= 0
  );

  const overseasValid = Boolean(
    myTeam &&
      targetTeam &&
      offeredPlayer &&
      requestedPlayer &&
      myTeam.overseasCount - (offeredPlayer.isOverseas ? 1 : 0) + (requestedPlayer.isOverseas ? 1 : 0) <= 8 &&
      targetTeam.overseasCount - (requestedPlayer.isOverseas ? 1 : 0) + (offeredPlayer.isOverseas ? 1 : 0) <= 8
  );

  const canSubmit = Boolean(
    myTeam &&
      !myTeam.tradeUsed &&
      targetTeam &&
      !targetTeam.tradeUsed &&
      offeredPlayer &&
      requestedPlayer &&
      purseValid &&
      overseasValid &&
      outgoingOffers.length === 0
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !myTeam || !targetTeam || !offeredPlayer || !requestedPlayer) return;
    onProposeTrade({
      fromTeamId: myTeam.id,
      toTeamId: targetTeam.id,
      offeredPlayerId: offeredPlayer.id,
      requestedPlayerId: requestedPlayer.id,
      cashAdjustment,
      note: note.trim(),
    });
    setCashAdjustment(0);
    setNote('');
  };

  return (
    <div className="space-y-6">
      {/* Top Rule Header */}
      <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2
            className="text-xl font-extrabold text-white tracking-tight flex items-center gap-2"
            style={{ fontFamily: "'Outfit', sans-serif" }}
          >
            <ArrowLeftRight className="w-5 h-5 text-amber-400" />
            Franchise Trade Desk
          </h2>
          <p className="text-xs text-neutral-400 mt-1">
            Strict Rule: Every franchise gets <strong>exactly ONE trade</strong> per auction. Swap a player with another manager in your room (with optional purse cash adjustment).
          </p>
        </div>

        {myTeam ? (
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs font-bold flex items-center gap-2 shrink-0 ${
              myTeam.tradeUsed
                ? 'bg-neutral-950 border-neutral-700 text-neutral-400'
                : 'bg-emerald-950/50 border-emerald-700/80 text-emerald-300'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>
              {myTeam.shortName}: {myTeam.tradeUsed ? 'One-Time Trade Used (0 Left)' : '1 Trade Available'}
            </span>
          </div>
        ) : (
          <button
            onClick={onOpenTeamSelect}
            className="px-4 py-2 bg-amber-500 text-neutral-950 font-bold text-xs rounded-lg shrink-0"
          >
            Select Your Franchise First
          </button>
        )}
      </div>

      {/* Incoming Trade Offers Waiting for Your Approval */}
      {incomingOffers.length > 0 && (
        <div className="bg-amber-500/10 border border-amber-500/40 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-amber-300">
            Incoming Trade Offers for {myTeam?.name} ({incomingOffers.length})
          </h3>
          <div className="space-y-2.5">
            {incomingOffers.map((offer) => (
              <div
                key={offer.id}
                className="bg-neutral-950 border border-neutral-800 rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1 text-xs">
                  <div className="text-white font-bold text-sm">
                    {offer.fromTeamShortName} offers {offer.offeredPlayerName} ↔ You send {offer.requestedPlayerName}
                  </div>
                  <div className="text-neutral-400">
                    {offer.cashAdjustment > 0
                      ? `Plus ${offer.fromTeamShortName} pays you ${formatMoney(offer.cashAdjustment)} purse cash.`
                      : offer.cashAdjustment < 0
                      ? `Plus you pay ${offer.fromTeamShortName} ${formatMoney(Math.abs(offer.cashAdjustment))} purse cash.`
                      : 'Straight player-for-player swap (₹0 cash adjustment).'}
                  </div>
                  {offer.note && <div className="text-neutral-300 italic">"{offer.note}"</div>}
                  <div className="text-[11px] text-amber-400">
                    Accepting uses both teams' single allowed trade for this auction.
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => onRespondTrade(offer.id, true)}
                    className="px-3.5 py-2 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-bold text-xs rounded-lg flex items-center gap-1"
                  >
                    <Check className="w-3.5 h-3.5" /> Accept Trade
                  </button>
                  <button
                    onClick={() => onRespondTrade(offer.id, false)}
                    className="px-3.5 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-semibold text-xs rounded-lg flex items-center gap-1"
                  >
                    <X className="w-3.5 h-3.5" /> Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split: Trade Proposal Builder (7 cols) + League Trade Tracker & Log (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Propose a One-Time Trade */}
        <div className="lg:col-span-7 bg-neutral-900/60 border border-neutral-800 rounded-xl p-5 space-y-5">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
            <h3 className="text-sm font-bold text-white">Propose a One-Time Trade</h3>
            <span className="text-xs text-neutral-400">Live friend approval</span>
          </div>

          {!myTeam ? (
            <div className="py-10 text-center text-xs text-neutral-400">
              Pick a franchise to propose a trade.
            </div>
          ) : myTeam.tradeUsed ? (
            <div className="py-10 text-center space-y-2">
              <ShieldCheck className="w-9 h-9 text-neutral-600 mx-auto" />
              <div className="text-sm font-bold text-white">
                {myTeam.name} has already used its one-time trade.
              </div>
              <p className="text-xs text-neutral-400 max-w-md mx-auto">
                To keep the auction fair and competitive, each franchise is limited to one completed trade per room.
              </p>
            </div>
          ) : myTeam.playersBought.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <AlertCircle className="w-9 h-9 text-amber-400/70 mx-auto" />
              <div className="text-sm font-bold text-white">Buy at least 1 player first</div>
              <p className="text-xs text-neutral-400 max-w-md mx-auto">
                Once {myTeam.shortName} and another franchise have drafted players in the live auction, you can execute your one-time trade here.
              </p>
            </div>
          ) : eligibleTargetTeams.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Clock className="w-9 h-9 text-neutral-500 mx-auto" />
              <div className="text-sm font-bold text-white">Waiting for other teams to draft players</div>
              <p className="text-xs text-neutral-400 max-w-md mx-auto">
                No other eligible franchise (with unused trade & players bought) is available to trade with yet.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Two-column Swap Picker */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Your Side */}
                <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-400">{myTeam.shortName} Sends</span>
                    <span className="text-[11px] font-mono text-neutral-400 tabular-nums">
                      Purse: {formatMoney(myTeam.remainingPurse)}
                    </span>
                  </div>

                  <select
                    value={effectiveOfferedId}
                    onChange={(e) => setOfferedPlayerId(e.target.value)}
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  >
                    {myTeam.playersBought.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.role} · {formatMoney(p.soldPrice || p.basePrice)})
                      </option>
                    ))}
                  </select>

                  {offeredPlayer && (
                    <div className="text-[11px] text-neutral-400 flex items-center justify-between pt-1">
                      <span className="inline-flex items-center gap-1">
                        {offeredPlayer.role}
                        {offeredPlayer.isOverseas && <Globe className="w-3 h-3 text-sky-400" />}
                      </span>
                      <span className="font-mono font-bold text-amber-400">
                        {formatMoney(offeredPlayer.soldPrice || offeredPlayer.basePrice)}
                      </span>
                    </div>
                  )}
                </div>

                {/* Target Team Side */}
                <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-cyan-400">Receive From</span>
                    {targetTeam && (
                      <span className="text-[11px] font-mono text-neutral-400 tabular-nums">
                        Purse: {formatMoney(targetTeam.remainingPurse)}
                      </span>
                    )}
                  </div>

                  <select
                    value={effectiveTargetTeamId}
                    onChange={(e) => {
                      setTargetTeamId(e.target.value);
                      setRequestedPlayerId('');
                    }}
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  >
                    {eligibleTargetTeams.map((t) => {
                      const isHuman =
                        t.claimedByUserId &&
                        connectedUsers.some((u) => u.userId === t.claimedByUserId);
                      return (
                        <option key={t.id} value={t.id}>
                          {t.shortName} — {t.name} ({isHuman ? t.claimedByUserName : 'Unclaimed'})
                        </option>
                      );
                    })}
                  </select>

                  {targetTeam && (
                    <select
                      value={effectiveRequestedId}
                      onChange={(e) => setRequestedPlayerId(e.target.value)}
                      className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                    >
                      {targetTeam.playersBought.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.role} · {formatMoney(p.soldPrice || p.basePrice)})
                        </option>
                      ))}
                    </select>
                  )}

                  {requestedPlayer && (
                    <div className="text-[11px] text-neutral-400 flex items-center justify-between pt-1">
                      <span className="inline-flex items-center gap-1">
                        {requestedPlayer.role}
                        {requestedPlayer.isOverseas && <Globe className="w-3 h-3 text-sky-400" />}
                      </span>
                      <span className="font-mono font-bold text-cyan-400">
                        {formatMoney(requestedPlayer.soldPrice || requestedPlayer.basePrice)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Cash Adjustment Slider */}
              <div className="bg-neutral-950 border border-neutral-800 rounded-xl p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-neutral-300">Optional Purse Cash Sweetener</span>
                  <span className="font-mono font-bold text-amber-400 tabular-nums">
                    {cashAdjustment === 0
                      ? '₹0 (Even Swap)'
                      : cashAdjustment > 0
                      ? `${myTeam.shortName} pays +${formatMoney(cashAdjustment)}`
                      : `${targetTeam?.shortName} pays +${formatMoney(Math.abs(cashAdjustment))}`}
                  </span>
                </div>
                <input
                  type="range"
                  min={-500}
                  max={500}
                  step={25}
                  value={cashAdjustment}
                  onChange={(e) => setCashAdjustment(Number(e.target.value))}
                  className="w-full accent-amber-500"
                />
                <div className="flex justify-between text-[10px] text-neutral-500 font-mono">
                  <span>Request ₹5 Cr</span>
                  <span>Even Swap</span>
                  <span>Add ₹5 Cr</span>
                </div>
              </div>

              {/* Optional Short Note */}
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Optional note to the other franchise owner..."
                className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3.5 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-500"
              />

              {/* Validation Error if any */}
              {(!purseValid || !overseasValid) && (
                <p className="text-xs text-rose-400 font-medium">
                  {!purseValid
                    ? 'One of the teams does not have enough purse left for this cash adjustment.'
                    : 'This trade would exceed the 8 overseas player limit for one of the teams.'}
                </p>
              )}

              {outgoingOffers.length > 0 && (
                <div className="p-3 rounded-lg bg-neutral-950 border border-amber-500/30 flex items-center justify-between text-xs">
                  <span className="text-amber-300">
                    Waiting for {outgoingOffers[0].toTeamShortName} to respond to your offer ({outgoingOffers[0].offeredPlayerName} ↔ {outgoingOffers[0].requestedPlayerName})...
                  </span>
                  <button
                    type="button"
                    onClick={() => onCancelTrade(outgoingOffers[0].id)}
                    className="text-rose-400 hover:text-rose-300 font-semibold ml-3 shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              )}

              <button
                type="submit"
                disabled={!canSubmit}
                className="w-full py-3 bg-amber-500 hover:bg-amber-400 disabled:bg-neutral-800 disabled:text-neutral-500 text-neutral-950 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <ArrowLeftRight className="w-4 h-4" />
                <span>Send One-Time Trade Proposal</span>
              </button>
            </form>
          )}
        </div>

        {/* Right: 10-Team Trade Allowance Status & Completed Trade History */}
        <div className="lg:col-span-5 space-y-5">
          {/* League Trade Allowance */}
          <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
              Team Trade Allowance (1 Per Team)
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {teams.map((t) => {
                const isHuman =
                  t.claimedByUserId &&
                  connectedUsers.some((u) => u.userId === t.claimedByUserId);
                return (
                  <div
                    key={t.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-neutral-950 border border-neutral-800 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] font-black text-neutral-950"
                        style={{ backgroundColor: t.primaryColor }}
                      >
                        {t.shortName}
                      </span>
                      {isHuman ? (
                        <User className="w-3 h-3 text-cyan-400" />
                      ) : (
                        <Shield className="w-3 h-3 text-neutral-600" />
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-semibold ${
                        t.tradeUsed ? 'text-neutral-500' : 'text-emerald-400'
                      }`}
                    >
                      {t.tradeUsed ? 'Used' : '1 Left'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Completed Trades History */}
          <div className="bg-neutral-900/60 border border-neutral-800 rounded-xl p-5 space-y-3">
            <h3 className="text-xs font-bold text-neutral-300 uppercase tracking-wider">
              Completed Trades ({completedTrades.length})
            </h3>
            {completedTrades.length > 0 ? (
              <div className="space-y-2">
                {completedTrades.map((tr) => (
                  <div
                    key={tr.id}
                    className="p-3 rounded-lg bg-neutral-950 border border-neutral-800 text-xs space-y-1"
                  >
                    <div className="font-bold text-white">
                      {tr.fromTeamShortName} ({tr.offeredPlayerName}) ↔ {tr.toTeamShortName} ({tr.requestedPlayerName})
                    </div>
                    <div className="text-[11px] text-neutral-400">
                      {tr.cashAdjustment !== 0
                        ? `Cash adjustment: ${formatMoney(Math.abs(tr.cashAdjustment))}`
                        : 'Straight player swap'}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-neutral-500 py-4 text-center">
                No trades completed yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
