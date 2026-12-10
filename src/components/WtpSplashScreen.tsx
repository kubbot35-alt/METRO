import { useEffect, useState } from 'react';
import { sharedWebAudioManager } from '../audio/AudioManager';

export interface IWtpSplashScreenProps {
  readonly onFinish: () => void;
}

export function WtpSplashScreen({ onFinish }: IWtpSplashScreenProps) {
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('Inicjalizacja silnika 3D i systemu audio...');
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    let t1: number, t2: number, t3: number, t4: number;

    t1 = window.setTimeout(() => {
      setProgress(45);
      setStatusText('Ładowanie tekstur PBR i biblioteki shaderów...');
    }, 400);

    t2 = window.setTimeout(() => {
      setProgress(85);
      setStatusText('Synchronizacja bazy stacji i rozkładów WTP...');
    }, 850);

    t3 = window.setTimeout(() => {
      setProgress(100);
      setStatusText('Gotowe! Uruchamianie Hubu...');
    }, 1250);

    t4 = window.setTimeout(() => {
      setFadingOut(true);
      const finishTimer = window.setTimeout(() => {
        onFinish();
      }, 380);
      return () => clearTimeout(finishTimer);
    }, 1450);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, [onFinish]);

  const handleSkip = () => {
    sharedWebAudioManager.unlock();
    setFadingOut(true);
    window.setTimeout(() => {
      onFinish();
    }, 300);
  };

  return (
    <div
      data-testid="wtp-splash-screen"
      onClick={handleSkip}
      onKeyDown={handleSkip}
      tabIndex={0}
      role="button"
      aria-label="Pomijaj ekran ładowania"
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#05080f] px-4 select-none outline-none transition-all duration-400 ${
        fadingOut ? 'opacity-0 scale-105 pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-25">
        <div className="absolute top-1/4 left-1/4 h-96 w-96 rounded-full bg-[#0066cc]/20 blur-[120px]" />
        <div className="absolute bottom-1/4 right-1/4 h-96 w-96 rounded-full bg-[#e63946]/20 blur-[120px]" />
      </div>

      <div className="relative z-10 flex flex-col items-center max-w-md w-full space-y-6 text-center">
        {/* Logo Icon */}
        <div className="relative flex items-center justify-center">
          <div className="h-20 w-20 rounded-2xl bg-[#d61f2c] border-2 border-[#f5c71a] flex items-center justify-center shadow-2xl animate-pulse">
            <span className="font-display text-2xl font-black tracking-tighter text-[#f5c71a]">WTP</span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="font-mono-tabular text-[11px] uppercase tracking-[0.25em] text-[#f5c71a] font-extrabold">
            WARSZAWSKI TRANSPORT PUBLICZNY
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-50 tracking-tight">
            WTP WARSZAWA SIMULATOR
          </h1>
          <p className="font-mono-tabular text-xs text-slate-400">
            v2.0 – METRO WARSZAWSKIE (M1, M2, M3)
          </p>
        </div>

        {/* Progress Bar & Status */}
        <div className="w-full space-y-2 pt-4">
          <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden border border-slate-700/60 shadow-inner">
            <div
              className="h-full bg-gradient-to-r from-[#0066cc] via-[#f5c71a] to-[#e63946] transition-all duration-300 rounded-full"
              style={{ width: `${progress}%` }}
            />
          </div>
          <p className="font-mono-tabular text-[11px] text-slate-300">
            {statusText}
          </p>
        </div>

        <p className="font-mono-tabular text-[10px] text-slate-400 pt-2">
          [Kliknij lub naciśnij dowolny klawisz, aby pominąć]
        </p>
      </div>
    </div>
  );
}
