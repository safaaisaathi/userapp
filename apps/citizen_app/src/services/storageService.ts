import { firebaseService } from './firebaseService';
import {
  Complaint,
  CitizenCollectionFeedback,
  AppTheme,
  Ward,
  BulkWasteBooking,
  ServiceRating,
  ExtraVanRequest,
} from '../types';
import { SEED_WARDS } from '../core/seedData';

const STORAGE_KEYS = {
  DEVICE_ID: 'safai_sathi_device_id',
  WARD_ID: 'safai_sathi_selected_ward_id',
  CITIZEN_ADDRESS: 'safai_sathi_citizen_address_text',
  LANGUAGE: 'safai_sathi_language',
  THEME: 'safai_sathi_theme_mode',
  INTRO_SEEN: 'safai_sathi_intro_completed',
  PHONE: 'safai_sathi_verified_phone',
  COMPLAINTS: 'safai_sathi_my_complaints',
  MISSED_REPORTS: 'safai_sathi_missed_reports_by_date',
  FEEDBACK: 'safai_sathi_collection_feedback',
  WARD_DUTY_OVER: 'safai_sathi_ward_duty_over_by_date',
  ARRIVAL_ALERTS: 'safai_sathi_arrival_alerts_by_date',
  ADMIN_WARDS: 'safai_sathi_admin_wards',
  BULK_BOOKINGS: 'safai_sathi_bulk_bookings',
  SERVICE_RATINGS: 'safai_sathi_service_ratings',
  EXTRA_VAN_REQUESTS: 'safai_sathi_extra_van_requests',
  DRIVE_PLEDGES: 'safai_sathi_drive_pledges',
};

export class StorageService {
  static getDeviceId(): string {
    let id = localStorage.getItem(STORAGE_KEYS.DEVICE_ID);
    if (!id) {
      id = 'dev_' + Math.random().toString(36).substring(2, 10) + '_' + Date.now().toString(36);
      localStorage.setItem(STORAGE_KEYS.DEVICE_ID, id);
    }
    return id;
  }

  static getSelectedWardId(): string | null {
    return localStorage.getItem(STORAGE_KEYS.WARD_ID);
  }

  static setSelectedWardId(wardId: string): void {
    localStorage.setItem(STORAGE_KEYS.WARD_ID, wardId);
  }

  static getCitizenAddress(): string {
    return localStorage.getItem(STORAGE_KEYS.CITIZEN_ADDRESS) || 'Visnagar Link Road, Mehsana 384001';
  }

  static setCitizenAddress(addressText: string, wardId?: string): void {
    localStorage.setItem(STORAGE_KEYS.CITIZEN_ADDRESS, addressText);
    if (wardId) {
      localStorage.setItem(STORAGE_KEYS.WARD_ID, wardId);
    }
  }

  static getLanguage(): 'gu' | 'en' {
    const lang = localStorage.getItem(STORAGE_KEYS.LANGUAGE);
    return lang === 'en' ? 'en' : 'gu';
  }

  static setLanguage(lang: 'gu' | 'en'): void {
    localStorage.setItem(STORAGE_KEYS.LANGUAGE, lang);
  }

  static getTheme(): AppTheme {
    const theme = localStorage.getItem(STORAGE_KEYS.THEME) as AppTheme;
    return theme || 'system';
  }

  static setTheme(theme: AppTheme): void {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  }

  static hasSeenIntro(): boolean {
    return localStorage.getItem(STORAGE_KEYS.INTRO_SEEN) === 'true';
  }

  static setHasSeenIntro(seen: boolean): void {
    localStorage.setItem(STORAGE_KEYS.INTRO_SEEN, seen ? 'true' : 'false');
  }

  static getComplaints(): Complaint[] {
    const data = localStorage.getItem(STORAGE_KEYS.COMPLAINTS);
    if (!data) return [];
    try {
      const list: Complaint[] = JSON.parse(data);
      let updated = false;
      const now = Date.now();
      list.forEach(c => {
        if (c.status === 'pending_verification' && c.adminResolvedAt) {
          const resolvedTime = new Date(c.adminResolvedAt).getTime();
          if (now - resolvedTime >= 24 * 3600 * 1000) {
            c.status = 'auto_resolved';
            c.resolvedAt = new Date().toISOString();
            c.resolvedNote = 'Auto-resolved after 24h citizen verification window';
            updated = true;
          }
        }
      });
      if (updated) {
        localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(list));
      }
      return list;
    } catch {
      return [];
    }
  }

  static saveComplaint(complaint: Complaint): void {
    const complaints = this.getComplaints();
    const existingIndex = complaints.findIndex(c => c.id === complaint.id);

    if (!complaint.syncStatus) {
      complaint.syncStatus = 'pending_sync';
    }

    if (existingIndex >= 0) {
      complaints[existingIndex] = complaint;
    } else {
      complaints.unshift(complaint);
    }

    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));

    firebaseService
      .syncComplaintToCloud(complaint)
      .then(res => {
        if (res.success) {
          StorageService.updateComplaintSyncStatus(complaint.id, 'synced');
        } else {
          StorageService.updateComplaintSyncStatus(complaint.id, 'pending_sync');
        }
      })
      .catch(() => {
        StorageService.updateComplaintSyncStatus(complaint.id, 'pending_sync');
      });

    window.dispatchEvent(new CustomEvent('safai_sathi_new_complaint', { detail: complaint }));
  }

  static saveComplaintLocally(complaint: Complaint): void {
    const complaints = this.getComplaints();
    const existingIndex = complaints.findIndex(c => c.id === complaint.id);

    const updatedComplaint: Complaint = {
      ...(existingIndex >= 0 ? complaints[existingIndex] : {}),
      ...complaint,
      syncStatus: 'synced',
    };

    if (existingIndex >= 0) {
      complaints[existingIndex] = updatedComplaint;
    } else {
      complaints.unshift(updatedComplaint);
    }

    localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
    window.dispatchEvent(new CustomEvent('safai_sathi_complaints_synced', { detail: complaints }));
  }

  static updateComplaintSyncStatus(complaintId: string, syncStatus: 'synced' | 'pending_sync'): void {
    const complaints = this.getComplaints();
    const target = complaints.find(c => c.id === complaintId);
    if (target && target.syncStatus !== syncStatus) {
      target.syncStatus = syncStatus;
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
      window.dispatchEvent(new CustomEvent('safai_sathi_complaints_synced', { detail: complaints }));
    }
  }

  static async retryPendingSync(): Promise<void> {
    const complaints = this.getComplaints();
    const pending = complaints.filter(c => c.syncStatus === 'pending_sync');

    if (pending.length > 0) {
      for (const item of pending) {
        const res = await firebaseService.syncComplaintToCloud(item);
        if (res.success) {
          item.syncStatus = 'synced';
        }
      }
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
      window.dispatchEvent(new CustomEvent('safai_sathi_complaints_synced', { detail: complaints }));
    }

    const feedbackData = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (feedbackData) {
      try {
        const feedbackList: CitizenCollectionFeedback[] = JSON.parse(feedbackData);
        const pendingFeedback = feedbackList.filter(f => f.syncStatus === 'pending_sync');
        if (pendingFeedback.length > 0) {
          let anyUpdated = false;
          for (const fb of pendingFeedback) {
            const success = await firebaseService.syncFeedbackToCloud(fb);
            if (success) {
              fb.syncStatus = 'synced';
              anyUpdated = true;
            }
          }
          if (anyUpdated) {
            localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(feedbackList));
          }
        }
      } catch {}
    }
  }

  static markComplaintResolved(complaintId: string, resolvedPhotoUrl: string, resolvedNote?: string): void {
    const complaints = this.getComplaints();
    const target = complaints.find(c => c.id === complaintId);
    if (target) {
      target.status = 'resolved';
      target.resolvedPhotoUrl = resolvedPhotoUrl;
      target.resolvedAt = new Date().toISOString();
      target.resolvedNote = resolvedNote;
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
      firebaseService.syncComplaintToCloud(target).catch(() => {});
    }
  }

  static adminResolveComplaint(
    complaintId: string,
    cleanedPhotoUrl: string,
    cleaningNote?: string,
    workerName?: string
  ): void {
    const complaints = this.getComplaints();
    const target = complaints.find(c => c.id === complaintId);
    if (target) {
      const now = new Date();
      target.status = 'pending_verification';
      target.adminResolvedPhotoUrl = cleanedPhotoUrl;
      target.adminResolvedAt = now.toISOString();
      target.adminResolvedNote = cleaningNote || 'Cleaned by Mehsana Nagarpalika sanitation worker';
      target.workerName = workerName || 'Mehsana Sanitation Squad';
      target.autoResolveDeadline = new Date(now.getTime() + 24 * 3600 * 1000).toISOString();
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
      firebaseService.syncComplaintToCloud(target).catch(() => {});
    }
  }

  static citizenVerifyResolution(
    complaintId: string,
    confirmed: boolean,
    proofPhotoUrl: string,
    reason?: string
  ): void {
    const complaints = this.getComplaints();
    const target = complaints.find(c => c.id === complaintId);
    if (target) {
      const now = new Date().toISOString();
      if (confirmed) {
        target.status = 'resolved';
        target.resolvedPhotoUrl = proofPhotoUrl;
        target.resolvedAt = now;
        target.resolvedNote = reason || 'Verified clean by citizen with camera proof';
        target.citizenVerifiedAt = now;
        target.citizenVerifiedStatus = 'confirmed';
      } else {
        target.status = 'reopened';
        target.citizenVerifiedAt = now;
        target.citizenVerifiedStatus = 'rejected';
        target.citizenRejectPhotoUrl = proofPhotoUrl;
        target.citizenRejectReason = reason || 'Citizen reported spot still unclean';
        target.note = `Disputed by citizen: ${reason || 'Still unclean'}`;
      }
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
      firebaseService.syncComplaintToCloud(target).catch(() => {});
    }
  }

  static reopenComplaint(complaintId: string, proofPhotoUrl: string, reason?: string): void {
    const complaints = this.getComplaints();
    const target = complaints.find(c => c.id === complaintId);
    if (target) {
      const now = new Date().toISOString();
      target.status = 'reopened';
      target.reopenedAt = now;
      target.reopenPhotoUrl = proofPhotoUrl;
      target.reopenReason = reason || 'Reopened with fresh photo proof';
      target.note = `Reopened on ${now}: ${reason || 'Issue persisted'}`;
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
      firebaseService.syncComplaintToCloud(target).catch(() => {});
    }
  }

  static updateComplaintStatus(complaintId: string, status: Complaint['status'], escalationLevel?: number): void {
    const complaints = this.getComplaints();
    const target = complaints.find(c => c.id === complaintId);
    if (target) {
      target.status = status;
      if (escalationLevel !== undefined) {
        target.escalationLevel = escalationLevel;
      }
      localStorage.setItem(STORAGE_KEYS.COMPLAINTS, JSON.stringify(complaints));
      firebaseService.syncComplaintToCloud(target).catch(() => {});
    }
  }

  static getTodayKey(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  static hasReportedMissedToday(wardId: string): boolean {
    const key = `${this.getTodayKey()}_${wardId}`;
    const data = localStorage.getItem(STORAGE_KEYS.MISSED_REPORTS);
    if (!data) return false;
    try {
      const records = JSON.parse(data);
      return Boolean(records[key]);
    } catch {
      return false;
    }
  }

  static markReportedMissedToday(wardId: string): void {
    const key = `${this.getTodayKey()}_${wardId}`;
    const data = localStorage.getItem(STORAGE_KEYS.MISSED_REPORTS);
    let records: Record<string, boolean> = {};
    if (data) {
      try {
        records = JSON.parse(data);
      } catch {
        records = {};
      }
    }
    records[key] = true;
    localStorage.setItem(STORAGE_KEYS.MISSED_REPORTS, JSON.stringify(records));
  }

  static isGarbageCollectedToday(wardId: string): boolean {
    const today = this.getTodayKey();
    const data = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (!data) return false;
    try {
      const list = JSON.parse(data);
      return list.some(
        (item: CitizenCollectionFeedback) =>
          item.wardId === wardId && item.date === today && item.collectionStatus === 'collected'
      );
    } catch {
      return false;
    }
  }

  static getTodayFeedbackStatus(wardId: string): CitizenCollectionFeedback | null {
    const today = this.getTodayKey();
    const data = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (!data) return null;
    try {
      const list: CitizenCollectionFeedback[] = JSON.parse(data);
      return list.find(item => item.wardId === wardId && item.date === today) || null;
    } catch {
      return null;
    }
  }

  static hasAlertedArrivalToday(wardId: string): boolean {
    const today = this.getTodayKey();
    const key = `${today}_${wardId}`;
    const data = localStorage.getItem(STORAGE_KEYS.ARRIVAL_ALERTS);
    if (!data) return false;
    try {
      const records = JSON.parse(data);
      return Boolean(records[key]);
    } catch {
      return false;
    }
  }

  static setAlertedArrivalToday(wardId: string): void {
    const today = this.getTodayKey();
    const key = `${today}_${wardId}`;
    let records: Record<string, boolean> = {};
    const data = localStorage.getItem(STORAGE_KEYS.ARRIVAL_ALERTS);
    if (data) {
      try {
        records = JSON.parse(data);
      } catch {
        records = {};
      }
    }
    records[key] = true;
    localStorage.setItem(STORAGE_KEYS.ARRIVAL_ALERTS, JSON.stringify(records));
  }

  static getWards(): Ward[] {
    const data = localStorage.getItem(STORAGE_KEYS.ADMIN_WARDS);
    if (!data) return SEED_WARDS;
    try {
      const parsed = JSON.parse(data);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      return SEED_WARDS;
    } catch {
      return SEED_WARDS;
    }
  }

  static saveWards(wards: Ward[]): void {
    localStorage.setItem(STORAGE_KEYS.ADMIN_WARDS, JSON.stringify(wards));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('safai_sathi_wards_updated', { detail: { wards } }));
    }
  }

  static saveWard(ward: Ward): void {
    const wards = this.getWards();
    const idx = wards.findIndex(w => w.id === ward.id);
    if (idx >= 0) {
      wards[idx] = ward;
    } else {
      wards.push(ward);
    }
    this.saveWards(wards);
  }

  static deleteWard(wardId: string): void {
    const wards = this.getWards().filter(w => w.id !== wardId);
    this.saveWards(wards);
  }

  static resetWardsToDefault(): void {
    localStorage.removeItem(STORAGE_KEYS.ADMIN_WARDS);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('safai_sathi_wards_updated', { detail: { wards: SEED_WARDS } }));
    }
  }

  static resetAlertedArrivalToday(wardId: string): void {
    const today = this.getTodayKey();
    const key = `${today}_${wardId}`;
    const data = localStorage.getItem(STORAGE_KEYS.ARRIVAL_ALERTS);
    if (!data) return;
    try {
      const records = JSON.parse(data);
      delete records[key];
      localStorage.setItem(STORAGE_KEYS.ARRIVAL_ALERTS, JSON.stringify(records));
    } catch {}
  }

  static isWardDutyOver(wardId: string): boolean {
    const today = this.getTodayKey();
    const key = `${today}_${wardId}`;
    const data = localStorage.getItem(STORAGE_KEYS.WARD_DUTY_OVER);
    if (!data) return false;
    try {
      const records = JSON.parse(data);
      return Boolean(records[key]);
    } catch {
      return false;
    }
  }

  static setWardDutyOver(wardId: string, isOver: boolean = true): void {
    const today = this.getTodayKey();
    const key = `${today}_${wardId}`;
    let records: Record<string, boolean> = {};
    const data = localStorage.getItem(STORAGE_KEYS.WARD_DUTY_OVER);
    if (data) {
      try {
        records = JSON.parse(data);
      } catch {}
    }
    records[key] = isOver;
    localStorage.setItem(STORAGE_KEYS.WARD_DUTY_OVER, JSON.stringify(records));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('safai_sathi_ward_duty_updated', { detail: { wardId, isOver } }));
    }
  }

  static resetWardDutyOver(wardId: string): void {
    const today = this.getTodayKey();
    const key = `${today}_${wardId}`;
    const data = localStorage.getItem(STORAGE_KEYS.WARD_DUTY_OVER);
    if (!data) return;
    try {
      const records = JSON.parse(data);
      delete records[key];
      localStorage.setItem(STORAGE_KEYS.WARD_DUTY_OVER, JSON.stringify(records));
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('safai_sathi_ward_duty_updated', { detail: { wardId, isOver: false } }));
      }
    } catch {}
  }

  static resetGarbageCollectedToday(wardId: string): void {
    const today = this.getTodayKey();
    const data = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (!data) return;
    try {
      let list = JSON.parse(data);
      list = list.filter(
        (item: CitizenCollectionFeedback) =>
          !(item.wardId === wardId && item.date === today && item.collectionStatus === 'collected')
      );
      localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(list));
      window.dispatchEvent(new CustomEvent('safai_sathi_collection_updated'));
    } catch {}
  }

  static saveFeedback(feedback: CitizenCollectionFeedback): void {
    const data = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    let list: CitizenCollectionFeedback[] = [];
    if (data) {
      try {
        list = JSON.parse(data);
      } catch {
        list = [];
      }
    }

    if (!feedback.syncStatus) {
      feedback.syncStatus = 'pending_sync';
    }

    list.unshift(feedback);
    localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(list));

    firebaseService
      .syncFeedbackToCloud(feedback)
      .then((success) => {
        if (success) {
          StorageService.updateFeedbackSyncStatus(feedback.id, 'synced');
        }
      })
      .catch(() => {});

    window.dispatchEvent(new CustomEvent('safai_sathi_collection_updated', { detail: feedback }));
  }

  static updateFeedbackSyncStatus(feedbackId: string, syncStatus: 'synced' | 'pending_sync'): void {
    const data = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (!data) return;
    try {
      const list: CitizenCollectionFeedback[] = JSON.parse(data);
      const target = list.find(f => f.id === feedbackId);
      if (target && target.syncStatus !== syncStatus) {
        target.syncStatus = syncStatus;
        localStorage.setItem(STORAGE_KEYS.FEEDBACK, JSON.stringify(list));
      }
    } catch {}
  }

  static hasAnsweredFeedbackToday(wardId: string): boolean {
    const today = this.getTodayKey();
    const data = localStorage.getItem(STORAGE_KEYS.FEEDBACK);
    if (!data) return false;
    try {
      const list: CitizenCollectionFeedback[] = JSON.parse(data);
      return list.some(item => item.wardId === wardId && item.date === today);
    } catch {
      return false;
    }
  }

  // --- Paid Bulk Waste Bookings ---
  static getBulkBookings(): BulkWasteBooking[] {
    const data = localStorage.getItem(STORAGE_KEYS.BULK_BOOKINGS);
    if (!data) return [];
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  static saveBulkBooking(booking: BulkWasteBooking): void {
    const list = this.getBulkBookings();
    list.unshift(booking);
    localStorage.setItem(STORAGE_KEYS.BULK_BOOKINGS, JSON.stringify(list));
    firebaseService.syncBulkBookingToCloud(booking).catch(() => {});
    window.dispatchEvent(new CustomEvent('safai_sathi_bulk_updated', { detail: list }));
  }

  // --- Service Ratings & Extra Van Requests ---
  static getServiceRatings(): ServiceRating[] {
    const data = localStorage.getItem(STORAGE_KEYS.SERVICE_RATINGS);
    if (!data) return [];
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  static saveServiceRating(rating: ServiceRating): void {
    const list = this.getServiceRatings();
    list.unshift(rating);
    localStorage.setItem(STORAGE_KEYS.SERVICE_RATINGS, JSON.stringify(list));
    firebaseService.syncServiceRatingToCloud(rating).catch(() => {});
    window.dispatchEvent(new CustomEvent('safai_sathi_ratings_updated', { detail: list }));
  }

  static getExtraVanRequests(): ExtraVanRequest[] {
    const data = localStorage.getItem(STORAGE_KEYS.EXTRA_VAN_REQUESTS);
    if (!data) return [];
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  static saveExtraVanRequest(req: ExtraVanRequest): void {
    const list = this.getExtraVanRequests();
    list.unshift(req);
    localStorage.setItem(STORAGE_KEYS.EXTRA_VAN_REQUESTS, JSON.stringify(list));
    firebaseService.syncExtraVanRequestToCloud(req).catch(() => {});
    window.dispatchEvent(new CustomEvent('safai_sathi_extra_van_updated', { detail: list }));
  }

  // --- Cleanliness Drive Pledges ---
  static getPledgedDriveIds(): string[] {
    const data = localStorage.getItem(STORAGE_KEYS.DRIVE_PLEDGES);
    if (!data) return [];
    try {
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  static toggleDrivePledge(driveId: string): string[] {
    const current = this.getPledgedDriveIds();
    const next = current.includes(driveId)
      ? current.filter(id => id !== driveId)
      : [...current, driveId];
    localStorage.setItem(STORAGE_KEYS.DRIVE_PLEDGES, JSON.stringify(next));
    return next;
  }
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    StorageService.retryPendingSync();
  });
}
