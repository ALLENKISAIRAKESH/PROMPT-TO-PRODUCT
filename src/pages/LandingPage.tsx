import { Footer } from '../components/Footer';
import { Hero } from '../components/Hero';
import { Tracks } from '../components/Tracks';
import ScrollTimeline, { type Milestone } from '../components/ui/scroll-timeline';
import Team01 from '../components/ui/team-01';
import { EVENT_INFO } from '../data/hackathonData';

const EVENT_MILESTONES: Milestone[] = [
  {
    id: '1',
    date: 'Phase 01 · 09:00 AM',
    title: 'Team Check-In & Onboarding',
    description: 'Verification, badge distribution, and hall seating allocation at MLRITM.',
  },
  {
    id: '2',
    date: 'Phase 02 · 11:00 AM',
    title: 'Problem Selection & Build Sprint',
    description: 'Teams select their challenge domain and architect AI-powered MVPs.',
  },
  {
    id: '3',
    date: 'Phase 03 · 02:30 PM',
    title: 'Mentor Reviews & Pitch Prep',
    description: 'Afternoon verification, live product iteration, and jury pitch readiness.',
  },
  {
    id: '4',
    date: 'Phase 04 · 04:00 PM',
    title: 'Official Certificates & Verification',
    description: 'QR-verified participation certificates released to verified presentees.',
  },
];

export function LandingPage() {
  return (
    <div id="top" className="min-h-screen bg-black text-white">
      <main>
        <Hero />
        <section
          id="timeline-flow"
          className="relative w-full overflow-hidden border-t border-b border-white/10 bg-[#000000] pt-14 pb-10 text-white sm:pt-20 sm:pb-14"
          style={{
            backgroundColor: '#000000',
            backgroundImage:
              'linear-gradient(to right, rgba(255, 255, 255, 0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(255, 255, 255, 0.08) 1px, transparent 1px)',
            backgroundSize: '72px 72px',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_35%,rgba(0,0,0,0.85)_100%)]"
          />
          <div className="relative z-10 mx-auto mb-8 max-w-4xl px-4 text-center sm:mb-12">
            <p className="font-mono text-xs tracking-[0.24em] text-[#4285F4] uppercase">
              {EVENT_INFO.dates} · 10:00 AM – 4:00 PM
            </p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Event Timeline Flow
            </h2>
          </div>
          <div className="relative z-10">
            <ScrollTimeline milestones={EVENT_MILESTONES} />
          </div>
        </section>
        <Tracks />
        <Team01 />
      </main>
      <Footer />
    </div>
  );
}
