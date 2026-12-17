import { useNavigate } from 'react-router-dom';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';
import { Provably } from '@/components/ui/provably';
import { EVENT_INFO } from '../data/hackathonData';

export function Hero() {
  const navigate = useNavigate();

  return (
    <Provably
      brand={{ name: 'Prompt to Product', href: '#top' }}
      navLinks={[
        { label: 'Download Certificates', href: '/certificates' },
        { label: 'Verify QR', href: '/verify' },
        { label: 'Admin Portal', href: '/admin' },
      ]}
      navCta={{ label: 'Get Certificates', href: '/certificates' }}
      copy={{
        eyebrow: `${EVENT_INFO.dates} · ${EVENT_INFO.location}`,
        lines: ['PROMPT', 'TO'],
        lastWord: 'PRODUCT',
        subtext:
          'Official certificate download & QR verification portal for Prompt to Product 2026 participants. Verify your attendance, complete community follow verification, and download your tamper-evident certificate.',
      }}
      links={{
        explore: {
          label: 'Click here to download your certificates',
          href: '/certificates',
        },
        howItWorks: { label: 'Verify Certificate QR', href: '/verify' },
      }}
      onExploreClick={() => navigate('/certificates')}
      onHowItWorksClick={() => navigate('/verify')}
      toggle={{
        label: 'Verified Credentials',
        hint: { pointer: 'Click to verify', touch: 'Tap to verify' },
      }}
      stats={{
        value: 171,
        suffix: '+',
        word: 'Verified Presentees',
        states: { off: 'Ready', on: 'Verified' },
        note: 'Prompt to Product · Official Certificates',
      }}
      certificate={{
        kicker: 'Official Certificate',
        type: 'QR Verified Credential',
        sampleLabel: 'certificate track',
        demoNote: 'Prompt to Product 2026 · MLRITM',
        recipientLabel: 'Eligibility',
        recipientNote: 'Issued exclusively to verified present participants',
        status: { on: 'Verified', off: 'Draft' },
        statusDetail: {
          on: 'Embedded QR code verified via public ledger',
          off: 'Flip the switch to inspect verification perks',
        },
        hover: 'Inspect certificate sample',
        share: { idle: 'Copy verify link', done: 'Copied!', locked: 'Switch on to share' },
        tilt: { rest: 9, verified: 4, hover: 0 },
      }}
      credentials={[
        {
          title: 'Certificate of Participation',
          recipient: 'Prompt to Product 2026',
          accent: '#4285F4',
          icon: 'chart',
          skills: ['Verified Roll No', 'QR Ledger', 'Instant PDF'],
        },
        {
          title: 'FinTech & Inclusion Build',
          recipient: 'Present Participant · Verified',
          accent: '#EA4335',
          icon: 'pen',
          skills: ['AI Prototyping', 'Sprint Demo', 'Verified QR'],
        },
        {
          title: 'AgriTech & Sustainability',
          recipient: 'Present Participant · Verified',
          accent: '#34A853',
          icon: 'chart',
          skills: ['Live Evaluation', 'Team Build', 'Verified QR'],
        },
        {
          title: 'AI Agents & Automation',
          recipient: 'Present Participant · Verified',
          accent: '#4285F4',
          icon: 'type',
          skills: ['Gemini Workflows', 'Product MVP', 'Verified QR'],
        },
        {
          title: 'Smart Education Track',
          recipient: 'Present Participant · Verified',
          accent: '#FBBC05',
          icon: 'pen',
          skills: ['User Empathy', 'Working Prototype', 'Verified QR'],
        },
        {
          title: 'Logistics & Mobility Track',
          recipient: 'Present Participant · Verified',
          accent: '#34A853',
          icon: 'chart',
          skills: ['Route Optimization', 'Ship Ready', 'Verified QR'],
        },
      ]}
      statusBadge={{
        off: 'PROMPT TO PRODUCT',
        on: 'QR VERIFIED',
        tail: 'DEC 16 · MLRITM',
        stampTilt: -6,
        hint: 'Click to flip seal',
        back: {
          title: 'Verified Credentials',
          text: 'Every certificate includes a unique scannable QR code linked directly to our standalone verification portal.',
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
