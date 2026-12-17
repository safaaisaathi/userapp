// Seed script for citizen app demo data
// Primes localStorage with Mehsana synchronized mock data idempotently.
// Preserves native hardware navigator.geolocation on coordinate-testing branch.

import {
  DEMO_DEVICE_ID,
  DEMO_WARD_ID,
  DEMO_CITIZEN,
  DEMO_WARDS,
  DEMO_ROUTES,
  DEMO_VANS,
  DEMO_COMPLAINTS,
  DEMO_NOTICES,
  DEMO_RATINGS,
  DEMO_EXTRA_VAN_REQUESTS,
  DEMO_BULK_BOOKINGS,
  DEMO_FEEDBACK,
  DEMO_WARD_DUTY,
} from './demoData';

const CITY_VERSION_KEY = 'safai_sathi_city_version';
const CURRENT_CITY_VERSION = 'mehsana_beat_v3';

export function seedDemoData() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {
      deviceId: DEMO_DEVICE_ID,
      wardId: DEMO_WARD_ID,
      citizen: DEMO_CITIZEN,
      wards: DEMO_WARDS,
      routes: DEMO_ROUTES,
      vans: DEMO_VANS,
      complaints: DEMO_COMPLAINTS,
      notices: DEMO_NOTICES,
      ratings: DEMO_RATINGS,
      extraVanRequests: DEMO_EXTRA_VAN_REQUESTS,
      bulkBookings: DEMO_BULK_BOOKINGS,
      feedback: DEMO_FEEDBACK,
      wardDuty: DEMO_WARD_DUTY,
    };
  }

  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const todayKey = `${yyyy}-${mm}-${dd}`;

  const existingCityVersion = localStorage.getItem(CITY_VERSION_KEY);
  const isFirstMehsanaMigration = existingCityVersion !== CURRENT_CITY_VERSION;

  // Always keep Mehsana municipal ward definitions synced
  localStorage.setItem('safai_sathi_admin_wards', JSON.stringify(DEMO_WARDS));

  if (isFirstMehsanaMigration) {
    // 1. Migrate legacy Godhra citizen identity & ward defaults to Mehsana
    localStorage.setItem('safai_sathi_device_id', DEMO_DEVICE_ID);
    localStorage.setItem('safai_sathi_selected_ward_id', DEMO_WARD_ID);
    localStorage.setItem('safai_sathi_citizen_address_text', DEMO_CITIZEN.address);
    localStorage.setItem('safai_sathi_intro_completed', 'true');

    // 2. Complaints and collection feedback
    localStorage.setItem('safai_sathi_my_complaints', JSON.stringify(DEMO_COMPLAINTS));
    localStorage.setItem('safai_sathi_collection_feedback', JSON.stringify(DEMO_FEEDBACK));

    // 3. New ecosystem collections (Bulk Bookings, Service Ratings, Extra Van Requests)
    localStorage.setItem('safai_sathi_bulk_bookings', JSON.stringify(DEMO_BULK_BOOKINGS));
    localStorage.setItem('safai_sathi_service_ratings', JSON.stringify(DEMO_RATINGS));
    localStorage.setItem('safai_sathi_extra_van_requests', JSON.stringify(DEMO_EXTRA_VAN_REQUESTS));

    // 4. Reset ward duty & alert flags for clean Mehsana demo state
    localStorage.setItem('safai_sathi_ward_duty_over_by_date', JSON.stringify({ [`${todayKey}_${DEMO_WARD_ID}`]: false }));
    localStorage.setItem('safai_sathi_missed_reports_by_date', JSON.stringify({}));
    localStorage.setItem('safai_sathi_arrival_alerts_by_date', JSON.stringify({}));

    localStorage.setItem(CITY_VERSION_KEY, CURRENT_CITY_VERSION);
  } else {
    // Ensure new collections exist even if user clears individual keys
    if (!localStorage.getItem('safai_sathi_bulk_bookings')) {
      localStorage.setItem('safai_sathi_bulk_bookings', JSON.stringify(DEMO_BULK_BOOKINGS));
    }
    if (!localStorage.getItem('safai_sathi_service_ratings')) {
      localStorage.setItem('safai_sathi_service_ratings', JSON.stringify(DEMO_RATINGS));
    }
    if (!localStorage.getItem('safai_sathi_extra_van_requests')) {
      localStorage.setItem('safai_sathi_extra_van_requests', JSON.stringify(DEMO_EXTRA_VAN_REQUESTS));
    }
  }

  try {
    window.dispatchEvent(new CustomEvent('safai_sathi_wards_updated', { detail: { wards: DEMO_WARDS } }));
    window.dispatchEvent(new CustomEvent('safai_sathi_collection_updated'));
    window.dispatchEvent(new CustomEvent('safai_sathi_complaints_synced', { detail: DEMO_COMPLAINTS }));
  } catch {}

  console.log('Demo data synchronized for Mehsana (W03 - Visnagar Link Road & Pilaji Ganj)');

  return {
    deviceId: DEMO_DEVICE_ID,
    wardId: DEMO_WARD_ID,
    citizen: DEMO_CITIZEN,
    wards: DEMO_WARDS,
    routes: DEMO_ROUTES,
    vans: DEMO_VANS,
    complaints: DEMO_COMPLAINTS,
    notices: DEMO_NOTICES,
    ratings: DEMO_RATINGS,
    extraVanRequests: DEMO_EXTRA_VAN_REQUESTS,
    bulkBookings: DEMO_BULK_BOOKINGS,
    feedback: DEMO_FEEDBACK,
    wardDuty: DEMO_WARD_DUTY,
  };
}
