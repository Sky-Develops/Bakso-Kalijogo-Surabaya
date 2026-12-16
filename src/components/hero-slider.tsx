"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Product } from "@/types";
import { cn } from "@/lib/utils";

export const HERO_EXCLUDED_CATEGORIES = ["Minuman"] as const;

type HeroSlide = {
  id: string;
  src: string;
  alt: string;
  caption?: string;
};

type HeroSliderProps = {
  bannerUrl?: string | null;
  products: Product[];
};

function isValidImageUrl(src?: string | null): src is string {
  return Boolean(
    src && (src.startsWith("https://") || src.startsWith("http://") || src.startsWith("/"))
  );
}

function badgeRank(badge?: Product["badge"]): number {
  if (badge === "Terlaris") return 2;
  if (badge === "Baru") return 1;
  return 0;
}

export function HeroSlider({ bannerUrl, products }: HeroSliderProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const slides = useMemo<HeroSlide[]>(() => {
    const result: HeroSlide[] = [];
    const seenUrls = new Set<string>();

    if (isValidImageUrl(bannerUrl)) {
      result.push({
        id: "store-banner",
        src: bannerUrl,
        alt: "Banner promo Bakso Kalijogo",
      });
      seenUrls.add(bannerUrl);
    }

    const excluded = new Set(
      HERO_EXCLUDED_CATEGORIES.map((c) => c.toLowerCase())
    );

    const eligibleProducts = products
      .filter((p) => {
        if (!p.isAvailable || !isValidImageUrl(p.imageUrl)) return false;
        const catName = (p.category?.name ?? "").trim().toLowerCase();
        return !excluded.has(catName);
      })
      .sort((a, b) => {
        const rankDiff = badgeRank(b.badge) - badgeRank(a.badge);
        if (rankDiff !== 0) return rankDiff;
        return (b.soldCount ?? 0) - (a.soldCount ?? 0);
      });

    for (const product of eligibleProducts) {
      if (result.length >= 6) break;
      const url = product.imageUrl as string;
      if (seenUrls.has(url)) continue;
      seenUrls.add(url);
      result.push({
        id: product.id,
        src: url,
        alt: product.imageAlt || product.name,
        caption: product.name,
      });
    }

    return result;
  }, [bannerUrl, products]);

  const scrollToSlide = useCallback(
    (index: number) => {
      const container = scrollRef.current;
      if (!container || slides.length === 0) return;
      const clamped = ((index % slides.length) + slides.length) % slides.length;
      container.scrollTo({
        left: clamped * container.clientWidth,
        behavior: reducedMotion ? "auto" : "smooth",
      });
      setActiveIndex(clamped);
    },
    [reducedMotion, slides.length]
  );

  useEffect(() => {
    if (paused || reducedMotion || slides.length <= 1) return;

    const timer = window.setInterval(() => {
      setActiveIndex((prev) => {
        const next = (prev + 1) % slides.length;
        const container = scrollRef.current;
        if (container) {
          container.scrollTo({
            left: next * container.clientWidth,
            behavior: "smooth",
          });
        }
        return next;
      });
    }, 3500);

    return () => window.clearInterval(timer);
  }, [paused, reducedMotion, slides.length]);

  const handleScroll = () => {
    const container = scrollRef.current;
    if (!container || container.clientWidth === 0) return;
    const idx = Math.round(container.scrollLeft / container.clientWidth);
    if (idx !== activeIndex && idx >= 0 && idx < slides.length) {
      setActiveIndex(idx);
    }
  };

  if (slides.length === 0) return null;

  return (
    <div
      className="relative mb-6 w-full"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex w-full snap-x snap-mandatory overflow-x-auto rounded-2xl shadow-2xl shadow-black/25 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        role="region"
        aria-label="Galeri menu unggulan"
      >
        {slides.map((slide, idx) => (
          <div
            key={slide.id}
            className="relative aspect-[4/3] w-full flex-shrink-0 snap-center overflow-hidden bg-black/20 md:aspect-[16/9]"
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              priority={idx === 0}
              sizes="(max-width: 768px) 100vw, 1152px"
              className="object-cover"
            />
            {slide.caption && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent px-4 pb-7 pt-8">
                <p className="text-xs font-semibold text-white/95 md:text-sm">
                  {slide.caption}
                </p>
              </div>
            )}
          </div>
        ))}
      </div>

      {slides.length > 1 && (
        <div className="absolute bottom-2.5 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-black/35 px-2.5 py-1 backdrop-blur-sm">
          {slides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => scrollToSlide(idx)}
              aria-label={`Lihat slide ${idx + 1}`}
              aria-current={idx === activeIndex ? "true" : undefined}
              className={cn(
                "h-2 rounded-full transition-all",
                idx === activeIndex ? "w-5 bg-white" : "w-2 bg-white/50 hover:bg-white/80"
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
