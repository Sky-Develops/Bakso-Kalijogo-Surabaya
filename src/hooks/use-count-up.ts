"use client";

import { useEffect, useRef, useState } from "react";

type UseCountUpOptions = {
  target: number;
  duration?: number;
  decimals?: number;
};

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function useCountUp({
  target,
  duration = 1200,
  decimals = 0,
}: UseCountUpOptions) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [value, setValue] = useState<number>(target);
  const hasAnimated = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || hasAnimated.current) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (prefersReducedMotion) {
      hasAnimated.current = true;
      setValue(target);
      return;
    }

    setValue(0);

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry?.isIntersecting || hasAnimated.current) return;

        hasAnimated.current = true;
        observer.disconnect();

        const startTime = performance.now();
        let rafId = 0;

        const tick = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(elapsed / duration, 1);
          const eased = easeOutCubic(progress);
          const current = target * eased;

          setValue(
            decimals > 0
              ? Number(current.toFixed(decimals))
              : Math.round(current)
          );

          if (progress < 1) {
            rafId = requestAnimationFrame(tick);
          } else {
            setValue(target);
          }
        };

        rafId = requestAnimationFrame(tick);
      },
      { threshold: 0.2 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
    };
  }, [decimals, duration, target]);

  return {
    ref,
    displayValue: decimals > 0 ? value.toFixed(decimals) : value.toString(),
  };
}
