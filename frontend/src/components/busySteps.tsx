import { useEffect, useState } from 'react';

const PHASES = ['Signing with your quantum-safe key in this browser', 'Sending to Diana through the relayer', 'Waiting for Diana to include it in a block'];

/** Progress for a relayed action: what is happening now and how long it has taken. The phases are the real order of
 *  work (sign in this browser, hand to the relayer, wait for a Diana block); the switch points are typical timings, so
 *  the line says "usually" and shows the elapsed seconds instead of pretending to know the exact phase.
 *  Three dots show the phases (done, now, next); the bar under them fills over the usual 15 s and then waits at the end. */
export function BusySteps({ active, testId = 'busy-steps' }: { active: boolean; testId?: string }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!active) { setT(0); return; }
    const start = Date.now();
    const i = setInterval(() => setT(Math.floor((Date.now() - start) / 1000)), 500);
    return () => clearInterval(i);
  }, [active]);
  if (!active) return null;
  const at = t < 2 ? 0 : t < 5 ? 1 : 2;
  return (
    <div className="mt-2" data-testid={`${testId}-steps`}>
      <div className="flex items-center gap-1.5" aria-hidden>
        {PHASES.map((_, i) => (
          <span key={i} className={`h-1.5 rounded-full transition-all duration-500 ${i < at ? 'w-6 bg-accent' : i === at ? 'w-10 busy-now' : 'w-6 bg-zinc-200'}`} />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-zinc-600" role="status" aria-live="polite" data-testid={testId}>
        {PHASES[at]}… <span className="font-mono">{t} s</span> <span className="text-zinc-500">(usually 5 to 15 s)</span>
      </p>
    </div>
  );
}
