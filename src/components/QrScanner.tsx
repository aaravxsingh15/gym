import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';

type Detector = { detect: (src: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Camera QR scanner: native BarcodeDetector where available (Android Chrome), jsQR elsewhere (iOS Safari). */
export function QrScanner({ onCode, paused }: { onCode: (text: string) => void; paused?: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState('');
  const cb = useRef(onCode); cb.current = onCode;
  const pausedRef = useRef(paused); pausedRef.current = paused;

  useEffect(() => {
    let stream: MediaStream | undefined; let raf = 0; let stopped = false; let last = 0;
    const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const BD = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
    const detector = BD ? new BD({ formats: ['qr_code'] }) : null;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setErr('This browser cannot use the camera. Search by name or code instead.'); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
      catch { setErr('Camera permission was denied. Allow camera access in your browser settings, or search by name below.'); return; }
      if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
      const v = video.current!; v.srcObject = stream; await v.play().catch(() => undefined);
      const tick = async (t: number) => {
        if (stopped) return;
        if (!pausedRef.current && t - last > 180 && v.readyState >= 2) {
          last = t;
          try {
            let text: string | undefined;
            if (detector) text = (await detector.detect(v))[0]?.rawValue;
            else if (ctx) {
              const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * w) || 360;
              canvas.width = w; canvas.height = h; ctx.drawImage(v, 0, 0, w, h);
              text = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data;
            }
            if (text) cb.current(text);
          } catch { /* a dropped frame is fine */ }
        }
        raf = requestAnimationFrame((x) => void tick(x));
      };
      raf = requestAnimationFrame((x) => void tick(x));
    })();
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);

  if (err) return <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">{err}</div>;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-black">
      <video ref={video} playsInline muted className="aspect-[4/3] w-full object-cover" />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center"><div className="h-1/2 aspect-square rounded-3xl border-4 border-white/70" /></div>
    </div>
  );
}
