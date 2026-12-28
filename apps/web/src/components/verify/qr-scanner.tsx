'use client';
import { certificateNumberFromScan } from '@up-skills-hub/shared';
import { Camera } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

type Status = 'starting' | 'active' | 'found' | 'denied' | 'unavailable';

/** Reads QR codes from a video frame: the browser's detector, or jsQR where there is none (Safari). */
type Reader = (video: HTMLVideoElement) => Promise<string | null>;

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
declare global {
  interface Window {
    BarcodeDetector?: {
      new (options: { formats: string[] }): BarcodeDetectorLike;
      getSupportedFormats?: () => Promise<string[]>;
    };
  }
}

async function createReader(): Promise<Reader> {
  const Detector = window.BarcodeDetector;
  if (Detector && (await Detector.getSupportedFormats?.())?.includes('qr_code')) {
    const detector = new Detector({ formats: ['qr_code'] });
    return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
  }
  const jsQR = (await import('jsqr')).default;
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    if (!context || !video.videoWidth) return null;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0);
    const frame = context.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(frame.data, frame.width, frame.height)?.data ?? null;
  };
}

/**
 * S7 scanning state (FR-CRT-38, NFR-CRT-05): the camera in the page, about
 * five reads a second, until a certificate QR code is found. Codes that are
 * not ours say so and scanning carries on. A refused or missing camera
 * explains how to type the number instead. The camera stops on unmount.
 */
export function QrScanner({
  onFound,
  onCancel,
}: {
  onFound: (number: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations('Verify.scanner');
  const video = useRef<HTMLVideoElement>(null);
  const [status, setStatus] = useState<Status>('starting');
  const [notOurs, setNotOurs] = useState(false);
  const found = useRef(onFound);
  useEffect(() => {
    found.current = onFound;
  }, [onFound]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setStatus('unavailable');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
      } catch (error) {
        const name = (error as { name?: string }).name;
        return setStatus(
          name === 'NotAllowedError' || name === 'SecurityError' ? 'denied' : 'unavailable',
        );
      }
      if (stopped || !video.current) return;
      video.current.srcObject = stream;
      await video.current.play().catch(() => undefined);
      setStatus('active');
      const read = await createReader();
      const tick = async () => {
        if (stopped || !video.current) return;
        const text = await read(video.current).catch(() => null);
        if (text) {
          const number = certificateNumberFromScan(text);
          if (number) {
            setStatus('found');
            found.current(number);
            return;
          }
          setNotOurs(true);
        }
        timer = setTimeout(tick, 200);
      };
      void tick();
    };
    void start();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const failed = status === 'denied' || status === 'unavailable';
  return (
    <section aria-labelledby="scanner-title" className="flex w-full flex-col items-center gap-lg">
      <div className="flex flex-col gap-xs">
        <h2 id="scanner-title" className="text-h3 text-on-surface">
          {t('title')}
        </h2>
        <p className="text-body-md text-on-surface-variant">{t('intro')}</p>
      </div>
      {failed ? (
        <Alert tone="error" className="text-left">
          {t(status)}
        </Alert>
      ) : (
        <div className="relative aspect-square w-full max-w-80 overflow-hidden rounded-lg bg-surface-inverse">
          <video
            ref={video}
            muted
            playsInline
            aria-label={t('video')}
            className="size-full object-cover"
          />
          <span className="absolute top-md left-md inline-flex items-center gap-xs rounded-full bg-surface-inverse/80 px-sm py-xs text-caption text-on-surface-inverse">
            <Camera className="size-4" strokeWidth={1.75} aria-hidden />
            {status === 'starting' ? t('starting') : status === 'found' ? t('found') : t('active')}
          </span>
          {/* The frame to aim at. */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-1/5 rounded-md border-2 border-secondary-container"
          />
        </div>
      )}
      <p aria-live="polite" className="min-h-5 text-body-sm text-on-surface-variant">
        {notOurs && status === 'active' ? t('notOurs') : null}
      </p>
      <Button type="button" variant="secondary" onClick={onCancel}>
        {t('cancel')}
      </Button>
    </section>
  );
}
