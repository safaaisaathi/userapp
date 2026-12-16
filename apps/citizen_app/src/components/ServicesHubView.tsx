import React, { useState, useEffect } from 'react';
import {
  Truck,
  Star,
  PlusCircle,
  Calendar,
  MapPin,
  CheckCircle2,
  Send,
  IndianRupee,
  AlertTriangle,
  ThumbsUp,
} from 'lucide-react';
import {
  Ward,
  BulkWasteBooking,
  ServiceRating,
  ExtraVanRequest,
} from '../types';
import { Language } from '../core/localization';
import { StorageService } from '../services/storageService';
import { LocationCoords } from '../services/simulationService';
import { BulkWasteBookingModal } from './BulkWasteBookingModal';
import confetti from 'canvas-confetti';

interface ServicesHubViewProps {
  ward: Ward;
  allWards: Ward[];
  userLocation: LocationCoords | null;
  lang: Language;
  initialSection?: 'bulk' | 'rating';
}

const RATING_ASPECTS: { id: string; en: string; gu: string }[] = [
  { id: 'on_time', en: 'On-Time Arrival', gu: 'સમયસર આગમન' },
  { id: 'courteous_staff', en: 'Courteous Staff', gu: 'સારો સ્ટાફ વ્યવહાર' },
  { id: 'clean_sweep', en: 'Clean Sweep', gu: 'ચોખ્ખી સફાઈ' },
  { id: 'zero_spillage', en: 'Zero Spillage', gu: 'કચરો ઢોળાયો નહીં' },
];

export const ServicesHubView: React.FC<ServicesHubViewProps> = ({
  ward,
  allWards,
  userLocation,
  lang,
  initialSection = 'bulk',
}) => {
  const [activeSection, setActiveSection] = useState<'bulk' | 'rating'>(initialSection);
  const [isBookingModalOpen, setIsBookingModalOpen] = useState(false);

  const [bulkBookings, setBulkBookings] = useState<BulkWasteBooking[]>(() =>
    StorageService.getBulkBookings()
  );
  const [ratings, setRatings] = useState<ServiceRating[]>(() => StorageService.getServiceRatings());
  const [extraRequests, setExtraRequests] = useState<ExtraVanRequest[]>(() =>
    StorageService.getExtraVanRequests()
  );

  // Rating Form State
  const [ratingWardId, setRatingWardId] = useState<string>(ward.id);
  const [stars, setStars] = useState<number>(5);
  const [selectedAspects, setSelectedAspects] = useState<string[]>(['on_time']);
  const [ratingComment, setRatingComment] = useState<string>('');
  const [ratingSuccess, setRatingSuccess] = useState(false);

  // Extra Van Request Form State
  const [showExtraVanForm, setShowExtraVanForm] = useState(false);
  const [extraWardId, setExtraWardId] = useState<string>(ward.id);
  const [locality, setLocality] = useState<string>('');
  const [householdsCount, setHouseholdsCount] = useState<number>(60);
  const [preferredSlot, setPreferredSlot] = useState<string>('Evening (5:00 PM - 7:00 PM)');
  const [extraReason, setExtraReason] = useState<string>('');
  const [extraSuccess, setExtraSuccess] = useState(false);

  useEffect(() => {
    setActiveSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const syncAll = () => {
      setBulkBookings(StorageService.getBulkBookings());
      setRatings(StorageService.getServiceRatings());
      setExtraRequests(StorageService.getExtraVanRequests());
    };
    window.addEventListener('safai_sathi_bulk_updated', syncAll);
    window.addEventListener('safai_sathi_ratings_updated', syncAll);
    window.addEventListener('safai_sathi_extra_van_updated', syncAll);
    return () => {
      window.removeEventListener('safai_sathi_bulk_updated', syncAll);
      window.removeEventListener('safai_sathi_ratings_updated', syncAll);
      window.removeEventListener('safai_sathi_extra_van_updated', syncAll);
    };
  }, []);

  const toggleAspect = (id: string) => {
    setSelectedAspects(prev =>
      prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id]
    );
  };

  const handleSubmitRating = () => {
    const newRating: ServiceRating = {
      id: `RAT-MHS-${Date.now().toString(36).toUpperCase()}`,
      wardId: ratingWardId,
      vanId: 'VAN-01',
      driverId: 'DRV-MHS-01',
      deviceId: StorageService.getDeviceId(),
      stars,
      aspects: selectedAspects,
      comment: ratingComment.trim() || undefined,
      createdAt: new Date().toISOString(),
      syncStatus: 'pending_sync',
    };
    StorageService.saveServiceRating(newRating);
    setRatings(StorageService.getServiceRatings());
    setRatingComment('');
    setRatingSuccess(true);
    confetti({ particleCount: 55, spread: 55, origin: { y: 0.7 } });
    setTimeout(() => setRatingSuccess(false), 3000);
  };

  const handleSubmitExtraVan = () => {
    if (!locality.trim() || !extraReason.trim()) return;
    const targetWard = allWards.find(w => w.id === extraWardId) || ward;
    const newReq: ExtraVanRequest = {
      id: `EVR-MHS-${Math.floor(100 + Math.random() * 900)}`,
      wardId: targetWard.id,
      wardName: targetWard.name,
      locality: locality.trim(),
      requestedByDeviceId: StorageService.getDeviceId(),
      householdsCount,
      preferredSlot,
      reason: extraReason.trim(),
      urgency: householdsCount >= 100 ? 'high' : 'medium',
      status: 'under_review',
      createdAt: new Date().toISOString(),
      syncStatus: 'pending_sync',
    };
    StorageService.saveExtraVanRequest(newReq);
    setExtraRequests(StorageService.getExtraVanRequests());
    setLocality('');
    setExtraReason('');
    setShowExtraVanForm(false);
    setExtraSuccess(true);
    setTimeout(() => setExtraSuccess(false), 3500);
  };

  const avgRating =
    ratings.length > 0
      ? (ratings.reduce((acc, r) => acc + r.stars, 0) / ratings.length).toFixed(1)
      : '4.6';

  return (
    <div className="w-full flex-1 flex flex-col p-5 pt-6 pb-28 gap-4 max-w-lg mx-auto">
      {/* Header */}
      <div className="pt-2 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#14201A] dark:text-[#EAF2E6] tracking-tight">
            {lang === 'gu' ? 'નાગરિક સેવાઓ અને રેટિંગ' : 'Civic Services & Ratings'}
          </h1>
          <p className="text-xs text-[#566259] dark:text-[#9DB0A2] mt-1">
            {lang === 'gu'
              ? 'બલ્ક વેસ્ટ બુકિંગ, વાન ગુણવત્તા રેટિંગ અને વધારાની વાન માંગ'
              : 'Paid Bulk Waste Pickup, Service Quality Ratings & Extra Van Requests'}
          </p>
        </div>
        <img
          src="./logo.png"
          alt="Safaai Saathi"
          className="w-12 h-12 rounded-2xl shadow-sm border border-[#DCE5D9] dark:border-[#2A3B31] object-cover bg-white shrink-0"
        />
      </div>

      {/* Sub-Section Switcher */}
      <div className="grid grid-cols-2 gap-2 p-1 rounded-full bg-white dark:bg-[#16221B] border border-[#DCE5D9] dark:border-[#2A3B31]">
        <button
          onClick={() => setActiveSection('bulk')}
          className={`h-10 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            activeSection === 'bulk'
              ? 'bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] shadow'
              : 'text-[#566259] dark:text-[#9DB0A2]'
          }`}
        >
          <Truck className="w-4 h-4" />
          <span>{lang === 'gu' ? 'બલ્ક વેસ્ટ બુકિંગ' : 'Bulk Pickup'}</span>
        </button>

        <button
          onClick={() => setActiveSection('rating')}
          className={`h-10 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition ${
            activeSection === 'rating'
              ? 'bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] shadow'
              : 'text-[#566259] dark:text-[#9DB0A2]'
          }`}
        >
          <Star className="w-4 h-4" />
          <span>{lang === 'gu' ? 'રેટિંગ / વધારાની વાન' : 'Rate & Extra Van'}</span>
        </button>
      </div>

      {/* SECTION A: PAID ON-DEMAND BULK WASTE BOOKING */}
      {activeSection === 'bulk' && (
        <div className="flex flex-col gap-4">
          <div className="p-5 rounded-[28px] bg-gradient-to-br from-[#167B40] to-[#0E542B] text-white shadow-lg flex flex-col gap-3">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2.5 py-0.5 rounded-full">
                  Mehsana Nagarpalika • GJ-02-BW-2403
                </span>
                <h2 className="text-lg font-bold mt-2 leading-tight">
                  {lang === 'gu'
                    ? 'લગ્ન, પ્રસંગ કે રિનોવેશન માટે ખાસ બલ્ક વાન'
                    : 'On-Demand Bulk Waste Pickup Van'}
                </h2>
                <p className="text-xs text-white/85 mt-1 leading-relaxed">
                  {lang === 'gu'
                    ? 'લગ્ન, મકાન સ્થળાંતર અથવા બાંધકામ કચરા માટે ₹૨૫૦ થી બુકિંગ કરો.'
                    : 'Book a dedicated municipal tipper, trolley, or hydraulic dumper starting at ₹250.'}
                </p>
              </div>
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0 text-2xl">
                🚛
              </div>
            </div>

            <button
              onClick={() => setIsBookingModalOpen(true)}
              className="w-full h-12 rounded-full bg-white text-[#111A14] font-bold text-xs flex items-center justify-center gap-2 shadow-md active:scale-95 transition"
            >
              <PlusCircle className="w-4 h-4 text-[#1B7A3F]" />
              <span>{lang === 'gu' ? 'નવું બલ્ક પિકઅપ બુક કરો' : 'Book Dedicated Bulk Van Now'}</span>
            </button>
          </div>

          {/* Bookings History */}
          <div className="flex items-center justify-between px-1">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#566259] dark:text-[#9DB0A2]">
              {lang === 'gu' ? 'તમારા બલ્ક બુકિંગ' : 'Scheduled & Past Bulk Bookings'} ({bulkBookings.length})
            </h3>
          </div>

          <div className="flex flex-col gap-3">
            {bulkBookings.map(b => (
              <div
                key={b.bookingId}
                className="bg-white dark:bg-[#16221B] p-4 rounded-[24px] border border-[#DCE5D9] dark:border-[#2A3B31] shadow-elev1 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-mono font-bold text-[#1B7A3F] dark:text-[#6DB36F] bg-[#E4F1DF] dark:bg-[#1F3A2A] px-2.5 py-0.5 rounded-full">
                    {b.bookingId}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                      b.status === 'completed'
                        ? 'bg-[#E4F1DF] text-[#1B7A3F]'
                        : 'bg-[#FFEBD9] text-[#B34A0B]'
                    }`}
                  >
                    {b.status}
                  </span>
                </div>

                <h4 className="text-xs font-bold text-[#14201A] dark:text-[#EAF2E6]">
                  {lang === 'gu' ? b.occasionLabelGu : b.occasionLabelEn} — {b.vehicleTierLabel}
                </h4>

                <div className="flex items-center justify-between text-[11px] text-[#566259] dark:text-[#9DB0A2]">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#1B7A3F]" />
                    {b.pickupDate} ({b.timeSlot})
                  </span>
                  <span className="font-bold text-[#14201A] dark:text-[#EAF2E6] flex items-center">
                    <IndianRupee className="w-3 h-3" />
                    {b.amountInr} Paid
                  </span>
                </div>

                <div className="pt-2 border-t border-[#EAEFE8] dark:border-[#2A3B31] flex items-center justify-between text-[10px] text-[#566259] dark:text-[#9DB0A2]">
                  <span className="flex items-center gap-1 truncate max-w-[65%]">
                    <MapPin className="w-3 h-3 text-[#1B7A3F] shrink-0" />
                    <span className="truncate">{b.address}</span>
                  </span>
                  <span className="font-mono font-bold">🚛 {b.assignedVanPlate}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION B: SERVICE RATING & EXTRA VAN REQUEST */}
      {activeSection === 'rating' && (
        <div className="flex flex-col gap-4">
          {/* 1. Star Rating Card */}
          <div className="bg-white dark:bg-[#16221B] p-5 rounded-[28px] border border-[#DCE5D9] dark:border-[#2A3B31] shadow-elev1 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ThumbsUp className="w-5 h-5 text-[#1B7A3F]" />
                <h3 className="text-sm font-bold text-[#14201A] dark:text-[#EAF2E6]">
                  {lang === 'gu' ? 'સફાઈ સેવા ગુણવત્તા રેટિંગ' : 'Rate Daily Waste Collection'}
                </h3>
              </div>
              <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-[#FFF4DC] text-[#B45309] flex items-center gap-1">
                ⭐ {avgRating} / 5
              </span>
            </div>

            <select
              value={ratingWardId}
              onChange={e => setRatingWardId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-[#F3F6F2] dark:bg-[#0E1612] text-xs font-semibold text-[#14201A] dark:text-[#EAF2E6]"
            >
              {allWards.map(w => (
                <option key={w.id} value={w.id}>
                  {lang === 'gu' ? w.nameGu : w.name}
                </option>
              ))}
            </select>

            {/* Interactive Stars */}
            <div className="flex items-center justify-center gap-2 py-1">
              {[1, 2, 3, 4, 5].map(num => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setStars(num)}
                  className="p-1.5 transition active:scale-90"
                  aria-label={`${num} stars`}
                >
                  <Star
                    className={`w-8 h-8 ${
                      num <= stars
                        ? 'fill-[#F59E0B] text-[#F59E0B]'
                        : 'text-[#CBD5E1] dark:text-[#334155]'
                    }`}
                  />
                </button>
              ))}
            </div>

            {/* Quality Aspect Chips */}
            <div className="flex flex-wrap gap-1.5">
              {RATING_ASPECTS.map(asp => {
                const active = selectedAspects.includes(asp.id);
                return (
                  <button
                    key={asp.id}
                    type="button"
                    onClick={() => toggleAspect(asp.id)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition ${
                      active
                        ? 'bg-[#1B7A3F] text-white'
                        : 'bg-[#F3F6F2] dark:bg-[#1E2D24] text-[#566259] dark:text-[#9DB0A2] border border-[#DCE5D9] dark:border-[#2A3B31]'
                    }`}
                  >
                    {lang === 'gu' ? asp.gu : asp.en}
                  </button>
                );
              })}
            </div>

            <textarea
              value={ratingComment}
              onChange={e => setRatingComment(e.target.value)}
              rows={2}
              placeholder={
                lang === 'gu'
                  ? 'સફાઈ વાન કે સમય અંગે સૂચન લખો...'
                  : 'Share feedback on punctuality, staff, or cleanliness...'
              }
              className="w-full p-3 rounded-2xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs text-[#14201A] dark:text-[#EAF2E6]"
            />

            {ratingSuccess && (
              <div className="p-2.5 rounded-xl bg-[#E4F1DF] text-[#1B7A3F] text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {lang === 'gu'
                    ? 'આપનું રેટિંગ સફળતાપૂર્વક નોંધાયું!'
                    : 'Thank you! Rating synced with Mehsana Admin Dashboard.'}
                </span>
              </div>
            )}

            <button
              onClick={handleSubmitRating}
              className="w-full h-11 rounded-full bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] font-bold text-xs flex items-center justify-center gap-2 shadow active:scale-95 transition"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{lang === 'gu' ? 'રેટિંગ સબમિટ કરો' : 'Submit Service Rating'}</span>
            </button>
          </div>

          {/* 2. Request Extra Van in Underserved Area */}
          <div className="bg-[#FFF9EC] dark:bg-[#232217] p-5 rounded-[28px] border border-[#F0873A]/40 shadow-elev1 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-[#B34A0B] shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-[#14201A] dark:text-[#EAF2E6]">
                    {lang === 'gu'
                      ? 'વધારાની વાન / ફેરા વધારવા વિનંતી'
                      : 'Request Extra Van in Underserved Area'}
                  </h3>
                  <p className="text-[11px] text-[#566259] dark:text-[#9DB0A2]">
                    {lang === 'gu'
                      ? 'નવી સોસાયટી કે ભીડવાળા વિસ્તાર માટે વધારાની સફાઈ વાન માંગો'
                      : 'Flag high-growth or skipped lanes needing an extra van shift'}
                  </p>
                </div>
              </div>
            </div>

            {extraSuccess && (
              <div className="p-2.5 rounded-xl bg-[#E4F1DF] text-[#1B7A3F] text-xs font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {lang === 'gu'
                    ? 'વધારાની વાન માટેની અરજી મહેસાણા કચેરીને મોકલાઈ!'
                    : 'Extra van request submitted for Municipal fleet planning!'}
                </span>
              </div>
            )}

            {!showExtraVanForm ? (
              <button
                onClick={() => setShowExtraVanForm(true)}
                className="w-full h-11 rounded-full bg-[#B34A0B] hover:bg-[#973D08] text-white font-bold text-xs flex items-center justify-center gap-2 shadow active:scale-95 transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>
                  {lang === 'gu' ? 'વધારાની વાન માટે અરજી કરો' : 'Request Extra Van / Shift'}
                </span>
              </button>
            ) : (
              <div className="flex flex-col gap-2.5 pt-1">
                <select
                  value={extraWardId}
                  onChange={e => setExtraWardId(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs font-semibold text-[#14201A] dark:text-[#EAF2E6]"
                >
                  {allWards.map(w => (
                    <option key={w.id} value={w.id}>
                      {lang === 'gu' ? w.nameGu : w.name}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={locality}
                  onChange={e => setLocality(e.target.value)}
                  placeholder={lang === 'gu' ? 'સોસાયટી / વિસ્તારનું નામ' : 'Locality / Row-house society name'}
                  className="w-full h-10 px-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs text-[#14201A] dark:text-[#EAF2E6]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={10}
                    max={2000}
                    value={householdsCount}
                    onChange={e => setHouseholdsCount(Number(e.target.value) || 20)}
                    placeholder="Households"
                    className="w-full h-10 px-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs text-[#14201A] dark:text-[#EAF2E6]"
                  />
                  <select
                    value={preferredSlot}
                    onChange={e => setPreferredSlot(e.target.value)}
                    className="w-full h-10 px-2 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-[11px] font-semibold text-[#14201A] dark:text-[#EAF2E6]"
                  >
                    <option value="Morning (9:30 AM - 11:00 AM)">Morning (9:30-11)</option>
                    <option value="Afternoon (2:00 PM - 4:00 PM)">Afternoon (2-4 PM)</option>
                    <option value="Evening (5:00 PM - 7:00 PM)">Evening (5-7 PM)</option>
                  </select>
                </div>
                <textarea
                  value={extraReason}
                  onChange={e => setExtraReason(e.target.value)}
                  rows={2}
                  placeholder={lang === 'gu' ? 'વધારાની વાન શા માટે જરૂરી છે?' : 'Why is an extra van needed here?'}
                  className="w-full p-2.5 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs text-[#14201A] dark:text-[#EAF2E6]"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowExtraVanForm(false)}
                    className="px-4 h-10 rounded-full bg-white dark:bg-[#1E2D24] text-xs font-bold border border-[#DCE5D9]"
                  >
                    {lang === 'gu' ? 'રદ કરો' : 'Cancel'}
                  </button>
                  <button
                    onClick={handleSubmitExtraVan}
                    className="flex-1 h-10 rounded-full bg-[#B34A0B] text-white text-xs font-bold shadow"
                  >
                    {lang === 'gu' ? 'અરજી મોકલો' : 'Submit Van Request'}
                  </button>
                </div>
              </div>
            )}

            {/* Existing Extra Van Queue */}
            <div className="flex flex-col gap-2 pt-2 border-t border-[#F0873A]/20">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#566259]">
                {lang === 'gu' ? 'તાજેતરની વધારાની વાન અરજીઓ' : 'Community Extra Van Requests'}
              </span>
              {extraRequests.map(req => (
                <div
                  key={req.id}
                  className="p-2.5 rounded-xl bg-white/80 dark:bg-[#16221B] border border-[#DCE5D9] dark:border-[#2A3B31] text-xs flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-[#B34A0B]">{req.id}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#E4F1DF] text-[#1B7A3F] uppercase">
                      {req.status.replace('_', ' ')}
                    </span>
                  </div>
                  <p className="font-bold text-[#14201A] dark:text-[#EAF2E6]">{req.locality}</p>
                  <p className="text-[11px] text-[#566259] dark:text-[#9DB0A2]">
                    {req.householdsCount} households • {req.preferredSlot}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <BulkWasteBookingModal
        isOpen={isBookingModalOpen}
        onClose={() => setIsBookingModalOpen(false)}
        ward={ward}
        allWards={allWards}
        userLocation={userLocation}
        lang={lang}
      />
    </div>
  );
};
