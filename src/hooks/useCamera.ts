import { useCallback, useEffect, useRef, useState } from 'react';
import {
  applySettings,
  capabilitiesOf,
  focusOn,
  hasFixedFocus,
  prepareTrack,
  problemOf,
  sortRearCameras,
  startsUltraWide,
  type CameraProblem,
} from '../services/camera';

export type CameraState = 'starting' | 'ready' | CameraProblem;

/** Die gewählte Kamera gilt auch beim nächsten Mal. */
const CAMERA_KEY = 'kamera';
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1440 } };

const readChoice = () => {
  try {
    return localStorage.getItem(CAMERA_KEY);
  } catch {
    return null;
  }
};
const saveChoice = (id: string) => {
  try {
    localStorage.setItem(CAMERA_KEY, id);
  } catch {
    // Ohne Speicher wählt die App jedes Mal neu.
  }
};

const openCamera = (video: MediaTrackConstraints) =>
  navigator.mediaDevices.getUserMedia({ video: { ...video, ...SIZE }, audio: false });
const stopStream = (stream: MediaStream | undefined) =>
  stream?.getTracks().forEach((track) => track.stop());

async function openRearCamera(): Promise<{ stream: MediaStream; cameras: string[] }> {
  const choice = readChoice();
  let stream = choice
    ? await openCamera({ deviceId: { exact: choice } }).catch(() => undefined)
    : undefined;
  stream ??= await openCamera({ facingMode: 'environment' });
  const devices = await navigator.mediaDevices.enumerateDevices().catch(() => []);
  const inputs = devices.filter(({ kind }) => kind === 'videoinput');
  const rear = sortRearCameras(inputs);
  // Am Computer gibt es keine Rückkamera, dort stehen alle zur Wahl.
  const cameras = (rear.length > 0 ? rear : inputs).map(({ deviceId }) => deviceId);
  const best = rear.at(0)?.deviceId;
  if (!choice && best && best !== stream.getVideoTracks()[0].getSettings().deviceId) {
    // Zwei Kameras gleichzeitig erlaubt kein Handy, darum erst freigeben.
    stopStream(stream);
    stream = await openCamera({ deviceId: { exact: best } }).catch(() => undefined);
    const track = stream?.getVideoTracks()[0];
    if (track && startsUltraWide(track.label) && !capabilitiesOf(track).zoom) {
      stopStream(stream);
      stream = undefined;
    }
    stream ??= await openCamera({ facingMode: 'environment' });
  }
  return { stream, cameras };
}

/** Rückkamera als Livebild. Gibt sie beim Verlassen und im Hintergrund wieder frei. */
export function useCamera(forCode: boolean) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<MediaStreamTrack | null>(null);
  const forCodeRef = useRef(forCode);
  const [state, setState] = useState<CameraState>('starting');
  const [cameras, setCameras] = useState<string[]>([]);
  const [isFixedFocus, setIsFixedFocus] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [torch, setTorch] = useState(false);
  /** Erhöhen startet die Kamera neu. */
  const [session, setSession] = useState(0);

  useEffect(() => {
    let stream: MediaStream | undefined;
    /** Nur der letzte Start zählt. Was ein überholter Start noch öffnet, geht gleich wieder zu. */
    let run = 0;

    const stop = () => {
      run += 1;
      stopStream(stream);
      stream = undefined;
      trackRef.current = null;
      setTorch(false);
    };
    const start = async () => {
      run += 1;
      const own = run;
      const isCurrent = () => own === run;
      try {
        const opened = await openRearCamera();
        const video = videoRef.current;
        if (!isCurrent() || !video) {
          stopStream(opened.stream);
          return;
        }
        stream = opened.stream;
        const [track] = stream.getVideoTracks();
        trackRef.current = track;
        video.srcObject = stream;
        await video.play();
        if (!isCurrent()) return;
        void prepareTrack(track, forCodeRef.current);
        setIsFixedFocus(hasFixedFocus(track));
        setCameras(opened.cameras);
        setHasTorch(Boolean(capabilitiesOf(track).torch));
        setState('ready');
      } catch (error) {
        if (!isCurrent()) return;
        stop();
        setState(problemOf(error));
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        stop();
        // Bis das Bild wieder läuft, gibt es nichts zu fotografieren.
        setState((current) => (current === 'ready' ? 'starting' : current));
      } else if (!stream) void start();
    };

    void start();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [session]);

  useEffect(() => {
    forCodeRef.current = forCode;
    if (trackRef.current) void prepareTrack(trackRef.current, forCode);
  }, [forCode]);

  const focus = useCallback(async (point: { x: number; y: number }) => {
    if (trackRef.current) await focusOn(trackRef.current, point);
  }, []);

  const toggleTorch = async () => {
    if (trackRef.current && (await applySettings(trackRef.current, { torch: !torch }))) {
      setTorch(!torch);
    }
  };

  const restart = () => {
    setState('starting');
    setSession((count) => count + 1);
  };

  const switchCamera = () => {
    const current = trackRef.current?.getSettings().deviceId ?? '';
    const next = cameras[(cameras.indexOf(current) + 1) % cameras.length];
    saveChoice(next);
    restart();
  };

  return {
    videoRef,
    state,
    isFixedFocus,
    restart,
    focus,
    torch,
    toggleTorch: hasTorch ? toggleTorch : null,
    switchCamera: cameras.length > 1 ? switchCamera : null,
  };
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
