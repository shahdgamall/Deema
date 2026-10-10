/**
 * Brand loader: the collapse mark, large, inside a looping dashed ring.
 * Pure CSS animation; frozen under prefers-reduced-motion. Server-safe.
 */
export function DeemaLoader({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center gap-4" role="status" aria-label={label ?? "Loading"}>
      <span className="loader-ring" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/deema-collapse-light.svg" alt="" className="logo-dark-img h-12 w-auto" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/deems-collapse-dark.svg" alt="" className="logo-light-img h-12 w-auto" />
      </span>
      {label && <p className="text-sm font-medium text-muted-foreground">{label}</p>}
    </div>
  );
}
