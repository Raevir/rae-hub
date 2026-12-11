// A thin line sweeping along the top while anything is loading or saving (activity.ts): shown only
// for waits long enough to notice, and then long enough to be seen. First the calendar's.
import { useAnyActivity, useShownWhile } from "./activity";

/** The sweep, and for people who ask for less motion a pulse in place. Here, so the bar needs no stylesheet. */
const STYLES = `
@keyframes reavir-activity-slide { from { transform: translateX(-100%); } to { transform: translateX(250%); } }
@keyframes reavir-activity-pulse { 50% { opacity: 0.35; } }
.reavir-activity-line { animation: reavir-activity-slide 1.1s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .reavir-activity-line { animation: reavir-activity-pulse 1.2s ease-in-out infinite; width: 100%; }
}`;

interface ActivityBarProps {
  /** Where it sits: below whatever bar is above it (Tailwind classes), e.g. "top-(--hub-top) left-(--hub-left) right-0". */
  className?: string;
}

export function ActivityBar({ className = "inset-x-0 top-0" }: ActivityBarProps) {
  const shown = useShownWhile(useAnyActivity());
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      aria-hidden={!shown}
      className={`pointer-events-none fixed z-[120] h-0.5 overflow-hidden transition-opacity duration-300 ${shown ? "opacity-100" : "opacity-0"} ${className}`}
    >
      <style>{STYLES}</style>
      <div className="reavir-activity-line h-full w-2/5 rounded-full bg-linear-to-r from-sky-400/0 via-sky-400 to-violet-400" />
    </div>
  );
}
