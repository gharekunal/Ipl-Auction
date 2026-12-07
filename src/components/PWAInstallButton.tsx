import React, { useState } from 'react';
import { Download, Smartphone, X, Share, PlusSquare, WifiOff, Package } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Automatically hide when already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="px-2 py-1 rounded-lg bg-[#FACC15]/15 hover:bg-[#FACC15]/25 border border-[#FACC15]/40 text-[#FACC15] text-[11px] font-bold flex items-center gap-1 transition-colors shrink-0"
        title="Install as Mobile or Desktop App"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden sm:inline">{isInstallable ? 'Install App' : 'Get App'}</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#121212] border border-neutral-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#FACC15]/15 border border-[#FACC15]/35 text-[#FACC15] flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-white">Install IPL Auction App</h3>
                  <p className="text-[11px] text-neutral-400">Works fullscreen on Android, iPhone & PC</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="bg-[#18181b] border border-neutral-800 rounded-xl p-3.5 space-y-2 text-xs text-neutral-300">
                <p className="font-bold text-white">Install on iPhone / iPad (Safari)</p>
                <ol className="space-y-2 list-decimal list-inside text-neutral-300">
                  <li className="leading-relaxed">
                    Tap the <Share className="w-3.5 h-3.5 inline text-amber-400 mx-0.5" />{' '}
                    <strong className="text-white">Share</strong> button in Safari&apos;s bottom bar.
                  </li>
                  <li className="leading-relaxed">
                    Scroll down and tap <PlusSquare className="w-3.5 h-3.5 inline text-amber-400 mx-0.5" />{' '}
                    <strong className="text-white">Add to Home Screen</strong>.
                  </li>
                  <li className="leading-relaxed">
                    Tap <strong className="text-white">Add</strong> to launch IPL Auction like a native app.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="bg-[#18181b] border border-neutral-800 rounded-xl p-3.5 space-y-2 text-xs text-neutral-300">
                <p className="font-bold text-white">1. Install Directly on Android / Desktop</p>
                <p className="leading-relaxed text-neutral-400">
                  Open your deployed app link in <strong className="text-white">Chrome</strong> or{' '}
                  <strong className="text-white">Edge</strong>, then tap the browser menu{' '}
                  <strong className="text-white">(⋮) → Install app / Add to Home screen</strong> (or click the{' '}
                  <strong className="text-[#FACC15]">Install App</strong> button once opened outside a preview frame).
                </p>
              </div>
            )}

            <div className="bg-[#18181b] border border-neutral-800 rounded-xl p-3.5 space-y-1.5 text-xs text-neutral-300">
              <p className="font-bold text-white flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-green-400" />
                2. Generate a Shareable Android APK (Free)
              </p>
              <p className="leading-relaxed text-neutral-400">
                This app is now a compliant PWA with manifest, service worker, and 192/512px icons. Paste your deployed URL into{' '}
                <strong className="text-white">pwabuilder.com</strong> to package a free installable Android <strong className="text-white">.apk</strong> for your friends.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#FACC15] hover:bg-yellow-300 text-black font-extrabold text-xs transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-500 text-black px-3 py-2 text-xs font-bold shadow-xl">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Reconnecting when network returns</span>
    </div>
  );
};
