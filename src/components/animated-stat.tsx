"use client";

import { useEffect, useRef, useState } from "react";

interface AnimatedStatProps {
  /** Numeric value to count up to, e.g. 29, 500, 4.9 */
  value: number;
  /** Text shown after the number, e.g. "+" */
  suffix?: string;
  /** Number of decimal places to keep (0 for integers, 1 for "4.9") */
  decimals?: number;
  /** Caption below the number, e.g. "Tahun Berdiri" */
  label: string;
  /** Animation duration in ms */
  durationMs?: number;
}

export function AnimatedStat({
  value,
  suffix = "",
  decimals = 0,
  label,
  durationMs = 1500,
}: AnimatedStatProps) {
  const [displayValue, setDisplayValue] = useState(0);
  const elementRef = useRef<HTMLDivElement | null>(null);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    const node = elementRef.current;
    if (!node) return;

    let rafId = 0;

    function animateCount() {
      const startTime = performance.now();

      function tick(now: number) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        // Ease-out so it slows down near the end.
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(value * eased);

        if (progress < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          setDisplayValue(value);
        }
      }

      rafId = requestAnimationFrame(tick);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasAnimatedRef.current) {
            hasAnimatedRef.current = true;
            animateCount();
          }
        });
      },
      { threshold: 0.4 }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [durationMs, value]);

  return (
    <div ref={elementRef} className="flex flex-col items-center text-center">
      <p className="text-2xl font-extrabold text-primary">
        {displayValue.toFixed(decimals)}
        {suffix}
      </p>
      <p className="text-xs text-white/65">{label}</p>
    </div>
  );
}
