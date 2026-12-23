import { useEffect, useRef, useState } from 'react';

export interface ExamTimerProps {
  remainingSeconds: number;
  defaultDurationSeconds: number;
  onTick: (nextRemaining: number) => void;
}

const PRESETS = [
  { seconds: 180 * 60, label: '3h (180m)' },
  { seconds: 120 * 60, label: '2h (120m)' },
  { seconds: 90 * 60, label: '90m' },
  { seconds: 60 * 60, label: '60m' },
];

export function formatClock(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(clamped / 3600);
  const m = Math.floor((clamped % 3600) / 60);
  const s = clamped % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function ExamTimer({
  remainingSeconds,
  defaultDurationSeconds,
  onTick,
}: ExamTimerProps) {
  const [running, setRunning] = useState(false);

  const remainingRef = useRef(remainingSeconds);
  useEffect(() => {
    remainingRef.current = remainingSeconds;
  }, [remainingSeconds]);

  // Count down to a fixed end time. Browsers slow timers down in background
  // tabs, so counting ticks would hand out extra exam time.
  useEffect(() => {
    if (!running) return;
    const endsAt = Date.now() + remainingRef.current * 1000;
    const update = () => {
      const next = Math.max(0, Math.round((endsAt - Date.now()) / 1000));
      if (next !== remainingRef.current) onTick(next);
    };
    const id = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', update);
    };
  }, [running, onTick]);

  useEffect(() => {
    if (remainingSeconds <= 0 && running) {
      setRunning(false);
    }
  }, [remainingSeconds, running]);

  const timeUp = remainingSeconds <= 0;
  const unstarted =
    remainingSeconds === defaultDurationSeconds ||
    PRESETS.some((p) => p.seconds === remainingSeconds);

  const urgencyClass =
    remainingSeconds <= 600
      ? 'timer-readout--urgent'
      : remainingSeconds <= 1800
        ? 'timer-readout--warn'
        : '';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
      <span
        className={`timer-readout ${urgencyClass}`}
        aria-label={`Remaining exam time ${formatClock(remainingSeconds)}`}
      >
        {formatClock(remainingSeconds)}
      </span>
      <span role="status" className={timeUp ? undefined : 'sr-only'}>
        {timeUp && <span className="badge badge--bad">! Time’s up</span>}
      </span>
      <button
        type="button"
        disabled={timeUp}
        className={`btn btn-sm ${running ? '' : 'btn-primary'}`}
        onClick={() => setRunning((r) => !r)}
      >
        {running ? 'Pause' : unstarted ? 'Start timer' : 'Resume'}
      </button>
      <label htmlFor="exam-duration-select" className="sr-only">
        Set timer preset
      </label>
      <select
        id="exam-duration-select"
        className="select"
        value=""
        aria-label="Timer duration preset"
        onChange={(e) => {
          const seconds = Number(e.target.value);
          if (seconds > 0) {
            setRunning(false);
            onTick(seconds);
          }
        }}
      >
        <option value="" disabled>
          Set time…
        </option>
        {PRESETS.map((p) => (
          <option key={p.seconds} value={p.seconds}>
            {p.label}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="btn btn-sm btn-ghost"
        onClick={() => {
          setRunning(false);
          onTick(defaultDurationSeconds);
        }}
      >
        Reset
      </button>
    </div>
  );
}
