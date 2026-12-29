"use client";

import { Camera, CameraOff, QrCode } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface BarcodeDetectorLike {
  detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
}

interface QrCameraViewportProps {
  onDetectToken: (qrToken: string) => void;
  flashState: "idle" | "ok" | "warn";
}

export const QrCameraViewport = ({
  onDetectToken,
  flashState,
}: QrCameraViewportProps) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const lastTokenRef = useRef<{ token: string; at: number }>({ token: "", at: 0 });

  useEffect(() => {
    if (!cameraActive) return;

    let stopped = false;
    let stream: MediaStream | null = null;
    let timerId: number | null = null;

    const startCamera = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });
        if (stopped || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const DetectorCtor = (
          window as unknown as {
            BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
          }
        ).BarcodeDetector;

        if (!DetectorCtor) {
          setCameraError(
            "Browser ini tidak mendukung BarcodeDetector native. Gunakan Chrome Android atau input Manual / Simulasi.",
          );
          return;
        }

        const detector = new DetectorCtor({ formats: ["qr_code"] });
        const pollFrame = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            const raw = codes[0]?.rawValue?.trim();
            const now = Date.now();
            if (
              raw &&
              (raw !== lastTokenRef.current.token || now - lastTokenRef.current.at > 2500)
            ) {
              lastTokenRef.current = { token: raw, at: now };
              onDetectToken(raw);
            }
          } catch {
            // Frame not ready yet
          }
          timerId = window.setTimeout(pollFrame, 180);
        };
        pollFrame();
      } catch {
        setCameraError("Izin kamera ditolak atau perangkat tidak memiliki kamera.");
        setCameraActive(false);
      }
    };

    startCamera();

    return () => {
      stopped = true;
      if (timerId) window.clearTimeout(timerId);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [cameraActive, onDetectToken]);

  const borderClass =
    flashState === "ok"
      ? "border-[#22C55E] shadow-[inset_0_0_40px_rgba(34,197,94,0.28)]"
      : flashState === "warn"
        ? "border-[#F59E0B] shadow-[inset_0_0_40px_rgba(245,158,11,0.28)]"
        : "border-[#27272A]";

  return (
    <div
      className={`relative rounded-2xl bg-[#090B0E] text-white border-2 overflow-hidden min-h-[250px] flex flex-col justify-between p-4 transition-all duration-200 ${borderClass}`}
    >
      {cameraActive ? (
        <video
          ref={videoRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover opacity-80"
        />
      ) : null}

      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/60 text-xs font-semibold">
          <QrCode className="w-3.5 h-3.5 text-[#38BDF8]" />
          0 API Hit • IndexedDB Lokal
        </span>
        <button
          type="button"
          onClick={() => {
            setCameraError(null);
            setCameraActive((prev) => !prev);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer active:scale-95 transition-transform"
        >
          {cameraActive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
          <span>{cameraActive ? "Matikan Kamera" : "Aktifkan Kamera"}</span>
        </button>
      </div>

      <div className="relative z-10 my-5 mx-auto w-36 h-36 rounded-2xl border-2 border-dashed border-white/45 flex flex-col items-center justify-center text-center px-2">
        <QrCode className="w-7 h-7 opacity-75 mb-1.5" />
        <span className="text-[11px] text-slate-300 leading-snug">
          {cameraActive ? "Arahkan ke kartu QR siswa" : "Aktifkan kamera atau pakai Simulasi Scan"}
        </span>
      </div>

      {cameraError ? (
        <p className="relative z-10 text-[11px] text-[#FBBF24] text-center bg-black/70 rounded-lg px-2.5 py-1.5">
          {cameraError}
        </p>
      ) : null}
    </div>
  );
};
