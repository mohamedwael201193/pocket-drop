import { useEffect, useState } from 'react';

/** Progress for a relayed action: what is happening now and how long it has taken. The phases are the real order of
 *  work (sign in this browser, hand to the relayer, wait for a Diana block); the switch points are typical timings, so
 *  the line says "usually" and shows the elapsed seconds instead of pretending to know the exact phase. */
export function BusySteps({ active, testId = 'busy-steps' }: { active: boolean; testId?: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!active) { setT(0); return; }
    const start = Date.now();
    const i = setInterval(() => setT(Math.floor((Date.now() - start) / 1000)), 500);
    return () => clearInterval(i);
  }, [active]);
  if (!active) return null;
  const phase = t < 2 ? 'Signing with your quantum-safe key in this browser' : t < 5 ? 'Sending to Diana through the relayer' : 'Waiting for Diana to include it in a block';
  return (
    <p className="mt-2 text-xs text-zinc-600" role="status" aria-live="polite" data-testid={testId}>
      {phase}… <span className="font-mono">{t} s</span> <span className="text-zinc-500">(usually 5 to 15 s)</span>
    </p>
  );
}
