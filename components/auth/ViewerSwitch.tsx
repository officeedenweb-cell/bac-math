"use client";
import type { ReactNode } from "react";
import { useViewer } from "@/lib/auth/client";

/**
 * Shows `guest` to visitors and `member` to logged-in users (e.g. "Regisztráció"
 * vs. "Folytatás"). While the login state loads, the guest version keeps its
 * place but stays invisible, so nothing flashes or jumps.
 */
export function ViewerSwitch({ guest, member }: { guest: ReactNode; member?: ReactNode }) {
  const viewer = useViewer();
  if (viewer === undefined)
    return (
      <div aria-hidden className="invisible contents">
        {guest}
      </div>
    );
  return <>{viewer ? member : guest}</>;
}
