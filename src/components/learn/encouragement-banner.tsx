"use client";

import { PartyPopper, Sparkles, X } from "lucide-react";
import type { EncouragementTone } from "@/domain/learning/encouragement";
import { cn } from "@/lib/utils";

/** Subtle inline banner for routine wins, larger treatment for milestones. */
export function EncouragementBanner({
  message,
  tone,
  onClose,
}: {
  message: string;
  tone: EncouragementTone;
  onClose: () => void;
}) {
  const celebrate = tone === "celebrate";
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-xl border px-3 py-2 text-sm",
        celebrate ? "border-primary/40 bg-primary/10 font-bold" : "bg-secondary/60 text-secondary-foreground",
      )}
    >
      {celebrate ? <PartyPopper size={16} className="mt-0.5 shrink-0 text-primary" aria-hidden /> : <Sparkles size={15} className="mt-0.5 shrink-0 text-primary" aria-hidden />}
      <p dir="auto" className="min-w-0 flex-1 leading-relaxed">{message}</p>
      <button onClick={onClose} aria-label="×" className="shrink-0 rounded-md p-1 hover:bg-secondary">
        <X size={14} />
      </button>
    </div>
  );
}
