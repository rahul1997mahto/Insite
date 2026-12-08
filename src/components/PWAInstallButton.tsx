import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  label: string;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ label, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white text-xs font-semibold text-neutral-900 hover:bg-neutral-100 transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
          compact ? 'px-2.5 py-1.5' : 'px-3.5 py-2'
        }`}
        aria-label={label}
      >
        {isIOS ? <Smartphone className="w-3.5 h-3.5 text-[#FF0000]" /> : <Download className="w-3.5 h-3.5 text-[#FF0000]" />}
        <span>{label}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 border border-neutral-200 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3 id="pwa-install-title" className="text-lg font-bold text-neutral-950">
                Install InSite Build App
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-2 rounded-lg text-neutral-500 hover:bg-neutral-100 min-h-[40px] min-w-[40px] flex items-center justify-center"
                aria-label="Close install instructions"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2.5 text-sm text-neutral-700 leading-relaxed">
              {isIOS ? (
                <>
                  <p>1. Open this portal in <strong>Safari</strong> on iPhone or iPad.</p>
                  <p>2. Tap the <strong>Share</strong> icon in the bottom toolbar.</p>
                  <p>3. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                </>
              ) : (
                <>
                  <p>1. Open this portal in <strong>Chrome</strong> or Edge on Android / Desktop.</p>
                  <p>2. Tap the browser menu (<strong>⋮</strong>) and choose <strong>Install App</strong> or <strong>Add to Home Screen</strong>.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-black py-2.5 text-sm font-semibold text-white hover:bg-neutral-800 transition-colors min-h-[44px]"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
