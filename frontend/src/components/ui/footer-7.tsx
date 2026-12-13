import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';

export interface Footer7Section {
  title: string;
  links: Array<{
    name: string;
    href: string;
    onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
  }>;
}

export interface Footer7Props {
  logo?: {
    url: string;
    src: string;
    alt: string;
    title: string;
  };
  sections?: Footer7Section[];
  description?: string;
  socialLinks?: Array<{
    icon: React.ReactElement;
    href: string;
    label: string;
  }>;
  copyright?: string;
  legalLinks?: Array<{
    name: string;
    href: string;
  }>;
  backgroundSlot?: React.ReactNode;
  className?: string;
}

const defaultSections: Footer7Section[] = [
  {
    title: 'Product',
    links: [
      { name: 'Overview', href: '#' },
      { name: 'Pricing', href: '#' },
      { name: 'Marketplace', href: '#' },
      { name: 'Features', href: '#' },
    ],
  },
  {
    title: 'Company',
    links: [
      { name: 'About', href: '#' },
      { name: 'Team', href: '#' },
      { name: 'Blog', href: '#' },
      { name: 'Careers', href: '#' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { name: 'Help', href: '#' },
      { name: 'Sales', href: '#' },
      { name: 'Advertise', href: '#' },
      { name: 'Privacy', href: '#' },
    ],
  },
];

const defaultSocialLinks = [
  { icon: <Mail className="size-4" />, href: 'mailto:prompttoproduct.16@gmail.com', label: 'Email' },
  { icon: <Phone className="size-4" />, href: 'tel:+919032908217', label: 'Phone' },
  { icon: <MapPin className="size-4" />, href: '#top', label: 'Location' },
];

const defaultLegalLinks = [
  { name: 'Terms and Conditions', href: '#' },
  { name: 'Privacy Policy', href: '#' },
];

export const Footer7 = ({
  logo = {
    url: '#top',
    src: '/ptp-logo.jpg',
    alt: 'Prompt to Product',
    title: 'Prompt to Product',
  },
  sections = defaultSections,
  description = 'From ideas to real-world AI-powered solutions.',
  socialLinks = defaultSocialLinks,
  copyright = '© 2026 Prompt to Product. All rights reserved.',
  legalLinks = defaultLegalLinks,
  backgroundSlot,
  className = '',
}: Footer7Props) => {
  return (
    <footer
      className={`relative overflow-hidden border-t border-white/20 bg-black py-4 text-white sm:py-5 ${className}`}
    >
      {backgroundSlot}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-[1] bg-black/75 backdrop-blur-[1px]"
      />
      <div className="relative z-10 mx-auto max-w-6xl px-6 sm:px-10">
        <div className="flex w-full flex-col justify-between gap-4 lg:flex-row lg:items-start lg:text-left">
          <div className="flex w-full flex-col justify-between gap-2 lg:max-w-sm lg:items-start">
            {/* Logo */}
            <div className="flex items-center gap-2.5 lg:justify-start">
              <a href={logo.url} className="shrink-0">
                <img
                  src={logo.src}
                  alt={logo.alt}
                  title={logo.title}
                  className="h-9 w-9 rounded-full border border-white/25 bg-white p-0.5 object-contain"
                />
              </a>
              <h2 className="font-display text-lg font-bold tracking-tight text-white">
                {logo.title}
              </h2>
            </div>
            <p className="max-w-[95%] text-sm leading-relaxed text-[#ededed]">
              {description}
            </p>
            <ul className="flex items-center space-x-4 text-white">
              {socialLinks.map((social, idx) => (
                <li key={idx} className="font-medium transition hover:opacity-80">
                  <a href={social.href} aria-label={social.label}>
                    {social.icon}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex w-full flex-col gap-6 sm:flex-row sm:gap-12 lg:w-auto lg:gap-14">
            {sections.map((section, sectionIdx) => (
              <div key={sectionIdx} className="shrink-0">
                <h3 className="mb-1.5 text-sm font-bold tracking-wide text-white uppercase">
                  {section.title}
                </h3>
                <ul className="space-y-1 text-sm text-[#ededed]">
                  {section.links.map((link, linkIdx) => (
                    <li key={linkIdx} className="font-medium transition hover:text-white">
                      <a
                        href={link.href}
                        onClick={link.onClick}
                        className="whitespace-nowrap"
                      >
                        {link.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3.5 flex flex-col justify-between gap-2 border-t border-white/20 pt-3 text-xs font-medium text-[#ddd] md:flex-row md:items-center md:text-left">
          <p className="order-2 md:order-1">{copyright}</p>
          <ul className="order-1 flex flex-col gap-1.5 md:order-2 md:flex-row md:gap-5">
            {legalLinks.map((link, idx) => (
              <li key={idx} className="transition hover:text-white">
                <a href={link.href}>{link.name}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
};
