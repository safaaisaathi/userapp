import React, { useRef, useState, useEffect } from 'react';
import { Camera, X, RefreshCw, Check, Sparkles, Smartphone } from 'lucide-react';
import { translations, Language } from '../core/localization';
import { LocationCoords } from '../services/simulationService';

interface CameraModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCapture: (dataUrl: string, location: LocationCoords, timestamp: string) => void;
  lang: Language;
  initialCoords?: LocationCoords | null;
}

export const CameraModal: React.FC<CameraModalProps> = ({
  isOpen,
  onClose,
  onCapture,
  lang,
  initialCoords,
}) => {
  const t = translations[lang];
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [hasPermission, setHasPermission] = useState<boolean | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedCoords, setCapturedCoords] = useState<LocationCoords | null>(null);
  const [capturedTimestamp, setCapturedTimestamp] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCapturedImage(null);
      setHasPermission(null);
      setErrorMsg(null);
      return;
    }

    startCamera();

    return () => {
      stopCamera();
    };
  }, [isOpen, facingMode]);

  const getMediaStream = async (): Promise<MediaStream> => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('navigator.mediaDevices.getUserMedia not supported');
    }

    try {
      return await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facingMode } },
        audio: false,
      });
    } catch {
      try {
        return await navigator.mediaDevices.getUserMedia({
          video: { facingMode },
          audio: false,
        });
      } catch {
        return await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
      }
    }
  };

  const startCamera = async () => {
    setCameraLoading(true);
    setErrorMsg(null);
    stopCamera();

    try {
      const stream = await getMediaStream();
      streamRef.current = stream;
      setHasPermission(true);

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute('playsinline', 'true');
        videoRef.current.muted = true;
        try {
          await videoRef.current.play();
        } catch {}
      }
      setCameraLoading(false);
    } catch (err: any) {
      console.warn('In-app live camera stream failed; enabling native camera fallback:', err);
      setCameraLoading(false);
      setHasPermission(false);
      setErrorMsg(
        lang === 'gu'
          ? 'લાઇવ કેમેરા પ્રવાહ શરૂ થયો નથી. આપના ફોનનો કેમેરો સીધો ખોલવા માટે નીચેનું બટન દબાવો.'
          : 'Live camera stream not supported directly in WebView. Tap below to snap directly using your phone camera.'
      );
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  };

  const openNativeCamera = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleNativeFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        const img = new Image();
        img.onload = () => {
          stampAndSave(img);
        };
        img.src = result;
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const stampAndSave = (source: HTMLVideoElement | HTMLImageElement) => {
    const now = new Date();
    const timeStr = now.toLocaleDateString() + ' ' + now.toLocaleTimeString();

    const applyWatermark = (coords: LocationCoords) => {
      const canvas = document.createElement('canvas');
      const width = 'videoWidth' in source ? source.videoWidth : source.naturalWidth;
      const height = 'videoHeight' in source ? source.videoHeight : source.naturalHeight;
      canvas.width = width > 0 ? width : 1280;
      canvas.height = height > 0 ? height : 720;
      const ctx = canvas.getContext('2d');

      if (ctx) {
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

        const barHeight = Math.max(70, Math.floor(canvas.height * 0.11));
        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.fillRect(0, canvas.height - barHeight, canvas.width, barHeight);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = `bold ${Math.max(16, Math.floor(barHeight * 0.32))}px sans-serif`;
        ctx.fillText(
          `📍 GPS: ${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}  |  🕒 ${timeStr}`,
          24,
          canvas.height - barHeight * 0.52
        );

        ctx.fillStyle = '#6DB36F';
        ctx.font = `${Math.max(13, Math.floor(barHeight * 0.24))}px sans-serif`;
        ctx.fillText(
          '✓ Direct Camera Snapshot - Safaai Saathi Mehsana',
          24,
          canvas.height - barHeight * 0.18
        );

        const photoDataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedImage(photoDataUrl);
        setCapturedCoords(coords);
        setCapturedTimestamp(now.toISOString());
      }
    };

    if (typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => {
          applyWatermark({
            lat: Number(pos.coords.latitude.toFixed(6)),
            lng: Number(pos.coords.longitude.toFixed(6)),
          });
        },
        _err => {
          applyWatermark(initialCoords || { lat: 23.6000, lng: 72.4000 });
        },
        { enableHighAccuracy: true, timeout: 5000, maximumAge: 0 }
      );
    } else {
      applyWatermark(initialCoords || { lat: 23.6000, lng: 72.4000 });
    }
  };

  const takeLiveSnapshot = () => {
    if (videoRef.current && videoRef.current.videoWidth > 0) {
      stampAndSave(videoRef.current);
    } else {
      openNativeCamera();
    }
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setCapturedCoords(null);
    setCapturedTimestamp(null);
    startCamera();
  };

  const handleConfirm = () => {
    if (capturedImage && capturedCoords && capturedTimestamp) {
      onCapture(capturedImage, capturedCoords, capturedTimestamp);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col items-center justify-between overflow-hidden">
      <input
        type="file"
        accept="image/*"
        capture="environment"
        ref={fileInputRef}
        className="hidden"
        onChange={handleNativeFileChange}
      />

      <div className="w-full max-w-md px-5 pt-8 pb-3 flex items-center justify-between text-white z-20">
        <button
          onClick={onClose}
          className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center hover:bg-black/60 active:scale-95 transition"
          aria-label="Close camera"
        >
          <X className="w-6 h-6" />
        </button>

        <span className="text-xs font-semibold uppercase tracking-wider bg-black/60 px-3 py-1 rounded-full text-[#6DB36F] border border-[#6DB36F]/40 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          <span>{t.cameraOnlyTitle}</span>
        </span>

        <button
          onClick={() => setFacingMode(prev => (prev === 'environment' ? 'user' : 'environment'))}
          className="w-11 h-11 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center hover:bg-black/60 active:scale-95 transition"
          aria-label="Flip camera"
        >
          <RefreshCw className="w-5 h-5" />
        </button>
      </div>

      <div className="relative w-full max-w-md flex-1 flex items-center justify-center px-6">
        {hasPermission === false && !capturedImage ? (
          <div className="w-full bg-[#16221B] rounded-[28px] p-6 text-center border border-[#6DB36F]/40 shadow-2xl flex flex-col items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-[#1B7A3F]/30 text-[#6DB36F] flex items-center justify-center animate-pulse">
              <Camera className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">
                {t.cameraPermissionTitle}
              </h3>
              <p className="text-xs text-[#A0B8A6] mt-2 leading-relaxed">
                {t.cameraPermissionDesc}
              </p>
            </div>

            {errorMsg && (
              <p className="text-xs text-[#E4F1DF] bg-[#1F3A2A] p-2.5 rounded-xl border border-[#6DB36F]/30">
                {errorMsg}
              </p>
            )}

            <div className="w-full flex flex-col gap-2 mt-2">
              <button
                onClick={openNativeCamera}
                className="w-full h-14 rounded-full bg-[#6DB36F] hover:bg-[#5FA361] text-[#111A14] font-bold text-sm flex items-center justify-center gap-2 active:scale-95 transition shadow-lg"
              >
                <Smartphone className="w-5 h-5" />
                <span>{lang === 'gu' ? 'ફોનનો કેમેરો ખોલો' : '📸 Open Phone Camera'}</span>
              </button>

              <button
                onClick={startCamera}
                disabled={cameraLoading}
                className="w-full h-11 rounded-full bg-white/10 hover:bg-white/15 text-white font-medium text-xs flex items-center justify-center gap-2 active:scale-95 transition"
              >
                {cameraLoading ? (
                  <RefreshCw className="w-4 h-4 animate-spin text-[#6DB36F]" />
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>{lang === 'gu' ? 'ફરી પ્રયાસ કરો' : 'Retry Live Viewfinder'}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : capturedImage ? (
          <div className="w-full aspect-[3/4] max-h-[65vh] rounded-[28px] overflow-hidden border-2 border-[#6DB36F] shadow-2xl bg-neutral-900 flex items-center justify-center">
            <img src={capturedImage} alt="Captured" className="w-full h-full object-cover" />
          </div>
        ) : (
          <div className="relative w-full aspect-[3/4] max-h-[65vh] rounded-[28px] overflow-hidden border-2 border-white/20 shadow-2xl bg-neutral-900">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover"
            />
            {cameraLoading && (
              <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center text-white text-xs gap-2">
                <RefreshCw className="w-6 h-6 animate-spin text-[#6DB36F]" />
                <span>{lang === 'gu' ? 'કેમેરો ચાલુ થઈ રહ્યો છે...' : 'Initializing Live Camera...'}</span>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="w-full max-w-md px-6 pt-3 pb-10 flex flex-col items-center gap-4 text-white z-20">
        <p className="text-[11px] text-[#DCE5D9] text-center max-w-xs leading-snug">
          {t.cameraOnlyNotice}
        </p>

        {capturedImage ? (
          <div className="w-full flex items-center gap-3">
            <button
              onClick={handleRetake}
              className="flex-1 h-14 rounded-full bg-white/15 backdrop-blur-md text-white font-semibold text-sm flex items-center justify-center gap-2 border border-white/20 active:scale-95 transition"
            >
              <RefreshCw className="w-4 h-4" />
              <span>{t.retake}</span>
            </button>
            <button
              onClick={handleConfirm}
              className="flex-1 h-14 rounded-full bg-[#6DB36F] text-[#111A14] font-bold text-sm flex items-center justify-center gap-2 shadow-lg active:scale-95 transition"
            >
              <Check className="w-5 h-5" />
              <span>{t.usePhoto}</span>
            </button>
          </div>
        ) : (
          hasPermission === true && (
            <div className="flex items-center gap-4">
              <button
                onClick={takeLiveSnapshot}
                className="w-20 h-20 rounded-full border-4 border-white p-1.5 flex items-center justify-center active:scale-90 transition shadow-2xl"
                aria-label="Capture photo"
              >
                <div className="w-full h-full rounded-full bg-white flex items-center justify-center text-[#111A14]">
                  <Camera className="w-8 h-8" />
                </div>
              </button>
              <button
                onClick={openNativeCamera}
                className="px-3.5 py-2 rounded-full bg-white/15 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 border border-white/20 active:scale-95 transition"
                title="Use Native Camera App"
              >
                <Smartphone className="w-4 h-4" />
                <span>{lang === 'gu' ? 'ફોન કેમેરો' : 'Native Cam'}</span>
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
};
