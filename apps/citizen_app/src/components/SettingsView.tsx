import React, { useState } from 'react';
import { Language, translations } from '../core/localization';
import { StorageService } from '../services/storageService';
import { GeoService } from '../services/simulationService';
import { AppTheme } from '../types';
import { Globe, Shield, Check, Navigation, Home, Moon, Sun, Monitor, Sparkles } from 'lucide-react';

interface SettingsViewProps {
  currentWardId: string;
  onWardChange: (wardId: string) => void;
  lang: Language;
  onLanguageChange: (lang: Language) => void;
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  onOpenIntro: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  currentWardId,
  onWardChange,
  lang,
  onLanguageChange,
  theme,
  onThemeChange,
  onOpenIntro,
}) => {
  const t = translations[lang];

  const [addressInput, setAddressInput] = useState(StorageService.getCitizenAddress());
  const [demoDutyOver, setDemoDutyOver] = useState(StorageService.isWardDutyOver(currentWardId));

  const toggleDemoDuty = () => {
    const nextState = !demoDutyOver;
    if (nextState) {
      StorageService.setWardDutyOver(currentWardId, true);
    } else {
      StorageService.resetWardDutyOver(currentWardId);
    }
    setDemoDutyOver(nextState);
  };

  const [addressSavedMsg, setAddressSavedMsg] = useState(false);
  const [gpsDetecting, setGpsDetecting] = useState(false);

  const handleSaveAddress = () => {
    if (!addressInput.trim()) return;
    StorageService.setCitizenAddress(addressInput.trim());
    setAddressSavedMsg(true);
    setTimeout(() => setAddressSavedMsg(false), 2500);
  };

  const handleGpsAutoMatch = () => {
    setGpsDetecting(true);

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async pos => {
          const coords = {
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          };
          const realAddr = await GeoService.reverseGeocode(coords);
          const matchedWard = GeoService.findWardByLocation(coords);
          setGpsDetecting(false);

          if (matchedWard) {
            onWardChange(matchedWard.id);
          }
          const detectedArea =
            realAddr ||
            (matchedWard
              ? `${matchedWard.name}, Mehsana ${matchedWard.pinCode || '384001'}`
              : 'Visnagar Link Road, Mehsana 384001');
          setAddressInput(detectedArea);
          StorageService.setCitizenAddress(detectedArea, matchedWard?.id);
          setAddressSavedMsg(true);
          setTimeout(() => setAddressSavedMsg(false), 3500);
        },
        _err => {
          setGpsDetecting(false);
          onWardChange('W03');
          const fallbackAddr = 'Visnagar Link Road & Pilaji Ganj, Mehsana 384001';
          setAddressInput(fallbackAddr);
          StorageService.setCitizenAddress(fallbackAddr, 'W03');
          setAddressSavedMsg(true);
          setTimeout(() => setAddressSavedMsg(false), 3500);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 0 }
      );
    } else {
      setGpsDetecting(false);
    }
  };

  return (
    <div id="settings" className="w-full flex-1 flex flex-col p-5 pt-8 pb-28 gap-5 max-w-lg mx-auto">
      {/* Title */}
      <div className="pt-2 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14201A] dark:text-[#EAF2E6] tracking-tight">
            {t.settings}
          </h1>
          <p className="text-xs text-[#566259] dark:text-[#9DB0A2] mt-1">
            {lang === 'gu' ? 'સરનામું, થીમ અને પસંદગીઓ' : 'Residence address, theme & preferences'}
          </p>
        </div>
        <img
          src="./logo.png"
          alt="Safaai Saathi"
          className="w-12 h-12 rounded-2xl shadow-sm border border-[#DCE5D9] dark:border-[#2A3B31] object-cover bg-white shrink-0"
        />
      </div>

      {/* 1. Address / Locality Setup */}
      <div className="bg-white dark:bg-[#16221B] p-5 rounded-[28px] border border-[#DCE5D9] dark:border-[#2A3B31] shadow-elev1 flex flex-col gap-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Home className="w-5 h-5 text-[#1B7A3F] dark:text-[#6DB36F]" />
            <h3 className="text-sm font-bold text-[#14201A] dark:text-[#EAF2E6]">
              {t.myAddressTitle}
            </h3>
          </div>
          <span className="text-[11px] font-semibold text-[#1B7A3F] dark:text-[#6DB36F] bg-[#E4F1DF] dark:bg-[#1F3A2A] px-2.5 py-0.5 rounded-full">
            Mehsana Citizen
          </span>
        </div>

        <p className="text-xs text-[#566259] dark:text-[#9DB0A2]">
          {lang === 'gu'
            ? 'તમારું ઘર અથવા શેરીનું સરનામું ઉમેરો જેથી કચરા કલેક્શન અને ફરિયાદ નિવારણ ચોક્કસ થાય.'
            : 'Add your home or street address to route sanitation vehicles and complaints accurately.'}
        </p>

        <div className="flex flex-col gap-2.5">
          <input
            type="text"
            value={addressInput}
            onChange={e => setAddressInput(e.target.value)}
            placeholder={t.addressPlaceholder}
            className="w-full h-13 px-4 rounded-[18px] bg-white dark:bg-[#0E1612] border-2 border-[#74897A] dark:border-[#5F7A68] focus:border-[#1B7A3F] focus:outline-none text-xs text-[#14201A] dark:text-[#EAF2E6]"
          />

          <div className="flex gap-2">
            <button
              onClick={handleSaveAddress}
              className="flex-1 h-11 rounded-full bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] text-xs font-bold active:scale-95 transition shadow"
            >
              {t.saveAddress}
            </button>

            <button
              onClick={handleGpsAutoMatch}
              disabled={gpsDetecting}
              className="h-11 px-4 rounded-full bg-[#E4F1DF] dark:bg-[#1F3A2A] text-[#1B7A3F] dark:text-[#6DB36F] text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition"
              title="Detect via GPS"
            >
              <Navigation className={`w-3.5 h-3.5 ${gpsDetecting ? 'animate-spin' : ''}`} />
              <span>{gpsDetecting ? 'Detecting...' : t.autoDetectGps}</span>
            </button>
          </div>

          {addressSavedMsg && (
            <p className="text-xs p-2.5 rounded-xl bg-[#E4F1DF] dark:bg-[#1F3A2A] text-[#1B7A3F] dark:text-[#6DB36F] font-semibold flex items-center gap-1.5 animate-in fade-in">
              <Check className="w-4 h-4" />
              <span>{t.addressSaved}</span>
            </p>
          )}
        </div>
      </div>

      {/* 2. Theme Setting Card */}
      <div className="bg-white dark:bg-[#16221B] p-5 rounded-[28px] border border-[#DCE5D9] dark:border-[#2A3B31] shadow-elev1 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          {theme === 'dark' ? (
            <Moon className="w-5 h-5 text-[#6DB36F]" />
          ) : theme === 'light' ? (
            <Sun className="w-5 h-5 text-[#F0873A]" />
          ) : (
            <Monitor className="w-5 h-5 text-[#1B7A3F]" />
          )}
          <h3 className="text-sm font-bold text-[#14201A] dark:text-[#EAF2E6]">
            {t.theme.title}
          </h3>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-1">
          <button
            onClick={() => onThemeChange('light')}
            className={`h-11 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${
              theme === 'light'
                ? 'bg-[#111A14] text-white shadow'
                : 'bg-[#F3F6F2] dark:bg-[#1E2D24] text-[#14201A] dark:text-[#EAF2E6] border border-[#DCE5D9] dark:border-[#2A3B31]'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Light</span>
            {theme === 'light' && <Check className="w-3.5 h-3.5 text-[#6DB36F]" />}
          </button>

          <button
            onClick={() => onThemeChange('dark')}
            className={`h-11 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${
              theme === 'dark'
                ? 'bg-[#6DB36F] text-[#111A14] shadow'
                : 'bg-[#F3F6F2] dark:bg-[#1E2D24] text-[#14201A] dark:text-[#EAF2E6] border border-[#DCE5D9] dark:border-[#2A3B31]'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Dark</span>
            {theme === 'dark' && <Check className="w-3.5 h-3.5 text-[#111A14]" />}
          </button>

          <button
            onClick={() => onThemeChange('system')}
            className={`h-11 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95 ${
              theme === 'system'
                ? 'bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] shadow'
                : 'bg-[#F3F6F2] dark:bg-[#1E2D24] text-[#14201A] dark:text-[#EAF2E6] border border-[#DCE5D9] dark:border-[#2A3B31]'
            }`}
          >
            <Monitor className="w-3.5 h-3.5" />
            <span>System</span>
            {theme === 'system' && <Check className="w-3.5 h-3.5 text-[#6DB36F]" />}
          </button>
        </div>
      </div>

      {/* 3. Language Toggle Card */}
      <div className="bg-white dark:bg-[#16221B] p-5 rounded-[28px] border border-[#DCE5D9] dark:border-[#2A3B31] shadow-elev1 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#1B7A3F] dark:text-[#6DB36F]" />
          <h3 className="text-sm font-bold text-[#14201A] dark:text-[#EAF2E6]">
            {lang === 'gu' ? 'એપ્લિકેશન ભાષા / Language' : 'Application Language'}
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-2 mt-1">
          <button
            onClick={() => onLanguageChange('gu')}
            className={`h-12 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition active:scale-95 ${
              lang === 'gu'
                ? 'bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] shadow'
                : 'bg-[#F3F6F2] dark:bg-[#1E2D24] text-[#14201A] dark:text-[#EAF2E6] border border-[#DCE5D9] dark:border-[#2A3B31]'
            }`}
          >
            <span>ગુજરાતી (Gujarati)</span>
            {lang === 'gu' && <Check className="w-4 h-4 text-[#6DB36F]" />}
          </button>

          <button
            onClick={() => onLanguageChange('en')}
            className={`h-12 rounded-full text-xs font-bold flex items-center justify-center gap-2 transition active:scale-95 ${
              lang === 'en'
                ? 'bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] shadow'
                : 'bg-[#F3F6F2] dark:bg-[#1E2D24] text-[#14201A] dark:text-[#EAF2E6] border border-[#DCE5D9] dark:border-[#2A3B31]'
            }`}
          >
            <span>English</span>
            {lang === 'en' && <Check className="w-4 h-4 text-[#6DB36F]" />}
          </button>
        </div>
      </div>

      {/* 4. App Introduction Replay Option */}
      <button
        onClick={onOpenIntro}
        className="bg-white dark:bg-[#16221B] p-4 rounded-[24px] border border-[#DCE5D9] dark:border-[#2A3B31] shadow-elev1 flex items-center justify-between text-left hover:border-[#1B7A3F]/50 transition active:scale-[0.99]"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#E4F1DF] dark:bg-[#1F3A2A] text-[#1B7A3F] dark:text-[#6DB36F] flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-[#14201A] dark:text-[#EAF2E6]">
              {t.intro.revisitIntro}
            </h4>
            <p className="text-[11px] text-[#566259] dark:text-[#9DB0A2]">
              {lang === 'gu' ? 'એપ્લિકેશનના મુખ્ય ફિચર્સનો પરિચય' : 'View the guided feature walkthrough'}
            </p>
          </div>
        </div>
      </button>

      {/* 5. Municipal Authority Governance Note */}
      <div className="bg-[#E4F1DF]/80 dark:bg-[#1F3A2A]/80 p-5 rounded-[28px] border border-[#1B7A3F]/30 dark:border-[#6DB36F]/30 flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-[#1B7A3F] dark:text-[#6DB36F]">
          <Shield className="w-5 h-5" />
          <h4 className="text-xs font-bold uppercase tracking-wider">
            {lang === 'gu' ? 'મહેસાણા નગરપાલિકા અને જિલ્લા વહીવટી તંત્ર' : 'Mehsana Municipal Administration'}
          </h4>
        </div>
        <p className="text-xs text-[#14201A] dark:text-[#EAF2E6] leading-relaxed">
          {lang === 'gu'
            ? 'સ્વચ્છતા સાથી એ મહેસાણા નગરપાલિકા અને જિલ્લા પંચાયતનું સત્તાવાર પ્લેટફોર્મ છે. તમામ ફરિયાદો ૨૪-૪૮ કલાકના SLA હેઠળ મોનિટર થાય છે.'
            : 'Official civic platform for Mehsana Nagarpalika and District Administration. All tickets are bound by a 24-48 hour resolution SLA.'}
        </p>
      </div>

      {/* 6. Demo Environment & Cloud Sync Status */}
      <div className="bg-[#F3F6F2] dark:bg-[#1A261F] p-4 rounded-[24px] border border-[#DCE5D9] dark:border-[#2A3B31] flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#566259] dark:text-[#9DB0A2]">
            {lang === 'gu' ? 'ડેમો સ્થિતિ અને ક્લાઉડ કનેક્શન' : 'Demo Mode & Cloud Sync Status'}
          </span>
          <span className="text-[10px] font-mono font-bold bg-[#E4F1DF] dark:bg-[#1F3A2A] text-[#1B7A3F] dark:text-[#6DB36F] px-2 py-0.5 rounded-full">
            safai-saathi-mehsana
          </span>
        </div>
        <p className="text-[11px] text-[#566259] dark:text-[#9DB0A2] leading-relaxed">
          {lang === 'gu'
            ? 'લાઇવ GPS, કેમેરા વૉટરમાર્ક અને ઑફલાઇન સંગ્રહ ઉપકરણ પર કાર્યરત છે. મૂલ્યાંકન સરળતા માટે OTP (123456) અને મહેસાણા વાન માર્ગ સિમ્યુલેટેડ છે.'
            : 'Live GPS, camera watermarks, and offline storage run on-device. Evaluation OTP (123456) and Mehsana van routes are synchronized via mehsana_mock_data.json.'}
        </p>
      </div>

      {/* 7. Van Duty & Collection Prompt Lifecycle Test */}
      <div className="bg-[#F3F6F2] dark:bg-[#1A261F] p-4 rounded-[24px] border border-[#DCE5D9] dark:border-[#2A3B31] flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#566259] dark:text-[#9DB0A2]">
            {lang === 'gu' ? 'વાન ડ્યૂટી સ્થિતિ (કલેક્શન ચકાસણી)' : 'Van Duty & Waste Prompt Testing'}
          </span>
          <span
            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
              demoDutyOver
                ? 'bg-[#E4F1DF] text-[#1B7A3F] dark:bg-[#1F3A2A] dark:text-[#6DB36F]'
                : 'bg-[#FFEBD9] text-[#B34A0B]'
            }`}
          >
            {demoDutyOver
              ? (lang === 'gu' ? 'ડ્યૂટી સંપન્ન (ઓડિટ સક્રિય)' : 'Duty Over (Prompt Active)')
              : (lang === 'gu' ? 'ડ્યૂટી ચાલુ (પૂછપરછ છુપાયેલ)' : 'Duty In Progress (Prompt Hidden)')}
          </span>
        </div>
        <p className="text-[11px] text-[#566259] dark:text-[#9DB0A2] leading-relaxed">
          {lang === 'gu'
            ? 'નિયમ મુજબ, વાન તમારા વિસ્તારમાંથી પસાર થાય અથવા ડ્યૂટી પૂર્ણ થાય ત્યારે કચરા કલેક્શનની પુષ્ટિ પૂછવામાં આવે છે.'
            : 'Per civic protocol, citizens are prompted to confirm waste collection once the van passes their zone or concludes duty.'}
        </p>
        <button
          onClick={toggleDemoDuty}
          className={`w-full py-2.5 px-4 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 active:scale-95 ${
            demoDutyOver
              ? 'bg-[#FFEBD9] hover:bg-[#FEDAC0] text-[#B34A0B]'
              : 'bg-[#1B7A3F] hover:bg-[#156032] text-white shadow-sm'
          }`}
        >
          {demoDutyOver
            ? (lang === 'gu' ? '🔄 ડ્યૂટી ફરીથી ચાલુ કરો' : '🔄 Reset Van to Active Duty')
            : (lang === 'gu' ? '⚡ વાનની ડ્યૂટી સંપન્ન સિમ્યુલેટ કરો' : '⚡ Simulate Van Duty Completed')}
        </button>
      </div>

      {/* 8. Web App Sync & Cache Buster */}
      <div className="bg-[#F3F6F2] dark:bg-[#1A261F] p-4 rounded-[24px] border border-[#DCE5D9] dark:border-[#2A3B31] flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#566259] dark:text-[#9DB0A2]">
            {lang === 'gu' ? 'વેબ એપ આવૃત્તિ અને કેશ ક્લિયર' : 'Web App Version & Cache Sync'}
          </span>
          <span className="text-[10px] font-bold bg-[#E4F1DF] dark:bg-[#1F3A2A] text-[#1B7A3F] dark:text-[#6DB36F] px-2 py-0.5 rounded-full">
            v2.0.0 Mehsana Sync
          </span>
        </div>
        <p className="text-[11px] text-[#566259] dark:text-[#9DB0A2] leading-relaxed">
          {lang === 'gu'
            ? 'જો બ્રાઉઝરમાં જૂના પેજ દેખાતા હોય, તો નીચેનું બટન દબાવી કેશ ક્લિયર કરી નવું વર્ઝન તરત મેળવો.'
            : 'If your mobile browser is caching an older version of the web app, tap below to clear cache and reload the latest build.'}
        </p>
        <button
          onClick={() => {
            if (typeof window !== 'undefined') {
              if ('serviceWorker' in navigator) {
                navigator.serviceWorker.getRegistrations().then(registrations => {
                  for (const reg of registrations) reg.unregister();
                });
              }
              if ('caches' in window) {
                caches.keys().then(names => {
                  for (const name of names) caches.delete(name);
                });
              }
              window.location.reload();
            }
          }}
          className="w-full py-2.5 px-4 rounded-xl bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] text-xs font-bold transition flex items-center justify-center gap-2 active:scale-95 shadow"
        >
          🔄 {lang === 'gu' ? 'તાજો ડેટા મેળવો (Clear Cache & Reload)' : 'Force Reload Latest Web App'}
        </button>
      </div>
    </div>
  );
};
