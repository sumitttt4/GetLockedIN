"use client";

import React from "react";
import { Flame } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ActivityDay } from "@/lib/types";

interface ConsistencyGridProps {
  logs: ActivityDay[];
  streak: number;
  className?: string;
  compact?: boolean;
}

export function ConsistencyGrid({
  logs,
  streak,
  className,
  compact = false,
}: ConsistencyGridProps) {
  const days = [];
  const today = new Date();
  const todayStr = today.toISOString().split("T")[0];
  const logMap = new Map(logs.map((l) => [l.date, l.count]));

  for (let i = 27; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split("T")[0];
    days.push({
      date: dateStr,
      fullDate: d,
      count: logMap.get(dateStr) || 0,
    });
  }

  const activeDaysIn28 = days.filter((d) => d.count > 0).length;

  return (
    <div
      className={cn(
        "bg-white rounded-2xl border border-[#E8E3D9] shadow-warm",
        compact ? "p-5" : "p-6",
        className
      )}
    >
      <div className="flex items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200/80 flex items-center justify-center">
            <Flame className="w-5 h-5 text-amber-600" />
          </div>
          <div>
            <div className="text-xs font-medium text-[#78716C]">
              Update streak
            </div>
            <div className="text-2xl font-bold text-[#1C1917] leading-tight font-mono">
              {streak}{" "}
              <span className="text-xs font-sans font-medium text-[#78716C]">
                {streak === 1 ? "day" : "days"}
              </span>
            </div>
          </div>
        </div>

        <div className="text-right">
          <div className="text-xs font-medium text-[#78716C]">Last 28 days</div>
          <div className="text-sm font-semibold font-mono text-[#0F766E]">
            {activeDaysIn28} active {activeDaysIn28 === 1 ? "day" : "days"}
          </div>
        </div>
      </div>

      {/* 4-week grid */}
      <div className="grid grid-cols-7 gap-2">
        {days.map((day) => {
          const isToday = day.date === todayStr;
          const level =
            day.count >= 3 ? 3 : day.count === 2 ? 2 : day.count === 1 ? 1 : 0;

          return (
            <div key={day.date} className="aspect-square relative group">
              <div
                className={cn(
                  "w-full h-full rounded-lg border transition-all",
                  level === 0 && "bg-[#F7F4EE] border-[#EFEAE0]",
                  level === 1 && "bg-emerald-200 border-emerald-300",
                  level === 2 && "bg-emerald-500 border-emerald-600",
                  level === 3 && "bg-[#0F766E] border-[#115E59]",
                  isToday && level === 0 && "border-dashed border-[#0F766E]/60"
                )}
              />

              {/* Hover tooltip */}
              <div className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block z-20 whitespace-nowrap">
                <div className="bg-[#1C1917] text-white text-[11px] font-medium px-2.5 py-1 rounded-lg shadow-md">
                  {day.fullDate.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                  {day.count > 0
                    ? ` · ${day.count} ${day.count === 1 ? "update" : "updates"}`
                    : " · No updates"}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between text-[11px] text-[#78716C]">
        <span>4 weeks ago</span>
        <div className="flex items-center gap-1.5">
          <span>Less</span>
          <span className="w-3 h-3 rounded bg-[#F7F4EE] border border-[#EFEAE0]" />
          <span className="w-3 h-3 rounded bg-emerald-200 border border-emerald-300" />
          <span className="w-3 h-3 rounded bg-emerald-500 border border-emerald-600" />
          <span className="w-3 h-3 rounded bg-[#0F766E] border border-[#115E59]" />
          <span>More</span>
        </div>
      </div>
    </div>
  );
}
