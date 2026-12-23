"use client";

import { useEffect, useState } from "react";
import { ProductImage } from "@/components/product-image";
import { cn } from "@/lib/utils";

export interface HeroSlide {
  id: string;
  src?: string | null;
  alt: string;
}

interface HeroCarouselProps {
  slides: HeroSlide[];
  className?: string;
  intervalMs?: number;
}

export function HeroCarousel({ slides, className, intervalMs = 4000 }: HeroCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const slideCount = slides.length;

  useEffect(() => {
    if (slideCount <= 1) return;

    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, intervalMs);

    return () => clearInterval(timer);
  }, [slideCount, intervalMs]);

  // Keep index valid if the slide list shrinks (e.g. after data loads).
  useEffect(() => {
    if (activeIndex >= slideCount && slideCount > 0) {
      setActiveIndex(0);
    }
  }, [activeIndex, slideCount]);

  if (slideCount === 0) return null;

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <div
        className="flex h-full transition-transform duration-700 ease-out"
        style={{ transform: `translateX(-${activeIndex * 100}%)` }}
      >
        {slides.map((slide, idx) => (
          <div key={slide.id} className="relative h-full w-full flex-shrink-0">
            <ProductImage
              src={slide.src}
              alt={slide.alt}
              className="h-full w-full"
              sizes="(max-width: 768px) 100vw, 460px"
              priority={idx === 0}
            />
          </div>
        ))}
      </div>

      {slideCount > 1 && (
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              aria-label={`Lihat slide ${idx + 1}`}
              onClick={() => setActiveIndex(idx)}
              className={cn(
                "h-1.5 rounded-full transition-all",
                idx === activeIndex ? "w-5 bg-white" : "w-1.5 bg-white/50"
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
