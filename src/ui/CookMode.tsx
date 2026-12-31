import { useEffect, useRef, useState } from 'react';
import { formatCountdown, minutesIn } from '../domain/cooking';
import { useWakeLock } from '../hooks/useWakeLock';
import { Icon } from './Icon';
import { ProgressBloom } from './ProgressBloom';

const MINUTE = 60_000;
const BEEPS = 3;

/** Ohne Ton läuft der Wecker trotzdem, dann nur sichtbar und mit Vibration. */
function prepareSound(): AudioContext | null {
  try {
    const audio = new AudioContext();
    void audio.resume();
    return audio;
  } catch {
    return null;
  }
}

/** Der Ton entsteht im Gerät. Safari erlaubt ihn nur, wenn er bei einem Tippen vorbereitet wurde. */
function ring(audio: AudioContext | null) {
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  if (!audio) return;
  for (let index = 0; index < BEEPS; index += 1) {
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    const start = audio.currentTime + index * 0.5;
    tone.frequency.value = 660;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.3, start + 0.04);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.4);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.45);
  }
}

interface Timer {
  step: number;
  endsAt: number;
}

interface CookModeProps {
  title: string;
  steps: readonly string[];
  onEat: () => void;
  onClose: () => void;
}

/** Ein Schritt nach dem anderen, gross genug zum Lesen neben dem Herd. */
export function CookMode({ title, steps, onEat, onClose }: CookModeProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const [step, setStep] = useState(0);
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(0);
  useWakeLock();

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => {
      element?.close();
      void audio.current?.close();
    };
  }, []);

  useEffect(() => {
    if (!timer) return;
    const tick = () => {
      setNow(Date.now());
      if (Date.now() < timer.endsAt) return;
      window.clearInterval(interval);
      ring(audio.current);
    };
    const interval = window.setInterval(tick, 250);
    return () => window.clearInterval(interval);
  }, [timer]);

  const isDone = step >= steps.length;
  const minutes = isDone ? null : minutesIn(steps[step]);
  const left = timer ? timer.endsAt - now : 0;

  const startTimer = (length: number) => {
    audio.current ??= prepareSound();
    setNow(Date.now());
    setTimer({ step, endsAt: Date.now() + length * MINUTE });
  };

  return (
    <dialog ref={dialog} className="cook" aria-label={`${title} zubereiten`} onCancel={onClose}>
      <header className="toolbar">
        <button type="button" className="round-button" aria-label="Schliessen" onClick={onClose}>
          <Icon name="close" />
        </button>
        {timer && (
          <button
            type="button"
            className="cook-timer"
            data-over={left <= 0 || undefined}
            aria-label={left <= 0 ? 'Zeit ist um, ausschalten' : 'Wecker ausschalten'}
            onClick={() => setTimer(null)}
          >
            <Icon name="timer" size={20} />
            {left <= 0 ? 'Zeit ist um' : formatCountdown(left)}
          </button>
        )}
      </header>
      <ProgressBloom done={Math.min(step, steps.length)} total={steps.length} size={132} />
      <div className="cook-step" key={step} aria-live="polite">
        {isDone ? (
          <>
            <p className="cook-count">Geschafft</p>
            <h2>E Guete!</h2>
          </>
        ) : (
          <>
            <p className="cook-count">
              Schritt {step + 1} von {steps.length}
            </p>
            <p className="cook-text">{steps[step]}</p>
            {minutes && timer?.step !== step && (
              <button type="button" className="cook-start" onClick={() => startTimer(minutes)}>
                <Icon name="timer" size={20} />
                Wecker auf {minutes} {minutes === 1 ? 'Minute' : 'Minuten'}
              </button>
            )}
            {timer?.step === step && left > 0 && (
              <p className="hint">Lass die App offen, sonst bleibt der Wecker stumm.</p>
            )}
          </>
        )}
      </div>
      <div className="button-row">
        <button
          type="button"
          className="button quiet"
          disabled={step === 0}
          onClick={() => setStep(step - 1)}
        >
          Zurück
        </button>
        {isDone ? (
          <button type="button" className="button" onClick={onEat}>
            Eintragen
          </button>
        ) : (
          <button type="button" className="button" onClick={() => setStep(step + 1)}>
            {step === steps.length - 1 ? 'Fertig' : 'Weiter'}
          </button>
        )}
      </div>
    </dialog>
  );
}
