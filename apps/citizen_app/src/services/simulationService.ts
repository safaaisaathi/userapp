import { StorageService } from './storageService';
import { Ward, Van } from '../types';
import { SEED_WARDS, SEED_VANS } from '../core/seedData';
import { CONSTANTS } from '../core/constants';
import { DEMO_VANS } from '../demo/demoData';
import mehsanaMockData from '../data/mehsana_mock_data.json';

const IS_DEMO = import.meta.env.VITE_DEMO_MODE === 'true';

export interface LocationCoords {
  lat: number;
  lng: number;
}

export class GeoService {
  /**
   * Calculates Haversine distance between two coordinates in meters
   */
  static getDistanceMeters(p1: LocationCoords, p2: LocationCoords): number {
    const R = 6371e3; // Earth radius in meters
    const phi1 = (p1.lat * Math.PI) / 180;
    const phi2 = (p2.lat * Math.PI) / 180;
    const deltaPhi = ((p2.lat - p1.lat) * Math.PI) / 180;
    const deltaLambda = ((p2.lng - p1.lng) * Math.PI) / 180;

    const a =
      Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
      Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Checks if a GPS coordinate is inside a polygon boundary (Ray Casting algorithm)
   */
  static isPointInPolygon(point: LocationCoords, polygon: [number, number][]): boolean {
    const x = point.lat;
    const y = point.lng;
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i][0];
      const yi = polygon[i][1];
      const xj = polygon[j][0];
      const yj = polygon[j][1];
      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Matches coordinates to the exact ward polygon boundary.
   * Falls back to nearest ward centroid if point is outside all polygons.
   */
  static findWardByLocation(
    location: LocationCoords,
    wards: Ward[] = typeof window !== 'undefined' ? StorageService.getWards() : SEED_WARDS
  ): Ward | null {
    for (const ward of wards) {
      if (ward.polygon && ward.polygon.length >= 3) {
        if (this.isPointInPolygon(location, ward.polygon)) {
          return ward;
        }
      }
    }

    let closestWard: Ward | null = null;
    let minDistance = Infinity;
    for (const ward of wards) {
      const dist = this.getDistanceMeters(location, ward.center);
      if (dist < minDistance) {
        minDistance = dist;
        closestWard = ward;
      }
    }
    return closestWard;
  }

  /**
   * Reverse geocodes coordinates to a real-world human-readable street/locality address.
   */
  static async reverseGeocode(location: LocationCoords): Promise<string | null> {
    const lat = location.lat;
    const lng = location.lng;

    // 1. OpenStreetMap Nominatim
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 4500);
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'SafaaiSaathiPWA/1.0' },
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const addr = data.address || {};
        const road = addr.road || addr.pedestrian || addr.suburb || addr.neighbourhood;
        const area = addr.suburb || addr.neighbourhood || addr.residential;
        const city = addr.city || addr.town || addr.village || addr.county;
        const state = addr.state;

        const parts = [road, area, city, state].filter(Boolean);
        const cleanParts = parts.filter((item, pos, ary) => !pos || item !== ary[pos - 1]);

        if (cleanParts.length >= 2) {
          return cleanParts.join(', ');
        }
        if (data.display_name) {
          const split = data.display_name.split(',');
          return split.slice(0, 3).map((s: string) => s.trim()).join(', ');
        }
      }
    } catch {}

    // 2. Fallback to BigDataCloud reverse geocoder
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (res.ok) {
        const data = await res.json();
        const parts = [
          data.locality || data.localityInfo?.administrative?.[3]?.name,
          data.city || data.localityInfo?.administrative?.[2]?.name,
          data.principalSubdivision,
        ].filter(Boolean);

        if (parts.length > 0) {
          return parts.join(', ');
        }
      }
    } catch {}

    return null;
  }

  /**
   * Calculates ETA in minutes based on distance and average van speed
   */
  static calculateEtaMinutes(distanceMeters: number, _speedKmph = CONSTANTS.AVG_VAN_SPEED_KMPH): number {
    if (distanceMeters <= 250) return 0;
    const minutes = Math.round(distanceMeters / 250);
    return Math.min(12, Math.max(1, minutes));
  }

  /**
   * Generates a Mehsana ticket ID: MHS-YYYYMMDD-NNNN
   */
  static generateTicketId(): string {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    return `MHS-${yyyy}${mm}${dd}-${randomDigits}`;
  }
}

// Synchronized Mehsana waypoints from mehsana_mock_data.json
const ROUTE_01_WAYPOINTS: LocationCoords[] = mehsanaMockData.routes[0].waypoints.map(wp => ({
  lat: wp.lat,
  lng: wp.lng,
}));

const ROUTE_02_WAYPOINTS: LocationCoords[] = mehsanaMockData.routes[1].waypoints.map(wp => ({
  lat: wp.lat,
  lng: wp.lng,
}));

export class VanSimulationEngine {
  private static route1Index = 6; // Near Pilaji Ganj / Visnagar Link Road (W03)
  private static route2Index = 0;
  private static tickCount = 0;

  private static listeners: ((vans: Van[]) => void)[] = [];
  private static arrivalAlertListeners: ((wardId: string, van: Van) => void)[] = [];
  private static dutyCompletedListeners: ((wardId: string, van: Van) => void)[] = [];
  private static vanPassedListeners: ((wardId: string, van: Van) => void)[] = [];

  private static alertedWards = new Set<string>();
  private static completedWards = new Set<string>();
  private static passedWards = new Set<string>();
  private static prevDistances = new Map<string, number>();
  private static hasTickedOnce = false;
  private static timer: any = null;

  static startSimulation(intervalMs = 4000): void {
    if (this.timer) return;

    this.timer = setInterval(() => {
      this.tickCount += 1;
      this.route1Index = (this.route1Index + 1) % ROUTE_01_WAYPOINTS.length;
      this.route2Index = (this.route2Index + 1) % ROUTE_02_WAYPOINTS.length;

      const pRoute1 = ROUTE_01_WAYPOINTS[this.route1Index];
      const pRoute2 = ROUTE_02_WAYPOINTS[this.route2Index];

      const sourceVans = IS_DEMO ? DEMO_VANS : SEED_VANS;

      const updatedVans: Van[] = sourceVans.map((v, idx) => {
        const p = v.routeId === 'RT-MHS-02' ? pRoute2 : pRoute1;
        if (idx === 0 || !IS_DEMO) {
          return {
            ...v,
            status: 'on_shift' as const,
            lastLocation: {
              lat: p.lat,
              lng: p.lng,
              updatedAt: new Date().toISOString(),
              speedKmph: 16 + Math.floor(Math.random() * 4),
            },
            batteryPct: Math.max(20, (v.batteryPct ?? 84) - (Math.random() > 0.85 ? 1 : 0)),
          };
        }
        return {
          ...v,
          status: 'on_shift' as const,
          lastLocation: {
            ...v.lastLocation,
            updatedAt: new Date().toISOString(),
          },
        };
      });

      const activeWards = typeof window !== 'undefined' ? StorageService.getWards() : SEED_WARDS;

      for (const v of updatedVans) {
        for (const ward of activeWards) {
          const dist = GeoService.getDistanceMeters(v.lastLocation, ward.center);
          const distKey = `${v.id}_${ward.id}`;
          const prevDist = this.prevDistances.get(distKey);
          this.prevDistances.set(distKey, dist);

          const isDutyDone = this.isWardDutyOver(ward.id);
          const alreadyAlerted =
            this.alertedWards.has(ward.id) ||
            (typeof window !== 'undefined' && StorageService.hasAlertedArrivalToday(ward.id));

          if (this.hasTickedOnce && !isDutyDone && !alreadyAlerted && ward.routeId === v.routeId) {
            const enteredFromOutside = prevDist !== undefined && prevDist > 450 && dist <= 450;
            if (enteredFromOutside) {
              this.alertedWards.add(ward.id);
              if (typeof window !== 'undefined') {
                StorageService.setAlertedArrivalToday(ward.id);
              }
              this.notifyArrival(ward.id, v);
            }
          }

          // Detect when van passes ward center / user zone and moves past (or after 3 ticks in demo pass)
          const hasPassedPreviously = this.passedWards.has(ward.id);
          const justPassedZone =
            this.hasTickedOnce &&
            !hasPassedPreviously &&
            ((prevDist !== undefined && prevDist <= 450 && dist > 450) || (IS_DEMO && this.tickCount >= 4));

          if (justPassedZone) {
            this.passedWards.add(ward.id);
            this.notifyVanPassed(ward.id, v);
          }
        }
      }

      this.hasTickedOnce = true;
      this.listeners.forEach(fn => fn(updatedVans));
    }, intervalMs);
  }

  static stopSimulation(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  static onVansUpdate(fn: (vans: Van[]) => void): () => void {
    this.listeners.push(fn);
    fn(IS_DEMO ? DEMO_VANS : SEED_VANS);
    return () => {
      this.listeners = this.listeners.filter(l => l !== fn);
    };
  }

  static onArrivalAlert(fn: (wardId: string, van: Van) => void): () => void {
    this.arrivalAlertListeners.push(fn);
    return () => {
      this.arrivalAlertListeners = this.arrivalAlertListeners.filter(l => l !== fn);
    };
  }

  static onDutyCompleted(fn: (wardId: string, van: Van) => void): () => void {
    this.dutyCompletedListeners.push(fn);
    return () => {
      this.dutyCompletedListeners = this.dutyCompletedListeners.filter(l => l !== fn);
    };
  }

  static onVanPassedUser(fn: (wardId: string, van: Van) => void): () => void {
    this.vanPassedListeners.push(fn);
    return () => {
      this.vanPassedListeners = this.vanPassedListeners.filter(l => l !== fn);
    };
  }

  static isWardDutyOver(wardId: string): boolean {
    if (typeof window !== 'undefined' && StorageService.isWardDutyOver(wardId)) {
      return true;
    }
    return this.completedWards.has(wardId);
  }

  static markWardDutyCompleted(wardId: string, van?: Van): void {
    if (this.completedWards.has(wardId)) return;
    this.completedWards.add(wardId);
    if (typeof window !== 'undefined') {
      StorageService.setWardDutyOver(wardId, true);
    }
    const resolvedVan =
      van ||
      SEED_VANS.find(v => {
        const ward = SEED_WARDS.find(w => w.id === wardId);
        return ward && v.routeId === ward.routeId;
      }) ||
      SEED_VANS[0];
    this.notifyDutyCompleted(wardId, resolvedVan);
  }

  static resetArrivalAlert(wardId: string): void {
    this.alertedWards.delete(wardId);
    if (typeof window !== 'undefined') {
      StorageService.resetAlertedArrivalToday(wardId);
    }
  }

  static resetWardDuty(wardId: string): void {
    this.completedWards.delete(wardId);
    if (typeof window !== 'undefined') {
      StorageService.resetWardDutyOver(wardId);
    }
  }

  private static notifyDutyCompleted(wardId: string, van: Van): void {
    this.dutyCompletedListeners.forEach(fn => fn(wardId, van));
  }

  private static notifyArrival(wardId: string, van: Van): void {
    this.arrivalAlertListeners.forEach(fn => fn(wardId, van));
  }

  private static notifyVanPassed(wardId: string, van: Van): void {
    this.vanPassedListeners.forEach(fn => fn(wardId, van));
  }
}
