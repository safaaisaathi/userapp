import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Ward, Van, CitizenCollectionFeedback } from '../types';
import { Language, translations } from '../core/localization';
import { ContourCard } from './ContourCard';
import { CivicHabitTips } from './CivicHabitTips';
import { CleanlinessDriveBanner } from './CleanlinessDriveBanner';
import { PostPickupVerificationCard } from './PostPickupVerificationCard';
import { GeoService, LocationCoords } from '../services/simulationService';
import { CONSTANTS } from '../core/constants';
import {
  AlertOctagon,
  LocateFixed,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Globe,
  CheckCircle2,
  Truck,
  Star,
} from 'lucide-react';
import { StorageService } from '../services/storageService';
import L from 'leaflet';

interface MapShellProps {
  ward: Ward;
  vans: Van[];
  userLocation: LocationCoords | null;
  lang: Language;
  onReportMissedVan: () => void;
  hasReportedMissed: boolean;
  onOpenPostCollection: () => void;
  showPostPickupPrompt: boolean;
  onConfirmPickupYes: () => void;
  onDismissPostPickupPrompt: () => void;
  onOpenServices: (section: 'bulk' | 'rating') => void;
  onSelectWard?: (ward: Ward) => void;
  onToggleLang?: () => void;
  onOpenSettings?: () => void;
  onFullscreenToggle?: (isFullscreen: boolean) => void;
}

export const MapShell: React.FC<MapShellProps> = ({
  ward,
  vans,
  userLocation,
  lang,
  onReportMissedVan,
  hasReportedMissed,
  onOpenPostCollection,
  showPostPickupPrompt,
  onConfirmPickupYes,
  onDismissPostPickupPrompt,
  onOpenServices,
  onSelectWard,
  onToggleLang,
  onOpenSettings,
  onFullscreenToggle,
}) => {
  const t = translations[lang];
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const wardCirclesGroupRef = useRef<L.LayerGroup | null>(null);
  const vansGroupRef = useRef<L.LayerGroup | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);

  const [isFullscreenMap, setIsFullscreenMap] = useState(
    () => typeof window !== 'undefined' && window.location.hash === '#map-expanded'
  );
  const isDraggingRef = useRef<boolean>(false);
  const startYRef = useRef<number>(0);
  const prevWardIdRef = useRef<string>(ward.id);

  const [isCollectedToday, setIsCollectedToday] = useState(StorageService.isGarbageCollectedToday(ward.id));
  const [todayFeedback, setTodayFeedback] = useState<CitizenCollectionFeedback | null>(() =>
    StorageService.getTodayFeedbackStatus(ward.id)
  );
  const [isDutyOver, setIsDutyOver] = useState(StorageService.isWardDutyOver(ward.id));
  const [allWards, setAllWards] = useState<Ward[]>(() => StorageService.getWards());

  useEffect(() => {
    const handleWardsUpdate = () => setAllWards(StorageService.getWards());
    window.addEventListener('safai_sathi_wards_updated', handleWardsUpdate);
    return () => window.removeEventListener('safai_sathi_wards_updated', handleWardsUpdate);
  }, []);

  useEffect(() => {
    setIsCollectedToday(StorageService.isGarbageCollectedToday(ward.id));
    setTodayFeedback(StorageService.getTodayFeedbackStatus(ward.id));
    setIsDutyOver(StorageService.isWardDutyOver(ward.id));

    const handleCollectionUpdate = () => {
      setIsCollectedToday(StorageService.isGarbageCollectedToday(ward.id));
      setTodayFeedback(StorageService.getTodayFeedbackStatus(ward.id));
    };
    const handleDutyUpdate = () => setIsDutyOver(StorageService.isWardDutyOver(ward.id));

    window.addEventListener('safai_sathi_collection_updated', handleCollectionUpdate);
    window.addEventListener('safai_sathi_ward_duty_updated', handleDutyUpdate);

    return () => {
      window.removeEventListener('safai_sathi_collection_updated', handleCollectionUpdate);
      window.removeEventListener('safai_sathi_ward_duty_updated', handleDutyUpdate);
    };
  }, [ward.id]);

  // Active designated household van (1 van displayed on Citizen Map)
  const activeVan = vans.find(v => v.routeId === ward.routeId && v.status === 'on_shift') || vans[0];
  const vanDistance = activeVan
    ? GeoService.getDistanceMeters(activeVan.lastLocation, userLocation || ward.center)
    : 0;
  const etaMinutes = GeoService.calculateEtaMinutes(vanDistance, activeVan?.lastLocation.speedKmph);
  const isNear = vanDistance <= CONSTANTS.ARRIVAL_ALERT_RADIUS_M;

  // Initialize Leaflet Map on Mehsana center
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (!leafletMapRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [ward.center.lat, ward.center.lng],
        zoom: 13,
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      }).addTo(map);

      wardCirclesGroupRef.current = L.layerGroup().addTo(map);
      vansGroupRef.current = L.layerGroup().addTo(map);
      leafletMapRef.current = map;
    }
  }, []);

  // Draw / update Mehsana Ward boundary polygons
  useEffect(() => {
    if (!leafletMapRef.current || !wardCirclesGroupRef.current) return;
    const map = leafletMapRef.current;
    const group = wardCirclesGroupRef.current;
    group.clearLayers();

    allWards.forEach(w => {
      const isSelected = w.id === ward.id;
      const wardDisplayName = lang === 'gu' ? w.nameGu : w.name;
      const shortName = wardDisplayName.split(' - ')[0];

      let layer: L.Polygon | L.Circle;
      if (w.polygon && w.polygon.length >= 3) {
        layer = L.polygon(w.polygon, {
          color: isSelected ? '#1B7A3F' : 'rgba(100, 116, 139, 0.40)',
          weight: isSelected ? 3.5 : 1.2,
          dashArray: isSelected ? '6, 6' : '5, 6',
          fillColor: isSelected ? '#2ECC71' : '#94A3B8',
          fillOpacity: isSelected ? 0.28 : 0.04,
          smoothFactor: 1,
        }).addTo(group);
      } else {
        layer = L.circle([w.center.lat, w.center.lng], {
          radius: w.radiusM || 1200,
          color: isSelected ? '#1B7A3F' : 'rgba(148, 163, 184, 0.35)',
          weight: isSelected ? 3 : 1,
          dashArray: '5, 6',
          fillColor: isSelected ? '#2ECC71' : '#CBD5E1',
          fillOpacity: isSelected ? 0.25 : 0.03,
        }).addTo(group);
      }

      layer.on('click', () => {
        if (onSelectWard) onSelectWard(w);
      });

      layer.on('mouseover', (e: any) => {
        if (!isSelected) e.target.setStyle({ fillOpacity: 0.14, weight: 1.8, color: '#1B7A3F' });
      });
      layer.on('mouseout', (e: any) => {
        if (!isSelected) e.target.setStyle({ fillOpacity: 0.04, weight: 1.2, color: 'rgba(100, 116, 139, 0.40)' });
      });

      const wardLabelHtml = isSelected
        ? `
          <div style="background:linear-gradient(135deg,#1B7A3F 0%,#145E30 100%);color:#fff;font-size:11px;font-weight:800;padding:4px 10px;border-radius:20px;white-space:nowrap;box-shadow:0 4px 14px rgba(27,122,63,0.45);border:2px solid #fff;display:flex;align-items:center;gap:5px;cursor:pointer;">
            <span>📍</span>
            <span>${shortName}</span>
            <span style="background:rgba(255,255,255,0.25);font-size:9px;padding:1px 6px;border-radius:10px;font-weight:700;">${lang === 'gu' ? 'તમારો વિસ્તાર' : 'Your Ward'}</span>
          </div>
        `
        : `
          <div style="background:rgba(255,255,255,0.82);color:#64748B;font-size:10px;font-weight:600;padding:2px 7px;border-radius:12px;white-space:nowrap;box-shadow:0 1px 3px rgba(0,0,0,0.06);border:1px solid rgba(203,213,225,0.7);cursor:pointer;opacity:0.78;">
            ${shortName}
          </div>
        `;

      const wardLabelIcon = L.divIcon({
        className: isSelected ? 'ward-label-marker-selected' : 'ward-label-marker-dim',
        html: wardLabelHtml,
        iconAnchor: isSelected ? [55, 16] : [35, 12],
        iconSize: isSelected ? [110, 32] : [70, 24],
      });

      const marker = L.marker([w.center.lat, w.center.lng], {
        icon: wardLabelIcon,
        zIndexOffset: isSelected ? 500 : 100,
      }).addTo(group);

      marker.on('click', () => {
        if (onSelectWard) onSelectWard(w);
      });
    });

    if (prevWardIdRef.current !== ward.id) {
      prevWardIdRef.current = ward.id;
      map.flyTo([ward.center.lat, ward.center.lng], 13, { duration: 0.8 });
    }
  }, [ward.id, lang, onSelectWard, allWards]);

  useEffect(() => {
    if (leafletMapRef.current) {
      const timer = setTimeout(() => leafletMapRef.current?.invalidateSize(), 350);
      return () => clearTimeout(timer);
    }
  }, [isFullscreenMap]);

  // Render Single Designated Active Van Marker
  useEffect(() => {
    if (!leafletMapRef.current || !vansGroupRef.current) return;
    const group = vansGroupRef.current;
    group.clearLayers();

    const singleVan = activeVan || vans[0];
    if (singleVan) {
      const vanPos: [number, number] = [singleVan.lastLocation.lat, singleVan.lastLocation.lng];
      const vanIconHtml = `
        <div class="relative flex flex-col items-center">
          <div class="bg-white px-2.5 py-0.5 rounded-full text-[10px] font-extrabold text-[#14201A] shadow-md border border-[#DCE5D9] mb-1 whitespace-nowrap animate-bounce">
            ${isNear ? '🚨 ' + (lang === 'gu' ? 'નજીક છે' : 'Arriving') : etaMinutes + ' ' + t.etaMinutes}
          </div>
          <div class="relative w-10 h-10 rounded-full bg-[#1B7A3F] border-2 border-white shadow-lg flex items-center justify-center text-white">
            <span class="text-base select-none">🚛</span>
            <span class="absolute inset-0 rounded-full border-2 border-[#1B7A3F] animate-ping opacity-60"></span>
          </div>
          <div class="bg-[#14201A]/90 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md mt-1 shadow-sm border border-white/20 whitespace-nowrap tracking-tight">
            ${singleVan.plateNo}
          </div>
        </div>
      `;

      L.marker(vanPos, {
        icon: L.divIcon({
          className: 'active-van-marker',
          html: vanIconHtml,
          iconSize: [60, 76],
          iconAnchor: [30, 76],
        }),
        zIndexOffset: 1000,
      }).addTo(group);
    }
  }, [vans, activeVan?.id, etaMinutes, isNear, lang, t.etaMinutes]);

  // Update User Hardware GPS Location Marker
  useEffect(() => {
    if (!leafletMapRef.current || !userLocation) return;
    const map = leafletMapRef.current;
    const pos: [number, number] = [userLocation.lat, userLocation.lng];

    const userIcon = L.divIcon({
      className: 'custom-user-marker',
      html: `
        <div class="relative w-6 h-6 flex items-center justify-center">
          <span class="absolute inset-0 rounded-full bg-[#F0873A] opacity-30 animate-ping"></span>
          <div class="w-4 h-4 rounded-full bg-[#F0873A] border-2 border-white shadow-md"></div>
        </div>
      `,
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    if (userMarkerRef.current) {
      userMarkerRef.current.setLatLng(pos);
    } else {
      userMarkerRef.current = L.marker(pos, { icon: userIcon }).addTo(map);
    }
  }, [userLocation]);

  const handleRecenter = () => {
    if (!leafletMapRef.current || !activeVan) return;
    leafletMapRef.current.flyTo([activeVan.lastLocation.lat, activeVan.lastLocation.lng], 14, {
      duration: 0.8,
    });
  };

  const setSheetState = useCallback(
    (collapsed: boolean) => {
      setIsFullscreenMap(collapsed);
      if (onFullscreenToggle) onFullscreenToggle(collapsed);
      if (sheetRef.current) {
        sheetRef.current.style.transition = 'transform 0.38s cubic-bezier(0.16, 1, 0.3, 1)';
        sheetRef.current.style.transform = collapsed ? 'translateY(calc(100% - 140px))' : 'translateY(0px)';
      }
    },
    [onFullscreenToggle]
  );

  const handleDragStart = (clientY: number) => {
    isDraggingRef.current = true;
    startYRef.current = clientY;
    if (sheetRef.current) sheetRef.current.style.transition = 'none';
  };

  const handleDragMove = (clientY: number) => {
    if (!isDraggingRef.current || !sheetRef.current) return;
    const deltaY = clientY - startYRef.current;
    const sheetHeight = sheetRef.current.offsetHeight || window.innerHeight * 0.78;
    const maxCollapse = sheetHeight - 140;

    if (!isFullscreenMap) {
      if (deltaY > 0) {
        sheetRef.current.style.transform = `translateY(${Math.min(maxCollapse, deltaY)}px)`;
      } else {
        sheetRef.current.style.transform = `translateY(${deltaY * 0.2}px)`;
      }
    } else {
      const currentY = Math.max(0, Math.min(maxCollapse, maxCollapse + deltaY));
      sheetRef.current.style.transform = `translateY(${currentY}px)`;
    }
  };

  const handleDragEnd = (clientY: number) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const deltaY = clientY - startYRef.current;
    const sheetHeight = sheetRef.current?.offsetHeight || window.innerHeight * 0.78;

    if (!isFullscreenMap) {
      if (deltaY > sheetHeight * 0.5) setSheetState(true);
      else setSheetState(false);
    } else {
      if (deltaY < -40) setSheetState(false);
      else setSheetState(true);
    }
  };

  const cardSubtitle = isDutyOver
    ? isCollectedToday
      ? lang === 'gu'
        ? 'આજનું કચરા કલેક્શન સફળતાપૂર્વક નોંધાયેલ છે'
        : 'Waste collection recorded for today'
      : lang === 'gu'
      ? 'આ વિસ્તારમાં આજની સેવા સંપન્ન થઈ ગઈ છે'
      : 'Duty completed in this area for today'
    : isNear
    ? t.arrived
    : activeVan
    ? `${activeVan.plateNo} • ${activeVan.driverName || 'Driver'} • ${(lang === 'gu' ? ward.nameGu : ward.name).split(' - ')[0]}`
    : t.noVanOnRoute;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#E9F1E6]">
      {/* 1. Interactive Leaflet Map Canvas */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full z-0 cursor-grab active:cursor-grabbing" />

      {/* Floating Header Banner */}
      <div className="absolute top-4 left-4 right-4 z-20 pointer-events-none flex items-center justify-between">
        <div className="bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-full shadow-elev2 border border-[#DCE5D9] flex items-center gap-2 pointer-events-auto max-w-[70%]">
          <img src="./logo.png" alt="Logo" className="w-7 h-7 rounded-full object-cover shrink-0 border border-[#1B7A3F]/30 bg-white" />
          <div className="flex flex-col min-w-0">
            <span className="text-xs font-bold text-[#14201A] leading-tight truncate">
              {lang === 'gu' ? ward.nameGu : ward.name}
            </span>
            <span className="text-[10px] text-[#566259] leading-tight font-medium truncate">
              Mehsana • {ward.code} • PIN {ward.pinCode || '384001'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 pointer-events-auto">
          {onToggleLang && (
            <button
              onClick={onToggleLang}
              className="px-2.5 py-1.5 rounded-full bg-white/95 backdrop-blur-md shadow-elev2 border border-[#DCE5D9] text-xs font-bold text-[#1B7A3F] flex items-center gap-1 active:scale-95 transition"
              title="Change Language"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang === 'gu' ? 'EN' : 'ગુ'}</span>
            </button>
          )}
          {onOpenSettings && (
            <button
              onClick={onOpenSettings}
              className="w-8 h-8 rounded-full bg-white/95 backdrop-blur-md shadow-elev2 border border-[#DCE5D9] text-[#14201A] flex items-center justify-center active:scale-95 transition"
              title="Settings & Ward Selector"
            >
              ⚙️
            </button>
          )}
        </div>
      </div>

      {/* Floating Recenter Button */}
      <div className={`absolute right-4 z-20 transition-all duration-300 ${isFullscreenMap ? 'bottom-40' : 'bottom-[79.5vh]'}`}>
        <button
          onClick={handleRecenter}
          className="w-11 h-11 rounded-full bg-white text-[#111A14] shadow-elev2 border border-[#DCE5D9] flex items-center justify-center active:scale-95 transition"
          aria-label="Recenter van"
          title="Recenter Map on Van"
        >
          <LocateFixed className="w-5 h-5 text-[#1B7A3F]" />
        </button>
      </div>

      {/* 2. Draggable Bottom Sheet */}
      <div
        ref={sheetRef}
        style={{
          transform: isFullscreenMap ? 'translateY(calc(100% - 140px))' : 'translateY(0px)',
          transition: isDraggingRef.current ? 'none' : 'transform 0.38s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
        className="absolute left-0 right-0 bottom-0 z-30 bg-white dark:bg-[#16221B] rounded-t-[32px] shadow-2xl border-t border-[#DCE5D9] dark:border-[#2C3E33] flex flex-col will-change-transform h-[78vh]"
      >
        <div
          onPointerDown={e => {
            handleDragStart(e.clientY);
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {}
          }}
          onPointerMove={e => handleDragMove(e.clientY)}
          onPointerUp={e => {
            handleDragEnd(e.clientY);
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {}
          }}
          onPointerCancel={e => handleDragEnd(e.clientY)}
          onTouchStart={e => e.touches.length > 0 && handleDragStart(e.touches[0].clientY)}
          onTouchMove={e => e.touches.length > 0 && handleDragMove(e.touches[0].clientY)}
          onTouchEnd={e => e.changedTouches.length > 0 && handleDragEnd(e.changedTouches[0].clientY)}
          onTouchCancel={e => e.changedTouches.length > 0 && handleDragEnd(e.changedTouches[0].clientY)}
          style={{ touchAction: 'none' }}
          className="w-full pt-3 pb-2 px-4 flex flex-col items-center cursor-grab active:cursor-grabbing select-none touch-none shrink-0"
        >
          {!isFullscreenMap ? (
            <div className="w-full flex items-center justify-between px-1">
              <span className="text-[11px] font-bold text-[#566259] dark:text-[#A3B8AA] truncate max-w-[40%]">
                📍 {(lang === 'gu' ? ward.nameGu : ward.name).split(' - ')[0]}
              </span>
              <div className="w-14 h-1.5 bg-[#94A3B8] dark:bg-[#3E5245] rounded-full hover:bg-[#1B7A3F] transition" />
              <button
                onClick={e => {
                  e.stopPropagation();
                  setSheetState(true);
                }}
                className="px-2.5 py-1 rounded-full bg-[#E9F1E6] dark:bg-[#1C2C22] hover:bg-[#D4E8CE] text-[#1B7A3F] dark:text-[#2ECC71] text-[10px] font-bold flex items-center gap-1 active:scale-95 transition shadow-sm"
              >
                <span>{lang === 'gu' ? 'નકશો' : 'Map'}</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div onClick={() => setSheetState(false)} className="w-full flex items-center justify-between py-1 px-1 cursor-pointer">
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#1B7A3F] animate-ping shrink-0" />
                <span className="text-xs font-bold text-[#14201A] dark:text-white truncate">
                  {isCollectedToday
                    ? lang === 'gu'
                      ? '✅ કલેક્શન પૂર્ણ'
                      : '✅ Waste Collection Done'
                    : isDutyOver
                    ? lang === 'gu'
                      ? '🏁 વાનની સેવા પૂર્ણ'
                      : '🏁 Van Duty Completed'
                    : isNear
                    ? t.arrived
                    : `${t.etaTitle}: ${etaMinutes} ${t.etaMinutes}`}
                </span>
              </div>
              <button
                onClick={e => {
                  e.stopPropagation();
                  setSheetState(false);
                }}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1B7A3F] text-white text-[11px] font-bold shadow-md hover:bg-[#145E30] active:scale-95 transition shrink-0"
              >
                <span>{lang === 'gu' ? 'વિગત' : 'Details'}</span>
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Bottom Sheet Body */}
        <div className="px-4 pb-24 pt-1 flex flex-col gap-3.5 overflow-y-auto flex-1 overscroll-contain">
          {/* A. Civic Sense & Cleanliness Drive Banner (Home Screen Banner) */}
          <CleanlinessDriveBanner lang={lang} />

          {/* B. Compact Contour Card for Van ETA & Duty Status */}
          <ContourCard
            seed={ward.id.length * 17}
            label={isDutyOver ? (lang === 'gu' ? 'સેવા સંપન્ન' : 'Duty Completed') : t.etaTitle}
            heroValue={
              isDutyOver
                ? lang === 'gu'
                  ? 'ડ્યૂટી પૂર્ણ'
                  : 'Duty Over'
                : isNear
                ? lang === 'gu'
                  ? 'નજીક છે'
                  : 'Arrived'
                : etaMinutes
            }
            heroUnit={isDutyOver || isNear ? '' : t.etaMinutes}
            subtitle={cardSubtitle}
            badge={isDutyOver ? 'DUTY COMPLETED' : activeVan ? activeVan.plateNo : 'ON ROUTE'}
            onAction={isDutyOver && !isCollectedToday ? onOpenPostCollection : undefined}
            actionIcon={isDutyOver && !isCollectedToday ? <Sparkles className="w-5 h-5 text-[#111A14]" /> : undefined}
          />

          {/* C. Post-Pickup "Yes / No" Verification Card (Triggered after van passes user's location) */}
          <PostPickupVerificationCard
            lang={lang}
            ward={ward}
            van={activeVan}
            todayFeedback={todayFeedback}
            isPromptActive={showPostPickupPrompt || (isDutyOver && !todayFeedback)}
            onConfirmCollected={onConfirmPickupYes}
            onReportMissed={onOpenPostCollection}
            onDismiss={onDismissPostPickupPrompt}
          />

          {/* D. Action Buttons & Quick Service Shortcuts */}
          <div className="flex flex-col gap-2">
            {isDutyOver && !isCollectedToday && !todayFeedback && (
              <button
                onClick={onOpenPostCollection}
                className="w-full h-11 rounded-full bg-[#1B7A3F] hover:bg-[#156032] text-white text-xs font-bold flex items-center justify-center gap-2 shadow transition active:scale-95"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{lang === 'gu' ? 'હાજરી ચકાસો: કચરો આપ્યો?' : 'Confirm: Did you give waste?'}</span>
              </button>
            )}

            <button
              onClick={onReportMissedVan}
              disabled={hasReportedMissed}
              className={`w-full h-11 rounded-full border text-xs font-bold flex items-center justify-center gap-2 transition active:scale-95 ${
                hasReportedMissed
                  ? 'bg-[#E4F1DF] text-[#1B7A3F] border-[#1B7A3F]/30'
                  : 'bg-[#FFEBD9] hover:bg-[#FEDAC0] text-[#B34A0B] border-[#F0873A]/40'
              }`}
            >
              <AlertOctagon className="w-4 h-4" />
              <span>{hasReportedMissed ? t.vanReported : t.vanDidNotArrive}</span>
            </button>

            {/* Quick Services Row: Bulk Waste Booking + Service Rating / Extra Van */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => onOpenServices('bulk')}
                className="p-3 rounded-2xl bg-[#F3F6F2] dark:bg-[#1E2D24] hover:bg-[#E4F1DF] border border-[#DCE5D9] dark:border-[#2A3B31] text-left flex items-center gap-2 active:scale-95 transition"
              >
                <div className="w-8 h-8 rounded-xl bg-[#FFEBD9] text-[#B34A0B] flex items-center justify-center shrink-0">
                  <Truck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#14201A] dark:text-[#EAF2E6] truncate">
                    {lang === 'gu' ? 'બલ્ક વેસ્ટ વાન' : 'Bulk Pickup'}
                  </p>
                  <p className="text-[9px] text-[#566259] dark:text-[#9DB0A2] truncate">
                    {lang === 'gu' ? 'લગ્ન / પ્રસંગ બુકિંગ' : 'Event & Debris ₹250+'}
                  </p>
                </div>
              </button>

              <button
                onClick={() => onOpenServices('rating')}
                className="p-3 rounded-2xl bg-[#F3F6F2] dark:bg-[#1E2D24] hover:bg-[#E4F1DF] border border-[#DCE5D9] dark:border-[#2A3B31] text-left flex items-center gap-2 active:scale-95 transition"
              >
                <div className="w-8 h-8 rounded-xl bg-[#FFF4DC] text-[#B45309] flex items-center justify-center shrink-0">
                  <Star className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#14201A] dark:text-[#EAF2E6] truncate">
                    {lang === 'gu' ? 'સેવા રેટિંગ' : 'Rate & Extra Van'}
                  </p>
                  <p className="text-[9px] text-[#566259] dark:text-[#9DB0A2] truncate">
                    {lang === 'gu' ? 'અભિપ્રાય / નવી વાન' : 'Quality & Van Request'}
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* E. Good Sanitation Habits Carousel */}
          <div className="pt-2 border-t border-[#EAEFE8] dark:border-[#2C3E33]">
            <CivicHabitTips lang={lang} />
          </div>
        </div>
      </div>
    </div>
  );
};
