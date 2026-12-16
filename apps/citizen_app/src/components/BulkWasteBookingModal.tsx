import React, { useState } from 'react';
import {
  X,
  Truck,
  Calendar,
  MapPin,
  CreditCard,
  CheckCircle2,
  Sparkles,
  Phone,
  User,
  IndianRupee,
  ShieldCheck,
} from 'lucide-react';
import {
  BulkWasteBooking,
  BulkWasteOccasion,
  BulkVehicleTier,
  Ward,
} from '../types';
import { Language } from '../core/localization';
import { StorageService } from '../services/storageService';
import { LocationCoords } from '../services/simulationService';
import confetti from 'canvas-confetti';

interface BulkWasteBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  ward: Ward;
  allWards: Ward[];
  userLocation: LocationCoords | null;
  lang: Language;
  onBooked?: (booking: BulkWasteBooking) => void;
}

const OCCASIONS: {
  id: BulkWasteOccasion;
  icon: string;
  labelEn: string;
  labelGu: string;
}[] = [
  { id: 'wedding_function', icon: '🎊', labelEn: 'Wedding / Social Event', labelGu: 'લગ્ન પ્રસંગ / સામાજિક કાર્યક્રમ' },
  { id: 'house_shifting', icon: '📦', labelEn: 'House Shifting Cleanout', labelGu: 'ઘર બદલાવ / સ્થળાંતર કચરો' },
  { id: 'home_renovation', icon: '🧱', labelEn: 'Home Renovation / Debris', labelGu: 'ઘર રિનોવેશન / કાટમાળ' },
  { id: 'garden_cleanout', icon: '🌿', labelEn: 'Garden / Bulk Organic Waste', labelGu: 'બગીચાનો / મોટો કચરો' },
];

const VEHICLE_TIERS: {
  id: BulkVehicleTier;
  labelEn: string;
  labelGu: string;
  capacity: string;
  feeInr: number;
}[] = [
  {
    id: 'mini_tipper',
    labelEn: 'Mini Tipper Van',
    labelGu: 'મિની ટિપર વાન',
    capacity: 'Up to 300 kg',
    feeInr: 250,
  },
  {
    id: 'tractor_trolley',
    labelEn: 'Medium Tractor Trolley',
    labelGu: 'ટ્રેક્ટર ટ્રોલી (મધ્યમ)',
    capacity: 'Up to 1 Ton',
    feeInr: 550,
  },
  {
    id: 'heavy_dumper',
    labelEn: 'Heavy Hydraulic Dumper',
    labelGu: 'હેવી હાઇડ્રોલિક ડમ્પર',
    capacity: 'Up to 3 Tons',
    feeInr: 1200,
  },
];

export const BulkWasteBookingModal: React.FC<BulkWasteBookingModalProps> = ({
  isOpen,
  onClose,
  ward,
  allWards,
  userLocation,
  lang,
  onBooked,
}) => {
  const [step, setStep] = useState<'details' | 'payment' | 'confirmed'>('details');
  const [occasion, setOccasion] = useState<BulkWasteOccasion>('wedding_function');
  const [tier, setTier] = useState<BulkVehicleTier>('tractor_trolley');
  const [selectedWardId, setSelectedWardId] = useState<string>(ward.id);
  const [address, setAddress] = useState<string>(StorageService.getCitizenAddress());
  const [residentName, setResidentName] = useState<string>('Tejashriben Patel');
  const [phone, setPhone] = useState<string>('9825043241');
  const [pickupDate, setPickupDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  });
  const [timeSlot, setTimeSlot] = useState<string>('14:00 - 17:00');
  const [paymentMethod, setPaymentMethod] = useState<string>('UPI (GPay / PhonePe)');
  const [processingPay, setProcessingPay] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BulkWasteBooking | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const selectedTierObj = VEHICLE_TIERS.find(v => v.id === tier) || VEHICLE_TIERS[1];
  const selectedOccasionObj = OCCASIONS.find(o => o.id === occasion) || OCCASIONS[0];
  const targetWard = allWards.find(w => w.id === selectedWardId) || ward;

  const handleProceedToPayment = () => {
    if (!address.trim() || !residentName.trim() || phone.replace(/\D/g, '').length < 10) {
      setError(
        lang === 'gu'
          ? 'કૃપા કરી નામ, ૧૦ આંકડાનો મોબાઇલ નંબર અને સરનામું ભરો.'
          : 'Please enter resident name, valid 10-digit phone number, and pickup address.'
      );
      return;
    }
    setError(null);
    setStep('payment');
  };

  const handleCompletePayment = () => {
    setProcessingPay(true);
    setTimeout(() => {
      const ymd = pickupDate.replace(/-/g, '');
      const rnd = Math.floor(100 + Math.random() * 900);
      const txnId = `TXN-MHS-${Math.floor(10000000 + Math.random() * 89999999)}`;
      const loc = userLocation || targetWard.center;

      const booking: BulkWasteBooking = {
        bookingId: `MHS-BLK-${ymd}-${rnd}`,
        residentId: 'RES-MHS-0001',
        deviceId: StorageService.getDeviceId(),
        residentName: residentName.trim(),
        phone: phone.trim(),
        wardId: targetWard.id,
        wardName: targetWard.name,
        address: address.trim(),
        location: { lat: loc.lat, lng: loc.lng },
        occasion,
        occasionLabelEn: selectedOccasionObj.labelEn,
        occasionLabelGu: selectedOccasionObj.labelGu,
        vehicleTier: tier,
        vehicleTierLabel: `${selectedTierObj.labelEn} (${selectedTierObj.capacity})`,
        pickupDate,
        timeSlot,
        amountInr: selectedTierObj.feeInr,
        paymentMethod,
        paymentStatus: 'paid',
        paymentTxnId: txnId,
        assignedVanId: 'VAN-BULK-01',
        assignedVanPlate: 'GJ-02-BW-2403',
        assignedDriverId: 'DRV-MHS-03',
        status: 'scheduled',
        createdAt: new Date().toISOString(),
        syncStatus: 'pending_sync',
      };

      StorageService.saveBulkBooking(booking);
      setConfirmedBooking(booking);
      setProcessingPay(false);
      setStep('confirmed');

      confetti({
        particleCount: 75,
        spread: 60,
        origin: { y: 0.65 },
        colors: ['#167B40', '#1B7A3F', '#F0873A'],
      });

      if (onBooked) onBooked(booking);
    }, 900);
  };

  const resetAndClose = () => {
    setStep('details');
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in">
      <div className="w-full max-w-md max-h-[92vh] bg-white dark:bg-[#16221B] rounded-t-[32px] sm:rounded-[28px] overflow-y-auto shadow-2xl flex flex-col border border-[#DCE5D9] dark:border-[#2A3B31]">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white/95 dark:bg-[#16221B]/95 backdrop-blur-md px-5 py-4 border-b border-[#DCE5D9] dark:border-[#2A3B31] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-[#FFEBD9] text-[#B34A0B] flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#14201A] dark:text-[#EAF2E6]">
                {lang === 'gu' ? 'પેઇડ બલ્ક વેસ્ટ બુકિંગ' : 'Paid Bulk Waste Pickup'}
              </h3>
              <p className="text-[11px] text-[#566259] dark:text-[#9DB0A2]">
                {lang === 'gu'
                  ? 'લગ્ન, પ્રસંગ કે રિનોવેશન માટે અલગ વાન બુક કરો'
                  : 'Dedicated van for weddings, events & renovations'}
              </p>
            </div>
          </div>
          <button
            onClick={resetAndClose}
            className="w-9 h-9 rounded-full bg-[#F3F6F2] dark:bg-[#1E2D24] flex items-center justify-center text-[#566259]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 flex flex-col gap-4">
          {step === 'details' && (
            <>
              {/* 1. Occasion Selection */}
              <div>
                <label className="block text-[11px] font-bold text-[#566259] dark:text-[#9DB0A2] uppercase tracking-wider mb-2">
                  {lang === 'gu' ? '૧. પ્રસંગ / કચરાનો પ્રકાર' : '1. Occasion / Waste Type'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {OCCASIONS.map(item => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setOccasion(item.id)}
                      className={`p-3 rounded-2xl text-left border transition flex flex-col gap-1 ${
                        occasion === item.id
                          ? 'bg-[#FFEBD9] dark:bg-[#3B2614] border-[#F0873A] ring-2 ring-[#F0873A]/40'
                          : 'bg-[#F3F6F2] dark:bg-[#1E2D24] border-[#DCE5D9] dark:border-[#2A3B31]'
                      }`}
                    >
                      <span className="text-lg">{item.icon}</span>
                      <span className="text-xs font-bold text-[#14201A] dark:text-[#EAF2E6] leading-tight">
                        {lang === 'gu' ? item.labelGu : item.labelEn}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Vehicle Size & Transparent Tariff */}
              <div>
                <label className="block text-[11px] font-bold text-[#566259] dark:text-[#9DB0A2] uppercase tracking-wider mb-2">
                  {lang === 'gu' ? '૨. વાન ક્ષમતા અને નગરપાલિકા ફી' : '2. Vehicle Tier & Municipal Tariff'}
                </label>
                <div className="flex flex-col gap-2">
                  {VEHICLE_TIERS.map(v => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setTier(v.id)}
                      className={`p-3 rounded-2xl border flex items-center justify-between text-left transition ${
                        tier === v.id
                          ? 'bg-[#E4F1DF] dark:bg-[#1F3A2A] border-[#1B7A3F] ring-2 ring-[#1B7A3F]/30'
                          : 'bg-white dark:bg-[#1E2D24] border-[#DCE5D9] dark:border-[#2A3B31]'
                      }`}
                    >
                      <div>
                        <p className="text-xs font-bold text-[#14201A] dark:text-[#EAF2E6]">
                          {lang === 'gu' ? v.labelGu : v.labelEn}
                        </p>
                        <p className="text-[10px] text-[#566259] dark:text-[#9DB0A2]">{v.capacity}</p>
                      </div>
                      <span className="text-sm font-extrabold text-[#1B7A3F] dark:text-[#6DB36F] flex items-center">
                        ₹{v.feeInr}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Date & Slot */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#566259] dark:text-[#9DB0A2] uppercase mb-1">
                    <Calendar className="w-3 h-3 inline mr-1" />
                    {lang === 'gu' ? 'તારીખ' : 'Pickup Date'}
                  </label>
                  <input
                    type="date"
                    value={pickupDate}
                    onChange={e => setPickupDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs font-semibold text-[#14201A] dark:text-[#EAF2E6]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-[#566259] dark:text-[#9DB0A2] uppercase mb-1">
                    {lang === 'gu' ? 'સમય સ્લોટ' : 'Time Slot'}
                  </label>
                  <select
                    value={timeSlot}
                    onChange={e => setTimeSlot(e.target.value)}
                    className="w-full h-11 px-2.5 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs font-semibold text-[#14201A] dark:text-[#EAF2E6]"
                  >
                    <option value="08:00 - 11:00">08:00 AM - 11:00 AM</option>
                    <option value="14:00 - 17:00">02:00 PM - 05:00 PM</option>
                    <option value="17:00 - 20:00">05:00 PM - 08:00 PM</option>
                  </select>
                </div>
              </div>

              {/* 4. Ward & Address Details */}
              <div className="flex flex-col gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-[#566259] dark:text-[#9DB0A2] uppercase mb-1">
                    {lang === 'gu' ? 'વોર્ડ અને સ્થળ' : 'Mehsana Ward & Venue'}
                  </label>
                  <select
                    value={selectedWardId}
                    onChange={e => setSelectedWardId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs font-semibold text-[#14201A] dark:text-[#EAF2E6] mb-2"
                  >
                    {allWards.map(w => (
                      <option key={w.id} value={w.id}>
                        {lang === 'gu' ? w.nameGu : w.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={address}
                    onChange={e => setAddress(e.target.value)}
                    placeholder={lang === 'gu' ? 'પાર્ટી પ્લોટ / સોસાયટીનું સરનામું' : 'Hall / Society address in Mehsana'}
                    className="w-full h-11 px-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs text-[#14201A] dark:text-[#EAF2E6]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-[#566259] absolute left-3 top-3.5" />
                    <input
                      type="text"
                      value={residentName}
                      onChange={e => setResidentName(e.target.value)}
                      placeholder="Name"
                      className="w-full h-11 pl-8 pr-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs text-[#14201A] dark:text-[#EAF2E6]"
                    />
                  </div>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-[#566259] absolute left-3 top-3.5" />
                    <input
                      type="tel"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      placeholder="Mobile"
                      className="w-full h-11 pl-8 pr-3 rounded-xl border border-[#DCE5D9] dark:border-[#2A3B31] bg-white dark:bg-[#0E1612] text-xs text-[#14201A] dark:text-[#EAF2E6]"
                    />
                  </div>
                </div>
              </div>

              {error && (
                <p className="text-xs font-semibold text-[#B34A0B] bg-[#FFEBD9] p-2.5 rounded-xl">
                  {error}
                </p>
              )}

              <button
                onClick={handleProceedToPayment}
                className="w-full h-13 rounded-full bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] font-bold text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition"
              >
                <CreditCard className="w-4 h-4" />
                <span>
                  {lang === 'gu'
                    ? `ચુકવણી માટે આગળ વધો (₹${selectedTierObj.feeInr})`
                    : `Proceed to Pay ₹${selectedTierObj.feeInr}`}
                </span>
              </button>
            </>
          )}

          {step === 'payment' && (
            <div className="flex flex-col gap-4">
              <div className="p-4 rounded-2xl bg-[#E4F1DF] dark:bg-[#1F3A2A] border border-[#1B7A3F]/30 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#1B7A3F] dark:text-[#6DB36F]">
                    Mehsana Nagarpalika Fee
                  </span>
                  <h4 className="text-sm font-bold text-[#14201A] dark:text-[#EAF2E6]">
                    {lang === 'gu' ? selectedOccasionObj.labelGu : selectedOccasionObj.labelEn}
                  </h4>
                  <p className="text-[11px] text-[#566259] dark:text-[#9DB0A2]">
                    {selectedTierObj.labelEn} • {pickupDate} ({timeSlot})
                  </p>
                </div>
                <div className="text-2xl font-extrabold text-[#1B7A3F] dark:text-[#6DB36F] flex items-center">
                  <IndianRupee className="w-5 h-5" />
                  <span>{selectedTierObj.feeInr}</span>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#566259] dark:text-[#9DB0A2] uppercase mb-2">
                  {lang === 'gu' ? 'ચુકવણી પદ્ધતિ પસંદ કરો' : 'Select Payment Method'}
                </label>
                <div className="flex flex-col gap-2">
                  {['UPI (GPay / PhonePe)', 'Debit / Credit Card', 'NetBanking'].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setPaymentMethod(m)}
                      className={`p-3 rounded-2xl border text-xs font-bold text-left flex items-center justify-between ${
                        paymentMethod === m
                          ? 'bg-[#111A14] text-white border-[#111A14]'
                          : 'bg-[#F3F6F2] dark:bg-[#1E2D24] text-[#14201A] dark:text-[#EAF2E6] border-[#DCE5D9]'
                      }`}
                    >
                      <span>{m}</span>
                      {paymentMethod === m && <CheckCircle2 className="w-4 h-4 text-[#6DB36F]" />}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[#1B7A3F] dark:text-[#6DB36F] bg-[#F3F6F2] dark:bg-[#1E2D24] p-3 rounded-xl">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {lang === 'gu'
                    ? 'બુકિંગ કન્ફર્મ થતાં જ GJ-02-BW-2403 બલ્ક વાન ફાળવવામાં આવશે.'
                    : 'Dedicated van GJ-02-BW-2403 is immediately dispatched to the Driver & Admin apps.'}
                </span>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setStep('details')}
                  className="px-4 h-12 rounded-full bg-[#F3F6F2] dark:bg-[#1E2D24] text-xs font-bold text-[#14201A] dark:text-[#EAF2E6]"
                >
                  {lang === 'gu' ? 'પાછળ' : 'Back'}
                </button>
                <button
                  onClick={handleCompletePayment}
                  disabled={processingPay}
                  className="flex-1 h-12 rounded-full bg-[#1B7A3F] hover:bg-[#156031] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition disabled:opacity-60"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>
                    {processingPay
                      ? lang === 'gu'
                        ? 'ચુકવણી પ્રક્રિયામાં...'
                        : 'Processing Payment...'
                      : lang === 'gu'
                      ? `₹${selectedTierObj.feeInr} ચૂકવો અને બુક કરો`
                      : `Pay ₹${selectedTierObj.feeInr} & Confirm`}
                  </span>
                </button>
              </div>
            </div>
          )}

          {step === 'confirmed' && confirmedBooking && (
            <div className="flex flex-col items-center text-center gap-3.5 py-2">
              <div className="w-16 h-16 rounded-full bg-[#E4F1DF] text-[#1B7A3F] flex items-center justify-center">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <div>
                <h4 className="text-lg font-bold text-[#14201A] dark:text-[#EAF2E6]">
                  {lang === 'gu' ? 'બલ્ક વેસ્ટ બુકિંગ કન્ફર્મ!' : 'Bulk Van Booking Confirmed!'}
                </h4>
                <p className="text-xs text-[#566259] dark:text-[#9DB0A2] mt-0.5">
                  {lang === 'gu'
                    ? 'ચુકવણી સફળ અને મહેસાણા ફ્લીટને સોંપેલ'
                    : 'Payment received & scheduled with Mehsana Bulk Fleet'}
                </p>
              </div>

              <div className="w-full p-4 rounded-2xl bg-[#F3F6F2] dark:bg-[#1E2D24] border border-[#DCE5D9] dark:border-[#2A3B31] text-left flex flex-col gap-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#566259]">Booking ID:</span>
                  <span className="font-mono font-bold text-[#1B7A3F]">{confirmedBooking.bookingId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#566259]">Transaction ID:</span>
                  <span className="font-mono font-semibold">{confirmedBooking.paymentTxnId}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#566259]">Assigned Van:</span>
                  <span className="font-bold text-[#14201A] dark:text-[#EAF2E6]">
                    🚛 {confirmedBooking.assignedVanPlate}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#566259]">Slot:</span>
                  <span className="font-semibold">
                    {confirmedBooking.pickupDate} ({confirmedBooking.timeSlot})
                  </span>
                </div>
                <div className="flex items-start gap-1 pt-1 border-t border-[#DCE5D9] dark:border-[#2A3B31]">
                  <MapPin className="w-3.5 h-3.5 text-[#1B7A3F] shrink-0 mt-0.5" />
                  <span className="text-[11px]">{confirmedBooking.address}</span>
                </div>
              </div>

              <button
                onClick={resetAndClose}
                className="w-full h-12 rounded-full bg-[#111A14] dark:bg-[#F2F7EE] text-white dark:text-[#111A14] font-bold text-sm"
              >
                {lang === 'gu' ? 'પૂર્ણ' : 'Done'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
