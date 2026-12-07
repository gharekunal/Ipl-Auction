import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Send,
  ArrowRight,
  ArrowLeft,
  Shield,
  Gavel,
  FastForward,
  ArrowLeftRight,
  X,
  Heart,
  Zap,
} from 'lucide-react';
import { ChatMessage, Team } from '../types/auction';

interface DiscordChatPanelProps {
  messages: ChatMessage[];
  teams: Team[];
  currentUserId: string;
  onlineCount: number;
  onSendMessage: (text: string) => void;
  onInspectTeam?: (teamId: string) => void;
}

type ChatFilter = 'all' | 'sales' | 'chat';

function formatShortPrice(lakhs: number): string {
  if (lakhs >= 100) {
    const cr = lakhs / 100;
    const rounded = Number(cr.toFixed(2));
    return `₹${rounded}Cr`;
  }
  return `₹${lakhs}L`;
}

export const DiscordChatPanel: React.FC<DiscordChatPanelProps> = ({
  messages,
  teams,
  currentUserId,
  onSendMessage,
  onInspectTeam,
}) => {
  const [input, setInput] = useState('');
  const [filter, setFilter] = useState<ChatFilter>('all');
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const filteredMessages = useMemo(() => {
    if (filter === 'sales') {
      return messages.filter(
        (m) =>
          m.kind === 'player_sold' ||
          m.kind === 'player_unsold' ||
          m.kind === 'bid_placed' ||
          m.kind === 'trade_completed' ||
          m.kind === 'set_skipped'
      );
    }
    if (filter === 'chat') {
      return messages.filter(
        (m) => m.kind === 'user' || m.kind === 'join' || m.kind === 'leave' || m.kind === 'team_select'
      );
    }
    return messages;
  }, [messages, filter]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [filteredMessages.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSendMessage(input.trim());
    setInput('');
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col bg-[#0e0e11]">
      {/* Subtle Filter Strip */}
      <div className="px-3 py-1.5 border-b border-neutral-800/80 flex items-center justify-between gap-2 bg-[#121215] shrink-0">
        <span className="text-[11px] font-bold text-neutral-400">Live Auction Feed</span>

        <div className="flex items-center gap-0.5 bg-[#0a0a0c] p-0.5 rounded-md border border-neutral-800/90 shrink-0">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'sales', label: 'Sales' },
              { id: 'chat', label: 'Chat' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors ${
                filter === tab.id
                  ? 'bg-amber-400/20 text-amber-400'
                  : 'text-neutral-400 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable PlayAuctionGame / Discord Message Stream */}
      <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-3 py-2.5 space-y-2 text-xs overscroll-contain">
        {filteredMessages.length === 0 ? (
          <div className="py-10 text-center space-y-1 text-neutral-500">
            <p className="text-xs font-semibold text-neutral-400">No messages yet</p>
            <p className="text-[11px]">Joins, bids, SOLD cards, and friend chat appear here live.</p>
          </div>
        ) : (
          filteredMessages.map((msg) => {
            const liveTeam = msg.teamId ? teams.find((t) => t.id === msg.teamId) : null;
            const teamColor = liveTeam?.primaryColor || msg.teamColor || '#facc15';
            const teamCity = liveTeam?.city || msg.teamCity || msg.teamName || msg.teamShortName || 'Team';
            const teamInitial = liveTeam?.logoInitial || (teamCity ? teamCity.slice(0, 1).toUpperCase() : 'T');
            const initialTextDark = liveTeam?.id === 'csk';

            // 1. JOIN EVENT (Exact Reference: green arrow + green bold name + joined)
            if (msg.kind === 'join') {
              return (
                <div key={msg.id} className="flex items-center gap-2 py-0.5 text-xs">
                  <ArrowRight className="w-3.5 h-3.5 text-green-400 shrink-0" />
                  <span className="font-bold text-green-400">{msg.userName}</span>
                  <span className="text-neutral-400">joined</span>
                </div>
              );
            }

            // 2. LEAVE EVENT
            if (msg.kind === 'leave') {
              return (
                <div key={msg.id} className="flex items-center gap-2 py-0.5 text-xs">
                  <ArrowLeft className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="font-bold text-neutral-300">{msg.userName}</span>
                  <span className="text-neutral-500">left</span>
                </div>
              );
            }

            // 3. TEAM SELECTED (Exact Reference: shield + bold name + selected + colored City)
            if (msg.kind === 'team_select') {
              return (
                <div key={msg.id} className="flex items-center gap-2 py-0.5 text-xs flex-wrap">
                  <Shield className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-bold text-white">{msg.userName}</span>
                  <span className="text-neutral-400">selected</span>
                  <button
                    type="button"
                    onClick={() => msg.teamId && onInspectTeam?.(msg.teamId)}
                    className="font-bold hover:underline"
                    style={{ color: teamColor }}
                  >
                    {teamCity}
                  </button>
                </div>
              );
            }

            // 4. LIVE BID PLACED LINE (Exact Reference: 🔨 Lucknow bid 6.8Cr for Ben Stokes)
            if (msg.kind === 'bid_placed') {
              return (
                <div key={msg.id} className="flex items-center gap-2 py-0.5 text-xs flex-wrap">
                  <Gavel className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="font-bold" style={{ color: teamColor }}>
                    {teamCity}
                  </span>
                  <span className="text-neutral-400">bid</span>
                  <span className="font-mono font-extrabold text-white tabular-nums">
                    {typeof msg.meta?.price === 'number' ? formatShortPrice(msg.meta.price) : ''}
                  </span>
                  <span className="text-neutral-400">for</span>
                  <span className="font-bold text-white">{msg.meta?.playerName}</span>
                </div>
              );
            }

            // 5. EXACT REFERENCE SOLD CARD TEMPLATE (Video 2 00:00-00:05 & 00:24)
            if (msg.kind === 'player_sold') {
              return (
                <button
                  key={msg.id}
                  type="button"
                  onClick={() => msg.teamId && onInspectTeam?.(msg.teamId)}
                  className="w-full text-left rounded-xl bg-[#16161b] hover:bg-[#1a1a20] border border-neutral-800/90 border-l-4 px-3 py-2.5 transition-colors flex items-start gap-2.5"
                  style={{ borderLeftColor: teamColor }}
                >
                  {/* Circular Team Avatar */}
                  <div
                    className="w-8 h-8 rounded-full flex items-center justify-center font-black text-xs shrink-0 mt-0.5 shadow-sm"
                    style={{
                      backgroundColor: teamColor,
                      color: initialTextDark ? '#09090b' : '#ffffff',
                    }}
                  >
                    {teamInitial}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0 space-y-1">
                    {/* Line 1: Manager Name + City Pill | Green SOLD Pill */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                        <span className="text-xs font-extrabold text-white truncate">
                          {msg.userName || teamCity}
                        </span>
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold leading-none shrink-0"
                          style={{
                            backgroundColor: `${teamColor}33`,
                            color: initialTextDark ? '#facc15' : teamColor,
                          }}
                        >
                          {teamCity}
                        </span>
                      </div>

                      <span className="px-1.5 py-0.5 rounded bg-green-500/15 border border-green-500/35 text-green-400 text-[9px] font-black uppercase tracking-wider flex items-center gap-1 shrink-0">
                        <Gavel className="w-2.5 h-2.5" /> SOLD
                      </span>
                    </div>

                    {/* Line 2: Heart/Player Name -> Green Price */}
                    <div className="flex items-center gap-1.5 flex-wrap text-xs">
                      <Heart
                        className="w-3 h-3 shrink-0 fill-current"
                        style={{ color: teamColor }}
                      />
                      <span
                        className="font-bold"
                        style={{ color: initialTextDark ? '#fde047' : teamColor }}
                      >
                        {msg.meta?.playerName || msg.text}
                      </span>
                      <span className="text-neutral-500">→</span>
                      {typeof msg.meta?.price === 'number' && (
                        <span className="font-mono font-extrabold text-green-400 tabular-nums">
                          {formatShortPrice(msg.meta.price)}
                        </span>
                      )}
                    </div>

                    {/* Line 3: Pundit / Franchise Welcome Tagline */}
                    {msg.meta?.tagline && (
                      <p className="text-[11px] text-neutral-400 italic leading-snug">
                        {msg.meta.tagline}
                      </p>
                    )}
                  </div>
                </button>
              );
            }

            // 6. EXACT REFERENCE UNSOLD SINGLE LINE (✕ Daryl Mitchell went UNSOLD)
            if (msg.kind === 'player_unsold') {
              return (
                <div key={msg.id} className="flex items-center gap-2 py-0.5 text-xs">
                  <X className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                  <span className="font-bold text-rose-400">
                    {msg.meta?.playerName || msg.text}
                  </span>
                  <span className="text-neutral-500">went UNSOLD</span>
                </div>
              );
            }

            // 7. SET SKIPPED
            if (msg.kind === 'set_skipped') {
              return (
                <div key={msg.id} className="flex items-center gap-2 py-1 px-2 rounded-lg bg-neutral-900/80 border border-neutral-800 text-[11px] text-amber-300">
                  <FastForward className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="truncate">{msg.text}</span>
                </div>
              );
            }

            // 8. TRADE COMPLETED
            if (msg.kind === 'trade_completed') {
              return (
                <div
                  key={msg.id}
                  className="rounded-xl bg-[#16161b] border border-neutral-800 border-l-4 border-l-cyan-400 p-2.5 space-y-1"
                >
                  <div className="text-[10px] font-black uppercase tracking-wider text-cyan-400 flex items-center gap-1">
                    <ArrowLeftRight className="w-3 h-3" /> 1-Time Trade Completed
                  </div>
                  <div className="text-xs font-bold text-white">
                    {msg.meta?.fromTeamShortName} ({msg.meta?.offeredPlayerName}) ↔{' '}
                    {msg.meta?.toTeamShortName} ({msg.meta?.requestedPlayerName})
                  </div>
                </div>
              );
            }

            // 9. SYSTEM NOTICE (e.g. ⚡ Auction has started!, pause, settings)
            if (msg.kind === 'system') {
              const isStart = msg.text.includes('Auction has started');
              return (
                <div
                  key={msg.id}
                  className={`flex items-center gap-2 py-0.5 text-xs ${
                    isStart ? 'font-bold text-amber-400' : 'text-neutral-400'
                  }`}
                >
                  {isStart && <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0 fill-current" />}
                  <span>{msg.text.replace(/^⚡\s*/, '')}</span>
                </div>
              );
            }

            // 10. USER CHAT MESSAGE
            const isMe = msg.userId === currentUserId;
            return (
              <div key={msg.id} className="flex items-start gap-2 py-0.5">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 mt-0.5"
                  style={{
                    backgroundColor: liveTeam ? teamColor : '#3f3f46',
                    color: liveTeam && initialTextDark ? '#09090b' : '#ffffff',
                  }}
                >
                  {liveTeam ? teamInitial : (msg.userName || 'M').slice(0, 1).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0 leading-snug">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`font-bold text-xs ${isMe ? 'text-amber-400' : 'text-white'}`}>
                      {msg.userName || 'Manager'}
                    </span>
                    {liveTeam && (
                      <span
                        className="px-1 py-0.5 rounded text-[9px] font-bold leading-none"
                        style={{
                          backgroundColor: `${teamColor}33`,
                          color: initialTextDark ? '#facc15' : teamColor,
                        }}
                      >
                        {teamCity}
                      </span>
                    )}
                  </div>
                  <p className="text-neutral-200 text-xs mt-0.5 break-words">{msg.text}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Exact Reference Composer ("Say something...") */}
      <form
        onSubmit={handleSubmit}
        className="p-2 border-t border-neutral-800/90 bg-[#121215] flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Say something..."
          className="flex-1 bg-[#1b1b20] border border-neutral-800 rounded-xl px-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-amber-400"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="p-2 bg-[#1b1b20] hover:bg-amber-400 hover:text-black disabled:opacity-40 text-amber-400 border border-neutral-800 rounded-xl transition-colors shrink-0"
          aria-label="Send message"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
