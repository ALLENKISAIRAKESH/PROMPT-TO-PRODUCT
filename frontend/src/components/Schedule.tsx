import { Clock, MapPin } from 'lucide-react';
import { useState } from 'react';
import { SCHEDULE, type ScheduleItem } from '../data/hackathonData';

const BADGE_STYLES: Record<ScheduleItem['type'], string> = {
  ceremony: 'border-[#333] bg-black text-white',
  workshop: 'border-[#333] bg-black text-[#ccc]',
  hacking: 'border-[#444] bg-[#1a1a1a] text-[#ededed]',
  food: 'border-[#333] bg-black text-[#999]',
};

export function Schedule() {
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const currentDay = SCHEDULE[selectedDayIndex];

  return (
    <section id="schedule" className="border-b border-[#222] bg-black py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#888]">
              Weekend Timeline
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Event Schedule
            </h2>
          </div>

          <div className="inline-flex rounded-lg border border-[#222] bg-[#121212] p-1">
            {SCHEDULE.map((day, index) => {
              const active = index === selectedDayIndex;
              return (
                <button
                  key={day.day}
                  type="button"
                  onClick={() => setSelectedDayIndex(index)}
                  className={`rounded-md px-4 py-2 text-sm font-medium transition cursor-pointer ${
                    active ? 'bg-[#ededed] text-black' : 'text-[#888] hover:text-white'
                  }`}
                >
                  {day.day} · {day.date}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 divide-y divide-[#222] overflow-hidden rounded-xl border border-[#222] bg-[#121212]">
          {currentDay.items.map((item) => (
            <div
              key={`${item.time}-${item.title}`}
              className="flex flex-col justify-between gap-3 px-6 py-4 sm:flex-row sm:items-center"
            >
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-6">
                <span className="inline-flex w-28 items-center gap-1.5 text-sm font-medium text-[#ededed]">
                  <Clock className="h-4 w-4 shrink-0 text-[#888]" />
                  {item.time}
                </span>
                <span className="font-medium text-white">{item.title}</span>
              </div>

              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 text-xs text-[#888]">
                  <MapPin className="h-3.5 w-3.5" />
                  {item.location}
                </span>
                <span
                  className={`rounded-md border px-2.5 py-0.5 text-xs font-medium capitalize ${BADGE_STYLES[item.type]}`}
                >
                  {item.type}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
