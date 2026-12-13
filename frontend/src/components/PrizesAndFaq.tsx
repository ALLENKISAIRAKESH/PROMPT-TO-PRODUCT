import { Award, ChevronDown } from 'lucide-react';
import { useState } from 'react';
import { FAQS } from '../data/hackathonData';

const PRIZE_TIERS = [
  { place: '1st Place Overall', amount: '$15,000', perks: 'Plus cloud credits & fast-track interviews' },
  { place: '2nd Place Overall', amount: '$8,000', perks: 'Plus hardware kits & mentor office hours' },
  { place: '3rd Place Overall', amount: '$5,000', perks: 'Plus developer toolkits & swag boxes' },
];

export function PrizesAndFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="border-b border-white/10 bg-[#0d111a] py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#888]">
              Grand Prizes
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
              Awards &amp; Recognition
            </h2>
            <p className="mt-3 text-sm text-[#888]">
              Top overall teams take home cash awards alongside track bounties and partner perks.
            </p>

            <div className="mt-8 space-y-4">
              {PRIZE_TIERS.map((tier) => (
                <div
                  key={tier.place}
                  className="flex items-start gap-4 rounded-xl border border-[#222] bg-[#121212] p-5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#333] bg-black text-[#ededed]">
                    <Award className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex items-baseline gap-3">
                      <h3 className="font-semibold text-white">{tier.place}</h3>
                      <span className="text-lg font-bold text-[#ededed]">{tier.amount}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#888]">{tier.perks}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#888]">FAQ</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-white">
              Frequently Asked Questions
            </h2>

            <div className="mt-8 space-y-3">
              {FAQS.map((faq, idx) => {
                const isOpen = openIndex === idx;
                return (
                  <div
                    key={faq.question}
                    className="overflow-hidden rounded-xl border border-[#222] bg-[#121212]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-white hover:bg-[#181818] cursor-pointer"
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#888] transition-transform ${
                          isOpen ? 'rotate-180 text-white' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="border-t border-[#222] px-5 py-4 text-sm leading-relaxed text-[#aaa]">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
