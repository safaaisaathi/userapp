/**
 * Safaai Saathi - Firebase Firestore & Auth Integration Service
 * Enables cloud synchronization of citizen sanitation tickets,
 * bulk waste bookings, service ratings, and extra van requests
 * with the Municipal Admin Web Dashboard.
 */
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
  Firestore,
  serverTimestamp,
} from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged, Auth, User } from 'firebase/auth';
import {
  Complaint,
  CitizenCollectionFeedback,
  BulkWasteBooking,
  ServiceRating,
  ExtraVanRequest,
} from '../types';

// Default Firebase Configuration (reads from Vite env or fallback to project defaults)
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDemo-Mehsana-SafaaiSaathi2026',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'safai-saathi-mehsana.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'safai-saathi-mehsana',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'safai-saathi-mehsana.appspot.com',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1029384756',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1029384756:web:a1b2c3d4e5f6',
};

class FirebaseService {
  private app: FirebaseApp | null = null;
  private db: Firestore | null = null;
  private auth: Auth | null = null;
  private currentUser: User | null = null;
  private authInitPromise: Promise<string | null> | null = null;
  private isConfigured: boolean = false;

  constructor() {
    this.init();
  }

  private init() {
    try {
      this.app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
      this.db = getFirestore(this.app);
      this.auth = getAuth(this.app);
      this.isConfigured = true;

      this.authInitPromise = signInAnonymously(this.auth)
        .then((cred) => {
          this.currentUser = cred.user;
          return cred.user.uid;
        })
        .catch(() => null);

      onAuthStateChanged(this.auth, (user) => {
        this.currentUser = user;
      });
    } catch (err) {
      console.warn('Firebase initialization in offline/fallback mode:', err);
      this.isConfigured = false;
    }
  }

  public async ensureAuth(): Promise<string | null> {
    if (this.currentUser?.uid) return this.currentUser.uid;
    if (this.authInitPromise) {
      const uid = await this.authInitPromise;
      if (uid) return uid;
    }
    if (this.auth) {
      try {
        const cred = await signInAnonymously(this.auth);
        this.currentUser = cred.user;
        return cred.user.uid;
      } catch {
        return null;
      }
    }
    return null;
  }

  public getUid(): string | null {
    return this.currentUser?.uid || null;
  }

  async syncComplaintToCloud(complaint: Complaint): Promise<{ success: boolean; cloudId: string }> {
    if (!this.db || !this.isConfigured) {
      return { success: false, cloudId: complaint.id };
    }

    try {
      const authUid = await this.ensureAuth();
      if (!authUid) return { success: false, cloudId: complaint.id };
      const docRef = doc(this.db, 'complaints', complaint.id);

      await setDoc(
        docRef,
        {
          ...complaint,
          syncStatus: 'synced',
          deviceId: authUid,
          serverReceivedAt: serverTimestamp(),
          syncSource: 'citizen_pwa_client',
        },
        { merge: true }
      );
      return { success: true, cloudId: complaint.id };
    } catch {
      return { success: false, cloudId: complaint.id };
    }
  }

  async syncFeedbackToCloud(feedback: CitizenCollectionFeedback): Promise<boolean> {
    if (!this.db || !this.isConfigured) return false;
    try {
      const authUid = await this.ensureAuth();
      if (!authUid) return false;
      const docId = `${feedback.date}_${feedback.wardId}_${authUid.slice(0, 10)}`;
      const docRef = doc(this.db, 'collectionFeedback', docId);
      await setDoc(
        docRef,
        {
          ...feedback,
          syncStatus: 'synced',
          deviceId: authUid,
          serverReceivedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    } catch {
      return false;
    }
  }

  async syncBulkBookingToCloud(booking: BulkWasteBooking): Promise<boolean> {
    if (!this.db || !this.isConfigured) return false;
    try {
      const authUid = await this.ensureAuth();
      if (!authUid) return false;
      const docRef = doc(this.db, 'bulkWasteBookings', booking.bookingId);
      await setDoc(
        docRef,
        {
          ...booking,
          syncStatus: 'synced',
          deviceId: authUid,
          serverReceivedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    } catch {
      return false;
    }
  }

  async syncServiceRatingToCloud(rating: ServiceRating): Promise<boolean> {
    if (!this.db || !this.isConfigured) return false;
    try {
      const authUid = await this.ensureAuth();
      if (!authUid) return false;
      const docRef = doc(this.db, 'serviceRatings', rating.id);
      await setDoc(
        docRef,
        {
          ...rating,
          syncStatus: 'synced',
          deviceId: authUid,
          serverReceivedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    } catch {
      return false;
    }
  }

  async syncExtraVanRequestToCloud(request: ExtraVanRequest): Promise<boolean> {
    if (!this.db || !this.isConfigured) return false;
    try {
      const authUid = await this.ensureAuth();
      if (!authUid) return false;
      const docRef = doc(this.db, 'extraVanRequests', request.id);
      await setDoc(
        docRef,
        {
          ...request,
          syncStatus: 'synced',
          requestedByDeviceId: authUid,
          serverReceivedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    } catch {
      return false;
    }
  }

  listenToTicketUpdates(complaintId: string, onUpdate: (updatedComplaint: Partial<Complaint>) => void): () => void {
    if (!this.db || !this.isConfigured) {
      return () => {};
    }

    try {
      const docRef = doc(this.db, 'complaints', complaintId);
      return onSnapshot(docRef, (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data() as Partial<Complaint>;
          onUpdate(data);
        }
      });
    } catch {
      return () => {};
    }
  }

  async checkWardDutyOver(wardId: string): Promise<boolean> {
    const today = new Date().toISOString().split('T')[0];
    if (this.db && this.isConfigured) {
      try {
        const docRef = doc(this.db, 'wardDuty', `${today}_${wardId}`);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          const data = snap.data();
          if (data.isDutyOver === true || data.status === 'completed') {
            return true;
          }
        }
      } catch {}
    }
    const data = localStorage.getItem('safai_sathi_ward_duty_over_by_date');
    if (data) {
      try {
        const records = JSON.parse(data);
        return Boolean(records[`${today}_${wardId}`]);
      } catch {}
    }
    return false;
  }

  async syncWardDutyToCloud(wardId: string, isOver: boolean = true): Promise<boolean> {
    if (!this.db || !this.isConfigured) return false;
    try {
      const today = new Date().toISOString().split('T')[0];
      const docRef = doc(this.db, 'wardDuty', `${today}_${wardId}`);
      await setDoc(
        docRef,
        {
          wardId,
          date: today,
          isDutyOver: isOver,
          status: isOver ? 'completed' : 'in_progress',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      return true;
    } catch {
      return false;
    }
  }

  getIsConfigured(): boolean {
    return this.isConfigured;
  }
}

export const firebaseService = new FirebaseService();
