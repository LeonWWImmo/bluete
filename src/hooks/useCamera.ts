import { useEffect, useRef, useState } from 'react';

export type CameraState = 'starting' | 'ready' | 'unavailable';

/** Rückkamera als Livebild. Gibt sie beim Verlassen und im Hintergrund wieder frei. */
export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<CameraState>('starting');

  useEffect(() => {
    let stream: MediaStream | undefined;
    let active = true;

    const stop = () => {
      stream?.getTracks().forEach((track) => track.stop());
      stream = undefined;
    };
    const start = async () => {
      try {
        const next = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        stream = next;
        const video = videoRef.current;
        if (!active || !video) {
          stop();
          return;
        }
        video.srcObject = next;
        await video.play();
        if (active) setState('ready');
      } catch {
        if (active) setState('unavailable');
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') stop();
      else if (!stream) void start();
    };

    void start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      active = false;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return { videoRef, state };
}

export function grabFrame(video: HTMLVideoElement): Promise<Blob> {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d')?.drawImage(video, 0, 0);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Kein Bild von der Kamera'))),
      'image/jpeg',
      0.92,
    );
  });
}
