import React, { useState, useEffect, useRef } from 'react';
import { Ward, Van, Complaint, AppTheme, CitizenCollectionFeedback } from './types';
import { SEED_WARDS, SEED_VANS } from './core/seedData';
import { StorageService } from './services/storageService';
import { VanSimulationEngine, LocationCoords } from './services/simulationService';
import { Language, translations } from './core/localization';
import { MapShell } from './components/MapShell';
import { PillNav, NavTab } from './components/PillNav';
import { MyComplaintsView } from './components/MyComplaintsView';
import { ServicesHubView } from './components/ServicesHubView';
import { SettingsView } from './components/SettingsView';
import { ReportProblemSheet } from './components/ReportProblemSheet';
import { PostCollectionModal } from './components/PostCollectionModal';
import { OnboardingModal } from './components/OnboardingModal';
import { BellRing } from 'lucide-react';
import confetti from 'canvas-confetti';

export const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(StorageService.getLanguage());
  const [theme, setTheme] = useState<AppTheme>(StorageService.getTheme());

  const [currentTab, setCurrentTab] = useState<NavTab>(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      if (window.location.hash === '#settings') return 'settings';
      if (window.location.hash === '#services') return 'services';
      if (window.location.hash === '#tickets' || window.location.hash === '#complaints') return 'complaints';
    }
    return 'map';
  });

  const [servicesSection, setServicesSection] = useState<'bulk' | 'rating'>('bulk');

  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === '#settings') setCurrentTab('settings');
      else if (window.location.hash === '#services') setCurrentTab('services');
      else if (window.location.hash === '#tickets' || window.location.hash === '#complaints') setCurrentTab('complaints');
      else if (window.location.hash === '#map') setCurrentTab('map');
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const [, setIsMapFullscreen] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    }
  }, [currentTab]);

  const [wardId, setWardId] = useState<string>(StorageService.getSelectedWardId() || SEED_WARDS[0].id);
  const [vans, setVans] = useState<Van[]>(SEED_VANS);
  const [complaints, setComplaints] = useState<Complaint[]>(StorageService.getComplaints());
  const [userLocation, setUserLocation] = useState<LocationCoords | null>(null);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [isPostCollectionOpen, setIsPostCollectionOpen] = useState(false);
  const [showPostPickupPrompt, setShowPostPickupPrompt] = useState(false);
  const [isIntroOpen, setIsIntroOpen] = useState(!StorageService.hasSeenIntro());
  const [hasReportedMissed, setHasReportedMissed] = useState(StorageService.hasReportedMissedToday(wardId));
  const [arrivalBanner, setArrivalBanner] = useState<{ visible: boolean; message: string }>({
    visible: false,
    message: '',
  });

  useEffect(() => {
    if (arrivalBanner.visible) {
      const timer = setTimeout(() => {
        setArrivalBanner({ visible: false, message: '' });
      }, 6500);
      return () => clearTimeout(timer);
    }
  }, [arrivalBanner.visible]);

  const [wards, setWards] = useState<Ward[]>(() => StorageService.getWards());
  const selectedWard = wards.find(w => w.id === wardId) || wards[0] || SEED_WARDS[0];

  useEffect(() => {
    const handleWardsUpdate = () => setWards(StorageService.getWards());
    window.addEventListener('safai_sathi_wards_updated', handleWardsUpdate);
    return () => window.removeEventListener('safai_sathi_wards_updated', handleWardsUpdate);
  }, []);

  // Theme Management
  useEffect(() => {
    const root = document.documentElement;
    const applyThemePreference = (selectedTheme: AppTheme) => {
      let isDark = false;
      if (selectedTheme === 'dark') isDark = true;
      else if (selectedTheme === 'light') isDark = false;
      else isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;

      if (isDark) root.classList.add('dark');
      else root.classList.remove('dark');
    };

    applyThemePreference(theme);

    if (theme === 'system' && window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const handleChange = () => applyThemePreference('system');
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
  }, [theme]);

  useEffect(() => {
    StorageService.retryPendingSync();
  }, []);

  // Exact hardware browser geolocation on boot (with Mehsana fallback if denied/unavailable)
  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          setUserLocation({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          });
        },
        _err => {
          setUserLocation(selectedWard.center);
        },
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 }
      );
    } else {
      setUserLocation(selectedWard.center);
    }
  }, []);

  // Live Van GPS Simulation Engine & Post-Pickup Trigger
  useEffect(() => {
    VanSimulationEngine.startSimulation(3500);

    const unsubVans = VanSimulationEngine.onVansUpdate(updatedVans => {
      setVans(updatedVans);
    });

    const unsubArrival = VanSimulationEngine.onArrivalAlert((alertWardId, van) => {
      if (alertWardId === wardId) {
        setArrivalBanner({
          visible: true,
          message:
            lang === 'gu'
              ? `🚨 સફાઈ વાન (${van.plateNo}) તમારા વિસ્તારમાં પહોંચી ગઈ છે!`
              : `🚨 Sanitation Van (${van.plateNo}) has entered your area!`,
        });
      }
    });

    const unsubPassed = VanSimulationEngine.onVanPassedUser((passedWardId, van) => {
      if (passedWardId === wardId && !StorageService.hasAnsweredFeedbackToday(wardId)) {
        setShowPostPickupPrompt(true);
        setArrivalBanner({
          visible: true,
          message:
            lang === 'gu'
              ? `🚛 વાન (${van.plateNo}) તમારા વિસ્તારમાંથી પસાર થઈ છે — નીચે કચરા કલેક્શનની પુષ્ટિ કરો.`
              : `🚛 Van (${van.plateNo}) passed your zone — confirm household waste pickup below.`,
        });
      }
    });

    const unsubDuty = VanSimulationEngine.onDutyCompleted((completedWardId, van) => {
      if (completedWardId === wardId) {
        setArrivalBanner({
          visible: true,
          message:
            lang === 'gu'
              ? `🏁 સફાઈ વાન (${van.plateNo}) ની આજની કલેક્શન સેવા સંપન્ન થઈ છે.`
              : `🏁 Sanitation Van (${van.plateNo}) has completed today's collection duty in your area.`,
        });
        if (!StorageService.hasAnsweredFeedbackToday(wardId)) {
          setShowPostPickupPrompt(true);
        }
      }
    });

    return () => {
      unsubVans();
      unsubArrival();
      unsubPassed();
      unsubDuty();
    };
  }, [wardId, lang]);

  useEffect(() => {
    return () => {
      VanSimulationEngine.stopSimulation();
    };
  }, []);

  const handleToggleLang = () => {
    const nextLang = lang === 'gu' ? 'en' : 'gu';
    setLang(nextLang);
    StorageService.setLanguage(nextLang);
  };

  const handleThemeChange = (newTheme: AppTheme) => {
    setTheme(newTheme);
    StorageService.setTheme(newTheme);
  };

  const handleWardChange = (newWardId: string) => {
    setWardId(newWardId);
    StorageService.setSelectedWardId(newWardId);
    setHasReportedMissed(StorageService.hasReportedMissedToday(newWardId));
  };

  const handleComplaintCreated = (newComplaint: Complaint) => {
    setComplaints(prev => [newComplaint, ...prev]);
  };

  const handleComplaintResolved = (complaintId: string, resolvedPhotoUrl: string, note?: string) => {
    StorageService.markComplaintResolved(complaintId, resolvedPhotoUrl, note);
    setComplaints(prev =>
      prev.map(c =>
        c.id === complaintId
          ? {
              ...c,
              status: 'resolved',
              resolvedPhotoUrl,
              resolvedAt: new Date().toISOString(),
              resolvedNote: note,
            }
          : c
      )
    );
  };

  const handleConfirmPickupYes = () => {
    const activeVan = vans.find(v => v.routeId === selectedWard.routeId) || vans[0];
    const record: CitizenCollectionFeedback = {
      id: 'fb_' + Date.now().toString(36),
      wardId: selectedWard.id,
      vanId: activeVan?.id || 'VAN-01',
      driverId: activeVan?.driverId || 'DRV-MHS-01',
      date: StorageService.getTodayKey(),
      deviceId: StorageService.getDeviceId(),
      hadGarbage: true,
      collectionStatus: 'collected',
      timestamp: new Date().toISOString(),
    };
    StorageService.saveFeedback(record);
    setShowPostPickupPrompt(false);
    confetti({ particleCount: 45, spread: 50, origin: { y: 0.7 } });
  };

  const handleReportMissedVan = () => {
    if (hasReportedMissed) return;

    const missedComplaint: Complaint = {
      id: 'cmp_missed_' + Date.now().toString(36),
      ticketId: `MHS-${new Date().getFullYear()}${(new Date().getMonth() + 1).toString().padStart(2, '0')}${new Date().getDate().toString().padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`,
      deviceId: StorageService.getDeviceId(),
      category: 'missed_collection',
      address: StorageService.getCitizenAddress(),
      photoUrl: '',
      location: userLocation || selectedWard.center,
      wardId: selectedWard.id,
      createdAt: new Date().toISOString(),
      status: 'received',
      assignedTo: selectedWard.inspectorId,
      assignedName: selectedWard.inspectorName,
      assignedPhone: selectedWard.inspectorPhone,
      escalationLevel: 0,
      note: 'Doorstep collection missed for today.',
      slaDeadline: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
    };

    StorageService.saveComplaint(missedComplaint);
    StorageService.markReportedMissedToday(wardId);
    setHasReportedMissed(true);
    setComplaints(prev => [missedComplaint, ...prev]);
  };

  return (
    <div className="relative w-full h-[100dvh] bg-[#F3F6F2] dark:bg-[#0E1612] text-[#14201A] dark:text-[#EAF2E6] flex flex-col overflow-hidden select-none font-sans transition-colors duration-200">
      {/* Top Arrival / Post-Pickup Toast Banner */}
      {arrivalBanner.visible && (
        <div className="absolute top-16 left-4 right-4 z-50 max-w-md mx-auto bg-[#111A14]/95 dark:bg-[#16221B]/95 backdrop-blur-md text-white px-4 py-3 rounded-2xl shadow-2xl border border-[#1B7A3F]/50 flex items-center justify-between transition-all duration-300">
          <div className="flex items-center gap-2.5 min-w-0 pr-2">
            <div className="w-7 h-7 rounded-full bg-[#1B7A3F]/30 flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4 text-[#2ECC71] shrink-0" />
            </div>
            <p className="text-xs font-semibold leading-tight truncate">{arrivalBanner.message}</p>
          </div>
          <button
            onClick={() => setArrivalBanner({ visible: false, message: '' })}
            className="w-6 h-6 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center shrink-0 text-xs transition-colors"
            title="Dismiss"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Content Area based on Tab */}
      <main ref={mainRef} className="flex-1 w-full h-full relative overflow-y-auto">
        {currentTab === 'map' && (
          <MapShell
            ward={selectedWard}
            vans={vans}
            userLocation={userLocation}
            lang={lang}
            onReportMissedVan={handleReportMissedVan}
            hasReportedMissed={hasReportedMissed}
            onOpenPostCollection={() => setIsPostCollectionOpen(true)}
            showPostPickupPrompt={showPostPickupPrompt}
            onConfirmPickupYes={handleConfirmPickupYes}
            onDismissPostPickupPrompt={() => setShowPostPickupPrompt(false)}
            onOpenServices={section => {
              setServicesSection(section);
              setCurrentTab('services');
            }}
            onSelectWard={w => setWardId(w.id)}
            onToggleLang={handleToggleLang}
            onOpenSettings={() => setCurrentTab('settings')}
            onFullscreenToggle={setIsMapFullscreen}
          />
        )}

        {currentTab === 'complaints' && (
          <MyComplaintsView
            complaints={complaints}
            lang={lang}
            onOpenReport={() => setIsReportOpen(true)}
            onComplaintResolved={handleComplaintResolved}
            onComplaintUpdated={updated => {
              StorageService.saveComplaintLocally(updated);
              setComplaints(StorageService.getComplaints());
            }}
          />
        )}

        {currentTab === 'services' && (
          <ServicesHubView
            ward={selectedWard}
            allWards={wards}
            userLocation={userLocation}
            lang={lang}
            initialSection={servicesSection}
          />
        )}

        {currentTab === 'settings' && (
          <SettingsView
            currentWardId={wardId}
            onWardChange={handleWardChange}
            lang={lang}
            onLanguageChange={newLang => {
              setLang(newLang);
              StorageService.setLanguage(newLang);
            }}
            theme={theme}
            onThemeChange={handleThemeChange}
            onOpenIntro={() => setIsIntroOpen(true)}
          />
        )}
      </main>

      {/* Floating Pill Bottom Navigation */}
      <PillNav
        currentTab={currentTab}
        onSelectTab={tab => {
          setCurrentTab(tab);
          if (tab !== 'map') {
            setIsMapFullscreen(false);
          }
        }}
        complaintsCount={complaints.filter(c => c.status !== 'resolved').length}
        lang={lang}
        hidden={false}
      />

      {/* Screen U2: Report Problem Modal */}
      <ReportProblemSheet
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        wardId={wardId}
        lang={lang}
        userLocation={userLocation}
        onComplaintCreated={handleComplaintCreated}
        onViewComplaints={() => {
          setIsReportOpen(false);
          setCurrentTab('complaints');
        }}
      />

      {/* Post-Collection Verification Modal */}
      <PostCollectionModal
        isOpen={isPostCollectionOpen}
        wardId={wardId}
        onClose={() => setIsPostCollectionOpen(false)}
        onSubmitSuccess={() => setShowPostPickupPrompt(false)}
        lang={lang}
      />

      {/* Onboarding Walkthrough */}
      <OnboardingModal
        isOpen={isIntroOpen}
        onClose={() => {
          StorageService.setHasSeenIntro(true);
          setIsIntroOpen(false);
        }}
        lang={lang}
        onToggleLang={handleToggleLang}
      />
    </div>
  );
};

export default App;
