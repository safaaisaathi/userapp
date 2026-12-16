import React from 'react';
import { CheckCircle2, XCircle, Truck, Sparkles } from 'lucide-react';
import { Language } from '../core/localization';
import { Van, Ward, CitizenCollectionFeedback } from '../types';

interface PostPickupVerificationCardProps {
  lang: Language;
  ward: Ward;
  van?: Van;
  todayFeedback: CitizenCollectionFeedback | null;
  isPromptActive: boolean;
  onConfirmCollected: () => void;
  onReportMissed: () => void;
  onDismiss?: () => void;
}

export const PostPickupVerificationCard: React.FC<PostPickupVerificationCardProps> = ({
  lang,
  ward,
  van,
  todayFeedback,
  isPromptActive,
  onConfirmCollected,
  onReportMissed,
  onDismiss,
}) => {
  // Already answered today -> show compact audit confirmation badge
  if (todayFeedback) {
    const isCollected = todayFeedback.collectionStatus === 'collected';
    const isNoGarbage = todayFeedback.collectionStatus === 'no_garbage_today';
    return (
      <div
        className={`rounded-[22px] p-3 border flex items-center justify-between gap-2.5 ${
          isCollected || isNoGarbage
            ? 'bg-[#E4F1DF]/80 dark:bg-[#1B3324]/80 border-[#1B7A3F]/30 text-[#1B7A3F] dark:text-[#6DB36F]'
            : 'bg-[#FFEBD9]/90 dark:bg-[#3A2414]/80 border-[#F0873A]/40 text-[#B34A0B] dark:text-[#F5A15F]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
              isCollected || isNoGarbage ? 'bg-[#1B7A3F] text-white' : 'bg-[#B34A0B] text-white'
            }`}
          >
            {isCollected || isNoGarbage ? (
              <CheckCircle2 className="w-4 h-4" />
            ) : (
              <XCircle className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">
              {isCollected
                ? lang === 'gu'
                  ? 'આજનું કચરા કલેક્શન: હા (ચકાસાયેલ)'
                  : 'Today’s Pickup Confirmed: Yes, Collected'
                : isNoGarbage
                ? lang === 'gu'
                  ? 'નોંધાયેલ: આજે ઘરમાં કચરો નહોતો'
                  : 'Logged: No Household Garbage Today'
                : lang === 'gu'
                ? 'વાન ચૂકી ગઈ — ફરિયાદ નોંધાયેલ'
                : 'Missed Pickup Logged & Escalated'}
            </p>
            <p className="text-[10px] opacity-80 truncate">
              {van?.plateNo || 'GJ-02-GV-2401'} • {lang === 'gu' ? ward.nameGu : ward.name}
            </p>
          </div>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 dark:bg-black/30 shrink-0">
          ☁️ Synced
        </span>
      </div>
    );
  }

  if (!isPromptActive) return null;

  return (
    <div className="rounded-[24px] p-4 bg-gradient-to-br from-[#FFF9EC] to-[#E9F5E6] dark:from-[#1D2D23] dark:to-[#16221B] border-2 border-[#1B7A3F]/40 shadow-md flex flex-col gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#1B7A3F] text-white flex items-center justify-center shrink-0 shadow-sm">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-wider bg-[#1B7A3F] text-white px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" />
                <span>{lang === 'gu' ? 'પોસ્ટ-પિકઅપ ચકાસણી' : 'Post-Pickup Check'}</span>
              </span>
              <span className="text-[10px] font-mono font-bold text-[#566259] dark:text-[#9DB0A2]">
                {van?.plateNo || 'GJ-02-GV-2401'}
              </span>
            </div>
            <h4 className="text-xs sm:text-sm font-bold text-[#14201A] dark:text-[#EAF2E6] mt-1">
              {lang === 'gu'
                ? 'વાન તમારા વિસ્તારમાંથી પસાર થઈ છે — શું કચરો લેવામાં આવ્યો?'
                : 'Van passed your area — Was your household waste collected?'}
            </h4>
          </div>
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-xs text-[#566259] hover:text-black dark:text-[#9DB0A2] px-1.5 py-0.5 rounded"
            title="Dismiss"
          >
            ✕
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <button
          onClick={onConfirmCollected}
          className="h-11 rounded-full bg-[#1B7A3F] hover:bg-[#156031] text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow active:scale-95 transition"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{lang === 'gu' ? 'હા, કચરો આપ્યો' : 'Yes, Collected'}</span>
        </button>

        <button
          onClick={onReportMissed}
          className="h-11 rounded-full bg-[#FFEBD9] hover:bg-[#FEDAC0] text-[#B34A0B] border border-[#F0873A]/50 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
        >
          <XCircle className="w-4 h-4 shrink-0" />
          <span>{lang === 'gu' ? 'ના, ચૂકી ગઈ' : 'No, Missed'}</span>
        </button>
      </div>
    </div>
  );
};
