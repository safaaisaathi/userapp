import React, { useState, useEffect, useMemo } from 'react';
import { Sparkles, Calendar, MapPin, Quote, HandHeart, Check, ChevronRight, X } from 'lucide-react';
import { Language } from '../core/localization';
import { SEED_QUOTES, SEED_DRIVES } from '../core/seedData';
import { StorageService } from '../services/storageService';
import { CleanlinessDrive } from '../types';

interface CleanlinessDriveBannerProps {
  lang: Language;
}

function isDriveActiveToday(drive: CleanlinessDrive): boolean {
  if (!drive.isSeasonal || !drive.startMonthDay || !drive.endMonthDay) return true;
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayMd = `${mm}-${dd}`;
  return todayMd >= drive.startMonthDay && todayMd <= drive.endMonthDay;
}

export const CleanlinessDriveBanner: React.FC<CleanlinessDriveBannerProps> = ({ lang }) => {
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [driveIdx, setDriveIdx] = useState(0);
  const [dismissedDrive, setDismissedDrive] = useState(false);
  const [pledgedIds, setPledgedIds] = useState<string[]>(() => StorageService.getPledgedDriveIds());

  const activeDrives = useMemo(() => SEED_DRIVES.filter(isDriveActiveToday), []);

  useEffect(() => {
    const timer = setInterval(() => {
      setQuoteIdx(prev => (prev + 1) % SEED_QUOTES.length);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  const currentQuote = SEED_QUOTES[quoteIdx] || SEED_QUOTES[0];
  const currentDrive = activeDrives.length > 0 ? activeDrives[driveIdx % activeDrives.length] : null;
  const isPledged = currentDrive ? pledgedIds.includes(currentDrive.id) : false;

  const handleTogglePledge = () => {
    if (!currentDrive) return;
    const updated = StorageService.toggleDrivePledge(currentDrive.id);
    setPledgedIds(updated);
  };

  return (
    <div className="flex flex-col gap-2.5">
      {/* 1. Daily Swachh Bharat Quote Banner */}
      {currentQuote && (
        <div
          onClick={() => setQuoteIdx(prev => (prev + 1) % SEED_QUOTES.length)}
          className="cursor-pointer rounded-[20px] px-3.5 py-2.5 bg-[#EAF4E7] dark:bg-[#192B20] border border-[#1B7A3F]/25 flex items-start gap-2.5 active:scale-[0.99] transition"
          title="Tap for next Swachh Bharat quote"
        >
          <div className="w-7 h-7 rounded-full bg-[#1B7A3F] text-white flex items-center justify-center shrink-0 mt-0.5">
            <Quote className="w-3.5 h-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold text-[#14201A] dark:text-[#EAF2E6] leading-snug">
              {lang === 'gu' ? currentQuote.quoteGu : currentQuote.quoteEn}
            </p>
            <p className="text-[10px] font-semibold text-[#1B7A3F] dark:text-[#6DB36F] mt-0.5">
              — {lang === 'gu' ? currentQuote.authorGu : currentQuote.authorEn}
            </p>
          </div>
        </div>
      )}

      {/* 2. Date-Aware & Dismissible Cleanliness Drive Announcement */}
      {currentDrive && !dismissedDrive && (
        <div className="rounded-[24px] p-3.5 bg-gradient-to-r from-[#134E2B] via-[#1B7A3F] to-[#238B4B] text-white shadow-sm relative overflow-hidden flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F0873A] text-[#111A14] text-[10px] font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3 h-3" />
              <span>{lang === 'gu' ? currentDrive.badgeGu : currentDrive.badgeEn}</span>
            </span>

            <div className="flex items-center gap-1.5">
              {activeDrives.length > 1 && (
                <button
                  onClick={() => setDriveIdx(prev => (prev + 1) % activeDrives.length)}
                  className="text-[10px] font-semibold text-white/90 hover:text-white flex items-center gap-0.5 bg-white/15 px-2 py-0.5 rounded-full"
                >
                  <span>{lang === 'gu' ? 'આગળની ડ્રાઇવ' : 'Next'}</span>
                  <ChevronRight className="w-3 h-3" />
                </button>
              )}
              <button
                onClick={() => setDismissedDrive(true)}
                className="w-5 h-5 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center"
                title="Hide drive announcement"
                aria-label="Hide drive announcement"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div>
            <h4 className="text-xs sm:text-sm font-bold leading-snug">
              {lang === 'gu' ? currentDrive.titleGu : currentDrive.titleEn}
            </h4>
            <p className="text-[11px] text-white/85 mt-0.5 leading-snug line-clamp-2">
              {lang === 'gu' ? currentDrive.descGu : currentDrive.descEn}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/15">
            <div className="flex flex-col gap-0.5 text-[10px] text-white/90 min-w-0">
              <span className="flex items-center gap-1 truncate">
                <Calendar className="w-3 h-3 shrink-0 text-[#A8E5CB]" />
                <span>{currentDrive.dateLabel}</span>
              </span>
              <span className="flex items-center gap-1 truncate">
                <MapPin className="w-3 h-3 shrink-0 text-[#A8E5CB]" />
                <span className="truncate">{currentDrive.venue}</span>
              </span>
            </div>

            <button
              onClick={handleTogglePledge}
              className={`px-3 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1.5 shrink-0 transition active:scale-95 ${
                isPledged
                  ? 'bg-white text-[#1B7A3F] shadow'
                  : 'bg-[#111A14] hover:bg-black text-white'
              }`}
            >
              {isPledged ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'gu' ? 'જોડાયા' : 'Joined'} ({currentDrive.pledgeCount + 1})
                  </span>
                </>
              ) : (
                <>
                  <HandHeart className="w-3.5 h-3.5 text-[#F0873A]" />
                  <span>
                    {lang === 'gu' ? 'સહભાગી બનો' : 'Join Drive'} ({currentDrive.pledgeCount})
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
