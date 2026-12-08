import React, { useEffect, useState } from 'react';
import { INSITE_COMPANY } from '../types/portal';

interface SplashScreenProps {
  onComplete: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ onComplete }) => {
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setFading(true), 2100);
    const doneTimer = window.setTimeout(() => onComplete(), 2550);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      data-testid="splash-screen"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-black transition-opacity duration-500 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center gap-5 px-6 text-center animate-splash-logo">
        <img
          src={INSITE_COMPANY.logoPath}
          alt="InSite Build logo"
          className="w-28 h-28 sm:w-32 sm:h-32 object-contain"
          referrerPolicy="no-referrer"
        />
        <div className="space-y-1">
          <p className="font-display text-xl font-bold tracking-tight text-white">
            InSite Build
          </p>
          <p className="text-xs tracking-wide text-neutral-400">
            Engineers &amp; Contractors · Mumbai
          </p>
        </div>
        <div className="w-16 h-0.5 bg-neutral-800 overflow-hidden rounded-full mt-2">
          <div className="h-full bg-[#FF0000] w-full origin-left transition-transform duration-[2000ms]" />
        </div>
      </div>
    </div>
  );
};
