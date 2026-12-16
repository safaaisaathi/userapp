// Synchronized Mehsana ecosystem mock dataset slice
// Derives directly from mehsana_mock_data.json for Citizen, Driver, and Admin consistency.

import mehsanaMockData from '../data/mehsana_mock_data.json';
import {
  Ward,
  Route,
  Van,
  Complaint,
  CitizenCollectionFeedback,
  BulkWasteBooking,
  ServiceRating,
  ExtraVanRequest,
} from '../types';

export const DEMO_DEVICE_ID = mehsanaMockData.residentProfiles[0].deviceId;
export const DEMO_WARD_ID = mehsanaMockData.residentProfiles[0].wardId;

function getDateStr(dayOffset = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export const DEMO_CITIZEN = mehsanaMockData.residentProfiles[0];

export const DEMO_WARDS: Ward[] = mehsanaMockData.wards as unknown as Ward[];

export const DEMO_ROUTES: Route[] = mehsanaMockData.routes as unknown as Route[];

// Citizen map displays the primary designated household collection van (VAN-01: GJ-02-GV-2401)
export const DEMO_VANS: Van[] = [
  (mehsanaMockData.vans as unknown as Van[])[0],
];

export const DEMO_ALL_VANS: Van[] = mehsanaMockData.vans as unknown as Van[];

export const DEMO_COMPLAINTS: Complaint[] = mehsanaMockData.complaints as unknown as Complaint[];

export const DEMO_NOTICES = mehsanaMockData.notices;

export const DEMO_RATINGS: ServiceRating[] = mehsanaMockData.serviceRatings as unknown as ServiceRating[];

export const DEMO_EXTRA_VAN_REQUESTS: ExtraVanRequest[] =
  mehsanaMockData.extraVanRequests as unknown as ExtraVanRequest[];

export const DEMO_BULK_BOOKINGS: BulkWasteBooking[] =
  mehsanaMockData.bulkWasteBookings as unknown as BulkWasteBooking[];

export const DEMO_FEEDBACK: CitizenCollectionFeedback[] =
  mehsanaMockData.postPickupVerifications as unknown as CitizenCollectionFeedback[];

export const DEMO_WARD_DUTY = [
  {
    id: `${getDateStr(0)}_${DEMO_WARD_ID}`,
    wardId: DEMO_WARD_ID,
    date: getDateStr(0),
    status: 'in_progress',
    isDutyOver: false,
    vanId: 'VAN-01',
    tripId: DEMO_VANS[0]?.currentTripId || 'TRIP-MHS-01',
    updatedAt: new Date().toISOString(),
  },
];
