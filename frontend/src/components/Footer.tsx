import type React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { Footer7, type Footer7Section } from '@/components/ui/footer-7';
import { DotMatrixBackground } from '@/components/ui/modern-login-signup';

export function Footer() {
  const scrollToSection = (id: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const sections: Footer7Section[] = [
    {
      title: 'Explore',
      links: [
        { name: 'Home', href: '#top', onClick: scrollToSection('top') },
        { name: 'Timeline', href: '#timeline-flow', onClick: scrollToSection('timeline-flow') },
        { name: 'Domains', href: '#tracks', onClick: scrollToSection('tracks') },
      ],
    },
    {
      title: 'Coordinators',
      links: [
        { name: 'Allenki Sai Rakesh · +91 90329 08217', href: 'tel:+919032908217' },
        { name: 'Patta SVS Abhinav · +91 70758 53225', href: 'tel:+917075853225' },
      ],
    },
    {
      title: 'Contact',
      links: [
        { name: 'prompttoproduct.16@gmail.com', href: 'mailto:prompttoproduct.16@gmail.com' },
        { name: '+91 90329 08217', href: 'tel:+919032908217' },
        { name: '+91 70758 53225', href: 'tel:+917075853225' },
      ],
    },
  ];

  return (
    <Footer7
      logo={{
        url: '#top',
        src: '/ptp-logo.jpg',
        alt: 'Prompt to Product',
        title: 'Prompt to Product',
      }}
      description="From ideas to real-world AI-powered solutions · Marri Laxman Reddy Institute of Technology and Management (MLRITM), Hyderabad."
      socialLinks={[
        {
          icon: <Mail className="size-4 text-[#EA4335]" />,
          href: 'mailto:prompttoproduct.16@gmail.com',
          label: 'Email Prompt to Product',
        },
        {
          icon: <Phone className="size-4 text-[#4285F4]" />,
          href: 'tel:+919032908217',
          label: 'Call Student Coordinator',
        },
        {
          icon: <MapPin className="size-4 text-[#34A853]" />,
          href: '#top',
          label: 'MLRITM, Hyderabad',
        },
      ]}
      sections={sections}
      copyright="© 2026 Prompt to Product. All rights reserved."
      legalLinks={[
        { name: 'MLRITM, Hyderabad', href: '#top' },
        { name: 'PROMPT. BUILD. INNOVATE.', href: '#top' },
      ]}
      backgroundSlot={
        <div className="pointer-events-none absolute inset-0 z-0">
          <DotMatrixBackground />
        </div>
      }
    />
  );
}
