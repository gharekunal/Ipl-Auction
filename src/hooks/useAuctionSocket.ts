import { useEffect, useRef, useState, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { ChatMessage, HammerStage, RoomState } from '../types/auction';
import { auctionAudio } from '../utils/audio';

interface UseAuctionSocketProps {
  roomId: string | null;
  enabled: boolean;
  userId: string;
  userName: string;
  teamId: string | null;
  initialSettings?: { bidTimerSeconds?: number; startingPurse?: number } | null;
}

export interface ToastNotice {
  id: string;
  message: string;
  type: 'info' | 'sold' | 'bid' | 'unsold' | 'trade' | 'error';
}

export function useAuctionSocket({
  roomId,
  enabled,
  userId,
  userName,
  teamId,
  initialSettings,
}: UseAuctionSocketProps) {
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [lastNotification, setLastNotification] = useState<ToastNotice | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevHammerStageRef = useRef<HammerStage>('bidding');
  const prevCountdownRef = useRef<number>(10);

  // Refs keep latest values without tearing down the WebSocket connection
  const userNameRef = useRef<string>(userName);
  const teamIdRef = useRef<string | null>(teamId);
  const initialSettingsRef = useRef(initialSettings);
  userNameRef.current = userName;
  teamIdRef.current = teamId;
  initialSettingsRef.current = initialSettings;

  const showToast = useCallback((message: string, type: ToastNotice['type']) => {
    setLastNotification({ id: `${Date.now()}`, message, type });
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setLastNotification(null);
    }, 4500);
  }, []);

  // Immediate HTTP bootstrap so the room renders right away even while WebSocket handshakes
  useEffect(() => {
    if (!enabled || !roomId) {
      setRoomState(null);
      setChatMessages([]);
      setIsConnected(false);
      setConnectionError(null);
      return;
    }

    let cancelled = false;
    fetch(`/api/rooms/${encodeURIComponent(roomId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: RoomState | null) => {
        if (!cancelled && data && data.roomId) {
          setRoomState((prev) => prev || data);
          if (Array.isArray(data.chatMessages)) {
            setChatMessages((prev) => (prev.length > 0 ? prev : data.chatMessages));
          }
        }
      })
      .catch(() => {
        // WebSocket connect handles errors/retries
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, roomId]);

  const connect = useCallback(() => {
    if (typeof window === 'undefined' || !enabled || !roomId) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setIsConnected(true);
      setConnectionError(null);
      ws.send(
        JSON.stringify({
          type: 'join_room',
          roomId,
          userId,
          userName: userNameRef.current,
          teamId: teamIdRef.current,
          ...(initialSettingsRef.current || {}),
        })
      );
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        const { type, state } = data;

        if (type === 'error_toast' && data.message) {
          showToast(data.message, 'error');
          return;
        }

        // Lightweight 1-second timer tick
        if (type === 'timer_tick' && typeof data.countdown === 'number') {
          setRoomState((prev) =>
            prev
              ? {
                  ...prev,
                  countdown: data.countdown,
                  hammerStage: data.hammerStage ?? prev.hammerStage,
                }
              : prev
          );

          if (data.countdown <= 5 && data.countdown > 0 && data.countdown !== prevCountdownRef.current) {
            auctionAudio.playTick(data.countdown <= 2);
          }
          prevCountdownRef.current = data.countdown;

          if (data.hammerStage && data.hammerStage !== prevHammerStageRef.current) {
            prevHammerStageRef.current = data.hammerStage;
          }
          return;
        }

        // Ultra-fast O(1) delta update when any player taps BID (zero lag for 6+ simultaneous phones!)
        if (type === 'bid_delta' && typeof data.currentBid === 'number') {
          auctionAudio.playPaddleRaise();
          prevCountdownRef.current = data.countdown ?? prevCountdownRef.current;
          prevHammerStageRef.current = data.hammerStage ?? 'bidding';

          setRoomState((prev) => {
            if (!prev) return prev;
            const incomingMsg: ChatMessage | undefined = data.chatMessage;
            const nextChat =
              incomingMsg && !prev.chatMessages?.some((m) => m.id === incomingMsg.id)
                ? [...(prev.chatMessages || []).slice(-149), incomingMsg]
                : prev.chatMessages;

            return {
              ...prev,
              currentBid: data.currentBid,
              currentBidderTeamId: data.currentBidderTeamId,
              currentBidderTeamName: data.currentBidderTeamName,
              currentBidderUserId: data.currentBidderUserId,
              countdown: data.countdown ?? prev.countdown,
              hammerStage: data.hammerStage ?? prev.hammerStage,
              passPlayerVotes: Array.isArray(data.passPlayerVotes)
                ? data.passPlayerVotes
                : prev.passPlayerVotes,
              biddingHistory: data.bid
                ? [...prev.biddingHistory.slice(-24), data.bid]
                : prev.biddingHistory,
              chatMessages: nextChat,
            };
          });

          if (data.chatMessage) {
            const incoming: ChatMessage = data.chatMessage;
            setChatMessages((prev) => {
              if (prev.some((m) => m.id === incoming.id)) return prev;
              return [...prev.slice(-149), incoming];
            });
          }
          return;
        }

        // Lightweight delta chat broadcast (idempotent by id)
        if (type === 'chat_broadcast' && data.message) {
          const incoming: ChatMessage = data.message;
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev.slice(-149), incoming];
          });
          setRoomState((prev) => {
            if (!prev) return prev;
            if (prev.chatMessages?.some((m) => m.id === incoming.id)) return prev;
            return {
              ...prev,
              chatMessages: [...(prev.chatMessages || []).slice(-149), incoming],
            };
          });
          return;
        }

        if (state) {
          setRoomState(state);
          if (Array.isArray(state.chatMessages)) {
            setChatMessages(state.chatMessages);
          }

          if (type === 'bid_placed') {
            auctionAudio.playPaddleRaise();
          } else if (type === 'player_sold' && data.player) {
            const teamCity = data.teamCity || data.teamName || 'Team';
            auctionAudio.playSoldFanfare({
              playerName: data.player.name,
              teamCity,
              priceLakhs: data.soldPrice,
            });
            try {
              confetti({
                particleCount: 70,
                spread: 75,
                startVelocity: 32,
                origin: { y: 0.28 },
                colors: ['#22c55e', '#facc15', '#ec4899', '#3b82f6', '#f97316', '#a855f7'],
              });
            } catch {
              // Ignore confetti canvas errors
            }
            const priceStr =
              data.soldPrice >= 100
                ? `₹${Number((data.soldPrice / 100).toFixed(2))} Cr`
                : `₹${data.soldPrice} L`;
            showToast(`SOLD! ${data.player.name} to ${teamCity} for ${priceStr}`, 'sold');
          } else if (type === 'player_unsold' && data.player) {
            auctionAudio.playUnsoldBuzzer(data.player.name);
            showToast(`${data.player.name} went UNSOLD`, 'unsold');
          } else if (type === 'set_skipped') {
            showToast(`Skipped ${data.skippedSet} (${data.skippedCount} players bypassed)`, 'info');
          } else if (type === 'trade_proposed' && data.trade) {
            showToast(
              `Trade Offer: ${data.trade.fromTeamShortName} offers ${data.trade.offeredPlayerName} for ${data.trade.requestedPlayerName}`,
              'trade'
            );
          } else if (type === 'trade_completed' && data.trade) {
            auctionAudio.playSoldFanfare();
            showToast(
              `TRADE DONE! ${data.trade.fromTeamShortName} ↔ ${data.trade.toTeamShortName}: ${data.trade.offeredPlayerName} swapped for ${data.trade.requestedPlayerName}`,
              'trade'
            );
          } else if (type === 'trade_rejected' && data.reason) {
            showToast(data.reason, 'info');
          } else if (type === 'final_evaluation_ready') {
            auctionAudio.playSoldFanfare();
            showToast('Final Squad Standings Ready!', 'sold');
          } else if (type === 'auction_paused') {
            showToast('Auction paused by host.', 'info');
          } else if (type === 'auction_resumed') {
            showToast('Auction resumed by host!', 'bid');
          } else if (type === 'settings_updated' && data.summary) {
            showToast(`Room settings updated: ${data.summary}`, 'info');
          }

          prevCountdownRef.current = state.countdown;
          prevHammerStageRef.current = state.hammerStage;
        }
      } catch (err) {
        console.error('WebSocket parse error:', err);
      }
    };

    ws.onclose = () => {
      setIsConnected(false);
      reconnectTimeoutRef.current = setTimeout(() => {
        connect();
      }, 2000);
    };

    ws.onerror = () => {
      setConnectionError('Reconnecting to live auction server...');
      ws.close();
    };
  }, [enabled, roomId, userId, showToast]);

  useEffect(() => {
    if (!enabled || !roomId) return;
    connect();
    return () => {
      if (reconnectTimeoutRef.current) clearTimeout(reconnectTimeoutRef.current);
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [connect, enabled, roomId]);

  const send = useCallback(
    (payload: Record<string, unknown>) => {
      if (roomId && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ roomId, userId, ...payload }));
      }
    },
    [roomId, userId]
  );

  const placeBid = useCallback(() => send({ type: 'place_bid', teamId: teamIdRef.current }), [send]);
  const claimTeam = useCallback((newTeamId: string) => send({ type: 'claim_team', teamId: newTeamId }), [send]);
  const updateUserName = useCallback(
    (newUserName: string) => {
      if (newUserName.trim()) {
        send({ type: 'update_user_name', userName: newUserName.trim() });
      }
    },
    [send]
  );
  const startAuction = useCallback(() => send({ type: 'start_auction' }), [send]);
  const pauseAuction = useCallback(() => send({ type: 'pause_auction' }), [send]);
  const skipPlayer = useCallback(() => send({ type: 'skip_player' }), [send]);
  const votePassPlayer = useCallback(() => send({ type: 'vote_pass_player', teamId: teamIdRef.current }), [send]);
  const skipCurrentSet = useCallback(() => send({ type: 'skip_current_set' }), [send]);
  const voteSkipSet = useCallback(() => send({ type: 'vote_skip_set', teamId: teamIdRef.current }), [send]);
  const toggleSkipQueueSet = useCallback((setName: string) => send({ type: 'toggle_skip_queue_set', setName }), [send]);
  const selectNextPlayer = useCallback((playerId: string) => send({ type: 'select_next_player', playerId }), [send]);
  const toggleBot = useCallback((enabledFlag: boolean) => send({ type: 'toggle_bot', enabled: enabledFlag }), [send]);
  const updateRoomSettings = useCallback(
    (settings: { bidTimerSeconds?: number; startingPurse?: number }) =>
      send({ type: 'update_room_settings', ...settings }),
    [send]
  );
  const finishAuction = useCallback(() => send({ type: 'finish_auction' }), [send]);
  const quickSimAndFinish = useCallback(() => send({ type: 'quick_sim_and_finish' }), [send]);
  const retryFinalEvaluation = useCallback(() => send({ type: 'retry_final_evaluation' }), [send]);
  const resetAuction = useCallback(() => send({ type: 'reset_auction' }), [send]);

  const proposeTrade = useCallback(
    (params: {
      fromTeamId: string;
      toTeamId: string;
      offeredPlayerId: string;
      requestedPlayerId: string;
      cashAdjustment: number;
      note?: string;
    }) => send({ type: 'propose_trade', ...params }),
    [send]
  );

  const respondTrade = useCallback(
    (tradeId: string, accept: boolean) => send({ type: 'respond_trade', tradeId, accept }),
    [send]
  );

  const cancelTrade = useCallback((tradeId: string) => send({ type: 'cancel_trade', tradeId }), [send]);

  const sendChatMessage = useCallback(
    (text: string) => {
      if (text.trim()) {
        send({
          type: 'chat_message',
          userName: userNameRef.current,
          teamId: teamIdRef.current,
          text: text.trim(),
        });
      }
    },
    [send]
  );

  return {
    roomState,
    isConnected,
    connectionError,
    lastNotification,
    chatMessages,
    placeBid,
    claimTeam,
    updateUserName,
    startAuction,
    pauseAuction,
    skipPlayer,
    votePassPlayer,
    skipCurrentSet,
    voteSkipSet,
    toggleSkipQueueSet,
    selectNextPlayer,
    toggleBot,
    updateRoomSettings,
    finishAuction,
    quickSimAndFinish,
    retryFinalEvaluation,
    resetAuction,
    proposeTrade,
    respondTrade,
    cancelTrade,
    sendChatMessage,
  };
}
