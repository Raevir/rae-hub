/** How many things a module has waiting: in the navigation and on the start screen. */
export function Badge({ count, className = "" }: { count: number; className?: string }) {
  return (
    <span className={`min-w-5 rounded-full bg-amber-400 px-1.5 text-center text-[11px] font-semibold leading-5 text-black tabular-nums ${className}`}>
      {count}
    </span>
  );
}
