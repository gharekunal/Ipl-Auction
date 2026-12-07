import React, { useState, useEffect } from 'react';
import { Copy, Check, X, PlusCircle, Crown } from 'lucide-react';
import { Team, RoomUser } from '../types/auction';

interface RoomModalProps {
  isOpen: boolean;
  onClose: () => void;
  roomId: string;
  onJoinRoom: (newRoomId: string, userName: string, teamId: string | null) => void;
  teams: Team[];
  myTeam: Team | null;
  onClaimTeam: (teamId: string) => void;
  connectedUsers: RoomUser[];
  currentUserName: string;
  onUpdateUserName: (name: string) => void;
}

export const RoomModal: React.FC<RoomModalProps> = ({
  isOpen,
  onClose,
  roomId,
  onJoinRoom,
  teams,
  myTeam,
  onClaimTeam,
  connectedUsers,
  currentUserName,
  onUpdateUserName,
}) => {
  const [inputRoomId, setInputRoomId] = useState(roomId);
  const [userNameInput, setUserNameInput] = useState(currentUserName);
  const [mode, setMode] = useState<'join' | 'create'>('join');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setInputRoomId(roomId);
  }, [roomId]);

  useEffect(() => {
    setUserNameInput(currentUserName);
  }, [currentUserName]);

  if (!isOpen) return null;

  const handleCopyLink = () => {
    const url = `${window.location.origin}/room/${roomId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const generateRoomCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let randomCode = '';
    for (let i = 0; i < 6; i++) {
      randomCode += chars[Math.floor(Math.random() * chars.length)];
    }
    return randomCode;
  };

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = userNameInput.trim() || currentUserName;
    if (cleanName !== currentUserName) {
      onUpdateUserName(cleanName);
    }

    if (mode === 'create') {
      const freshCode = generateRoomCode();
      onJoinRoom(freshCode, cleanName, myTeam?.id || null);
      return;
    }

    const targetCode = inputRoomId.trim().toUpperCase();
    if (targetCode && targetCode !== roomId) {
      onJoinRoom(targetCode, cleanName, myTeam?.id || null);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 overflow-y-auto">
      <form
        onSubmit={handleConfirm}
        className="bg-[#121212] border border-neutral-800 rounded-2xl max-w-md w-full p-5 space-y-5 shadow-2xl relative my-6"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-neutral-400 hover:text-white bg-neutral-900 hover:bg-neutral-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        {/* PlayAuctionGame Hero Title */}
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-neutral-400 mb-1">
            <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
            Ready for the IPL auction
          </div>
          <h2 className="text-xl font-black text-white tracking-tight">
            Play the IPL auction <span className="text-[#FACC15]">with friends</span>
          </h2>
        </div>

        {/* Your Name */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-neutral-300 block">Your name</label>
          <input
            type="text"
            value={userNameInput}
            onChange={(e) => setUserNameInput(e.target.value)}
            placeholder="Enter your name"
            maxLength={28}
            className="w-full bg-[#1a1a1c] border border-neutral-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-[#FACC15] font-medium"
          />
        </div>

        {/* Exact 5-Column Single-Letter Circle Picker */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-neutral-300 block">Pick your team</label>
          <div className="grid grid-cols-5 gap-2">
            {teams.map((team) => {
              const isSelected = myTeam?.id === team.id;
              const isTakenByOther = Boolean(
                team.claimedByUserId &&
                  !isSelected &&
                  connectedUsers.some((u) => u.userId === team.claimedByUserId)
              );

              return (
                <button
                  key={team.id}
                  type="button"
                  disabled={isTakenByOther}
                  onClick={() => onClaimTeam(team.id)}
                  className={`p-1.5 rounded-xl flex flex-col items-center gap-1 transition-all ${
                    isSelected
                      ? 'ring-2 ring-[#FACC15] bg-[#FACC15]/15'
                      : isTakenByOther
                      ? 'opacity-40 cursor-not-allowed'
                      : 'hover:bg-neutral-800/70'
                  }`}
                >
                  <span
                    className="w-10 h-10 rounded-full flex items-center justify-center font-black text-sm shadow-sm"
                    style={{
                      backgroundColor: team.primaryColor,
                      color: team.id === 'csk' ? '#09090b' : '#ffffff',
                    }}
                  >
                    {team.logoInitial}
                  </span>
                  <span className="text-[10px] font-semibold text-neutral-200 truncate max-w-full">
                    {team.city}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Exact PlayAuctionGame "How do you want to play?" */}
        <div className="space-y-2">
          <label className="text-xs font-semibold text-neutral-300 block">How do you want to play?</label>
          <div className="space-y-2">
            <div
              role="button"
              tabIndex={0}
              onClick={() => setMode('join')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setMode('join');
                }
              }}
              className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                mode === 'join'
                  ? 'border-[#FACC15]/70 bg-[#FACC15]/10'
                  : 'border-neutral-800 bg-[#18181b] hover:border-neutral-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      mode === 'join' ? 'border-[#FACC15]' : 'border-neutral-600'
                    }`}
                  >
                    {mode === 'join' && <span className="w-2 h-2 rounded-full bg-[#FACC15]" />}
                  </span>
                  <span className="text-xs font-bold text-white">Join a room</span>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopyLink();
                  }}
                  className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1"
                >
                  {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>

              {mode === 'join' && (
                <div className="mt-2.5 pl-6" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="text"
                    value={inputRoomId}
                    onChange={(e) => setInputRoomId(e.target.value.toUpperCase())}
                    placeholder="Room code (e.g. ESZGY5)"
                    className="w-full bg-neutral-950 border border-neutral-800 rounded-lg px-3 py-1.5 text-xs font-mono uppercase text-white focus:outline-none focus:border-[#FACC15]"
                  />
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMode('create')}
              className={`w-full text-left p-3 rounded-xl border transition-all flex items-start gap-2 ${
                mode === 'create'
                  ? 'border-[#FACC15]/70 bg-[#FACC15]/10'
                  : 'border-neutral-800 bg-[#18181b] hover:border-neutral-700'
              }`}
            >
              <span
                className={`w-4 h-4 rounded-full border-2 flex items-center justify-center mt-0.5 shrink-0 ${
                  mode === 'create' ? 'border-[#FACC15]' : 'border-neutral-600'
                }`}
              >
                {mode === 'create' && <span className="w-2 h-2 rounded-full bg-[#FACC15]" />}
              </span>
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  Start my own room
                  <Crown className="w-3 h-3 text-[#FACC15]" />
                </div>
                <p className="text-[11px] text-neutral-400 mt-0.5">
                  You are the host. Control purse budget, bid timer & pause.
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Yellow Primary CTA (Exact PlayAuctionGame style) */}
        <button
          type="submit"
          className="w-full py-3 bg-[#FACC15] hover:bg-yellow-300 text-black font-extrabold text-sm rounded-xl shadow-lg shadow-yellow-500/15 transition-all flex items-center justify-center gap-2"
        >
          {mode === 'create' ? (
            <>
              <PlusCircle className="w-4 h-4" /> Create Room as Host
            </>
          ) : inputRoomId.trim().toUpperCase() !== roomId ? (
            `Join Room ${inputRoomId.trim().toUpperCase()}`
          ) : (
            'Continue to Room'
          )}
        </button>
      </form>
    </div>
  );
};
