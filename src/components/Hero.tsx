import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { Provably } from '@/components/ui/provably';
import { EVENT_INFO } from '../data/hackathonData';
import type { AuthSession } from '../types/auth';

interface HeroProps {
  session: AuthSession | null;
  onOpenLogin: () => void;
  onAdminLogin: () => void;
  onLogout: () => void;
  onOpenRegister: () => void;
  onOpenDashboard: () => void;
}

export function Hero({
  session: _session,
  onOpenLogin: _onOpenLogin,
  onAdminLogin: _onAdminLogin,
  onLogout: _onLogout,
  onOpenRegister,
  onOpenDashboard: _onOpenDashboard,
}: HeroProps) {
  return (
    <Provably
      brand={{ name: EVENT_INFO.name, href: '#top' }}
      navLinks={[]}
      copy={{
        eyebrow: `${EVENT_INFO.dates} · ${EVENT_INFO.location}`,
        lines: ['PROMPT', 'TO'],
        lastWord: 'PRODUCT',
        subtext:
          'Join aspiring developers, creative thinkers, and student innovators at Prompt to Product, a hands-on hackathon designed to transform ideas into real-world AI-powered products. Learn, collaborate, build, and innovate — because Anybody Can Code!',
      }}
      links={{
        explore: { label: 'Register as Team Leader', href: '#register' },
        howItWorks: { label: 'Explore Tracks', href: '#tracks' },
      }}
      onExploreClick={onOpenRegister}
      toggle={{
        label: 'Ship to production',
        hint: { pointer: 'Click to launch', touch: 'Tap to launch' },
      }}
      stats={{
        value: 4,
        suffix: '–5',
        word: 'Team Size',
        states: { off: 'Ready', on: 'Live' },
        note: 'Prompt to Product · Build Sprint',
      }}
      certificate={{
        kicker: 'Track Pass',
        type: 'Hackathon Track',
        sampleLabel: 'sample track',
        demoNote: 'Verified Prompt to Product track pass',
        recipientLabel: 'Team Lead',
        recipientNote: 'Includes mentorship, API credits & demo stage access',
        status: { on: 'Verified', off: 'Draft' },
        statusDetail: {
          on: 'Confirmed for Dec 16 build sprint & showcase',
          off: 'Flip the switch to activate track perks',
        },
        hover: 'Inspect track details',
        share: { idle: 'Copy track link', done: 'Copied!', locked: 'Switch on to share' },
        tilt: { rest: 9, verified: 4, hover: 0 },
      }}
      credentials={[
        {
          title: 'FinTech & Financial Inclusion',
          recipient: 'Domain 01',
          accent: '#4285F4',
          icon: 'chart',
          skills: ['Cash Flow', 'Literacy', 'Loan Clarity'],
        },
        {
          title: 'HealthTech & Personal Wellness',
          recipient: 'Domain 02',
          accent: '#EA4335',
          icon: 'pen',
          skills: ['Wellness', 'Care Tools', 'Open Track'],
        },
        {
          title: 'AgriTech & Sustainable Ag',
          recipient: 'Domain 03',
          accent: '#34A853',
          icon: 'chart',
          skills: ['Crop Insights', 'Sustainability', 'Open Track'],
        },
        {
          title: 'AI Agents & Automation',
          recipient: 'Domain 04',
          accent: '#4285F4',
          icon: 'type',
          skills: ['AI Studio', 'Copilots', 'Workflows'],
        },
        {
          title: 'Smart Education & Knowledge',
          recipient: 'Domain 05',
          accent: '#FBBC05',
          icon: 'pen',
          skills: ['Adaptive Learning', 'Assessments', 'Open Track'],
        },
        {
          title: 'Logistics & Supply Chain',
          recipient: 'Domain 06',
          accent: '#34A853',
          icon: 'chart',
          skills: ['Relief Routing', 'Reverse Logistics', 'Inventory'],
        },
      ]}
      statusBadge={{
        off: 'PROMPT TO PRODUCT',
        on: 'READY TO SHIP',
        tail: 'DEC 16 · BUILD SPRINT',
        stampTilt: -6,
        hint: 'Click to flip seal',
        back: {
          title: 'Prompt to Product',
          text: 'A hands-on hackathon on Dec 16, 2026 to turn ideas into real AI-powered products with Google AI tools.',
          action: 'Flip back',
        },
      }}
      trust={{
        label: '',
        logos: [],
      }}
      autoplay={{ verifyAfter: 0.6, cycleAfter: 2.5, cycleEvery: 2.6 }}
      backgroundSlot={
        <div className="pointer-events-none absolute inset-0 z-0 opacity-85">
          <DotMatrixBackground />
        </div>
      }
    />
  );
}
