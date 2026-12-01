import { useEffect, useState } from 'react';

export interface ExamTimerProps {
  remainingSeconds: number;
  defaultDurationSeconds: number;
  onTick: (nextRemaining: number) => void;
}

function formatClock(totalSeconds: number): string {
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

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      onTick(Math.max(0, remainingSeconds - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, remainingSeconds, onTick]);

  useEffect(() => {
    if (remainingSeconds <= 0 && running) {
      setRunning(false);
    }
  }, [remainingSeconds, running]);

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
      <button
        type="button"
        className={`btn btn-sm ${running ? '' : 'btn-primary'}`}
        onClick={() => setRunning((r) => !r)}
      >
        {running ? 'Pause' : remainingSeconds === defaultDurationSeconds ? 'Start timer' : 'Resume'}
      </button>
      <label htmlFor="exam-duration-select" className="sr-only">
        Set timer preset
      </label>
      <select
        id="exam-duration-select"
        className="select"
        value={String(Math.round(defaultDurationSeconds / 60))}
        aria-label="Timer duration preset"
        onChange={(e) => {
          const mins = Number(e.target.value);
          if (mins > 0) {
            setRunning(false);
            onTick(mins * 60);
          }
        }}
      >
        <option value="180">3h (180m)</option>
        <option value="120">2h (120m)</option>
        <option value="90">90m</option>
        <option value="60">60m</option>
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
