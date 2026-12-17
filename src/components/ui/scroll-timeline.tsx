"use client";

import { useEffect, useRef, useState } from "react";

export interface Milestone {
  id: string;
  title: string;
  description: string;
  date: string;
  color?: string;
}

export interface TimelineProps {
  milestones: Milestone[];
}

const GOOGLE_COLORS = ["#4285F4", "#EA4335", "#FBBC05", "#34A853"] as const;

export default function ScrollTimeline({ milestones }: TimelineProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    const handleScroll = () => {
      if (!containerRef.current) return;

      const rect = containerRef.current.getBoundingClientRect();
      const windowHeight = window.innerHeight;

      // Calculate progress based on the middle of the screen
      const triggerPoint = windowHeight / 2;
      const totalHeight = rect.height;
      const scrolledPast = triggerPoint - rect.top;

      let progress = scrolledPast / totalHeight;
      progress = Math.max(0, Math.min(1, progress));
      setScrollProgress(progress);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll(); // Initial calculation

    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <div
      className="mx-auto w-full max-w-4xl px-4 py-6 font-sans"
      ref={containerRef}
    >
      <div className="relative">
        {/* Background line (faded) */}
        <div className="absolute top-0 bottom-0 left-4 w-[2px] -translate-x-1/2 bg-white/10 md:left-1/2" />

        {/* Animated foreground line (draws on scroll) */}
        <div
          className="absolute top-0 left-4 z-0 w-[2px] -translate-x-1/2 transition-all duration-100 ease-out md:left-1/2"
          style={{
            height: `${scrollProgress * 100}%`,
            background:
              "linear-gradient(180deg, #4285F4, #EA4335, #FBBC05, #34A853)",
          }}
        />

        <div className="relative z-10 flex flex-col gap-14 md:gap-24">
          {milestones.map((milestone, index) => {
            // Determine if the line has reached this item
            const itemThreshold = index / (milestones.length - 1 || 1);
            const isActive = scrollProgress >= itemThreshold - 0.05;
            const isEven = index % 2 === 0;
            const accent =
              milestone.color ?? GOOGLE_COLORS[index % GOOGLE_COLORS.length];

            return (
              <div
                key={milestone.id}
                className={`group relative flex w-full flex-col items-start md:flex-row ${
                  isEven ? "md:flex-row-reverse" : ""
                }`}
              >
                {/* The Dot */}
                <div
                  className={`absolute top-0 left-4 z-20 mt-1.5 h-4 w-4 -translate-x-1/2 rounded-full border-2 transition-all duration-500 md:left-1/2 ${
                    isActive ? "scale-125 bg-black" : "scale-100 bg-neutral-900 border-neutral-700"
                  }`}
                  style={
                    isActive
                      ? {
                          borderColor: accent,
                          boxShadow: `0 0 12px ${accent}80`,
                        }
                      : undefined
                  }
                />

                {/* Desktop Empty Space (pushes content to left/right) */}
                <div className="hidden w-1/2 md:block" />

                {/* Content Card */}
                <div
                  className={`w-full pl-12 transition-all duration-700 ease-out md:w-1/2 md:pl-0 ${
                    isEven
                      ? "md:pr-12 md:text-right"
                      : "md:pl-12 md:text-left"
                  } ${
                    isActive
                      ? "translate-y-0 opacity-100"
                      : "translate-y-8 opacity-30"
                  }`}
                >
                  <div
                    className="mb-3 inline-block rounded-full border px-3 py-1 font-mono text-xs tracking-widest"
                    style={{
                      borderColor: isActive ? `${accent}55` : "rgba(255,255,255,0.1)",
                      backgroundColor: isActive ? `${accent}18` : "rgba(255,255,255,0.04)",
                      color: isActive ? accent : "#94a3b8",
                    }}
                  >
                    {milestone.date}
                  </div>
                  <h3 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
                    {milestone.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-400 sm:mt-3 sm:text-base">
                    {milestone.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
