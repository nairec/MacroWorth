"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

type LandingScreenshotBlockProps = {
  align: "left" | "right";
  eyebrow: string;
  title: string;
  subtitle: string;
  src: string;
  alt: string;
  width: number;
  height: number;
  priority?: boolean;
};

export default function LandingScreenshotBlock({
  align,
  eyebrow,
  title,
  subtitle,
  src,
  alt,
  width,
  height,
  priority = false,
}: LandingScreenshotBlockProps) {
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) {
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const isLeft = align === "left";
  const copyAlign = isLeft
    ? "text-left sm:max-w-xl lg:max-w-2xl"
    : "text-left sm:ml-auto sm:max-w-xl sm:text-right lg:max-w-2xl";
  const blockAlign = isLeft
    ? "mr-auto lg:-translate-x-6 xl:-translate-x-10"
    : "ml-auto lg:translate-x-6 xl:translate-x-10";
  const revealClass = isLeft ? "landing-reveal-left" : "landing-reveal-right";

  return (
    <section ref={ref} className="w-full">
      <div
        className={`w-full px-0 sm:px-2 lg:px-6 xl:px-10 ${blockAlign} max-w-[min(100%,44rem)] lg:max-w-[min(92vw,56rem)]`}
      >
        <header
          className={`mb-5 space-y-2 sm:mb-6 sm:space-y-3 ${copyAlign} ${
            visible ? "landing-reveal-copy" : "opacity-0"
          }`}
        >
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-cyan-300/70">
            {eyebrow}
          </p>
          <h2 className="text-xl font-semibold tracking-tight text-white/90 sm:text-2xl lg:text-3xl">
            {title}
          </h2>
          <p className="text-sm leading-relaxed text-white/45 sm:text-base">{subtitle}</p>
        </header>

        <div
          className={`${visible ? revealClass : "translate-y-5 opacity-0"} ${
            isLeft ? "origin-left" : "origin-right"
          }`}
          style={visible ? { animationDelay: "120ms" } : undefined}
        >
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.02] shadow-[0_24px_80px_-24px_rgba(0,0,0,0.75)] ring-1 ring-white/[0.04] sm:rounded-3xl">
            <Image
              src={src}
              alt={alt}
              width={width}
              height={height}
              priority={priority}
              className="h-auto w-full"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 92vw, 56rem"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
