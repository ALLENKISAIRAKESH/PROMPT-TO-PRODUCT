import { useNavigate } from 'react-router-dom';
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
  displayOnly?: boolean;
  registrationClosed?: boolean;
}

export function Hero({
  session: _session,
  onOpenLogin: _onOpenLogin,
  onAdminLogin: _onAdminLogin,
  onLogout: _onLogout,
  onOpenRegister: _onOpenRegister,
  onOpenDashboard: _onOpenDashboard,
  displayOnly = false,
  registrationClosed: _registrationClosed = false,
}: HeroProps) {
  const navigate = useNavigate();
  return (
    <Provably
      brand={{ name: '', href: '#top' }}
      navLinks={[]}
      copy={{
        eyebrow: `${EVENT_INFO.dates} · ${EVENT_INFO.location}`,
        lines: ['PROMPT', 'TO'],
        lastWord: 'PRODUCT',
        subtext:
          'Join aspiring developers, creative thinkers, and student innovators at Prompt to Product, a hands-on hackathon designed to transform ideas into real-world AI-powered products. Learn, collaborate, build, and innovate — because Anybody Can Code!',
      }}
      links={{
        explore: displayOnly
          ? { label: '', href: '#top' }
          : { label: 'Click here to download your certificates', href: '/certificates' },
        howItWorks: { label: 'Explore Tracks', href: '#tracks' },
      }}
      onExploreClick={
        displayOnly
          ? undefined
          : () => {
              navigate('/certificates');
            }
      }
      onHowItWorksClick={() => {
        document.getElementById('tracks')?.scrollIntoView({ behavior: 'smooth' });
      }}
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
        kicker: 'Domain Bank',
        type: '23 Defined + 6 Open',
        sampleLabel: 'domain track',
        demoNote: 'Prompt to Product 2026 Problem Statement Bank',
        recipientLabel: 'Scope',
        recipientNote: 'Choose 1 problem statement · 5 team slots per statement',
        status: { on: 'Verified', off: 'Draft' },
        statusDetail: {
          on: 'Software-only MVP with Google AI tools',
          off: 'Flip the switch to view domain perks',
        },
        hover: 'Inspect domain details',
        share: { idle: 'Copy domain link', done: 'Copied!', locked: 'Switch on to share' },
        tilt: { rest: 9, verified: 4, hover: 0 },
      }}
      credentials={[
        {
          title: 'FinTech & Financial Inclusion',
          recipient: 'Domain 01 · 4 Defined + 1 Open',
          accent: '#4285F4',
          icon: 'chart',
          skills: ['Cash Flow', 'Literacy', 'Loan Clarity'],
        },
        {
          title: 'HealthTech & Personal Wellness',
          recipient: 'Domain 02 · 4 Defined + 1 Open',
          accent: '#EA4335',
          icon: 'pen',
          skills: ['Wellness', 'Care Tools', 'Open Track'],
        },
        {
          title: 'AgriTech & Sustainable Ag',
          recipient: 'Domain 03 · 3 Defined + 1 Open',
          accent: '#34A853',
          icon: 'chart',
          skills: ['Crop Insights', 'Sustainability', 'Open Track'],
        },
        {
          title: 'AI Agents & Automation',
          recipient: 'Domain 04 · 4 Defined + 1 Open',
          accent: '#4285F4',
          icon: 'type',
          skills: ['AI Studio', 'Copilots', 'Workflows'],
        },
        {
          title: 'Smart Education & Knowledge',
          recipient: 'Domain 05 · 3 Defined + 1 Open',
          accent: '#FBBC05',
          icon: 'pen',
          skills: ['Adaptive Learning', 'Assessments', 'Open Track'],
        },
        {
          title: 'Logistics & Supply Chain',
          recipient: 'Domain 06 · 5 Defined + 1 Open',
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
        customLogos: [
          { src: '/logos/iic.png', alt: "Institution's Innovation Council" },
          { src: '/logos/mlrs-isf.png', alt: 'MLRS Innovation & Startup Foundation' },
          { src: '/logos/mlrs-emblem.png', alt: 'MLRS Empowering Through Innovations' },
          { src: '/logos/pace.png', alt: 'PACE — Placement And Career Empowerment' },
        ],
      }}
      autoplay={{ verifyAfter: 0.6, cycleAfter: 2.5, cycleEvery: 2.6 }}
      backgroundSlot={
        <div className="pointer-events-none absolute inset-0 z-0">
          <DotMatrixBackground />
        </div>
      }
    />
  );
}
