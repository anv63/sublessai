"use client";

import { ReactLenis } from "lenis/react";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/**
 * Global client providers.
 * - Lenis smooth scroll (respects prefers-reduced-motion by default).
 * - MotionConfig reducedMotion="user": transform/layout animations are
 *   dropped for users who ask for reduced motion; opacity still fades.
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <ReactLenis root options={{ lerp: 0.1, anchors: true, respectReducedMotion: true }} />
      <div className="overflow-x-clip">{children}</div>
    </MotionConfig>
  );
}
