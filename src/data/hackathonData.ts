import type { HackerApplication, ProblemStatement, TeamDetails } from '../types/auth';

export interface Track {
  id: string;
  title: string;
  tag: string;
  description: string;
  prize: string;
  accent: string;
}

export interface ScheduleItem {
  time: string;
  title: string;
  location: string;
  type: 'ceremony' | 'workshop' | 'hacking' | 'food';
}

export interface ScheduleDay {
  day: string;
  date: string;
  items: ScheduleItem[];
}

export interface FaqItem {
  question: string;
  answer: string;
}

export const MIN_TEAM_SIZE = 4;
export const MAX_TEAM_SIZE = 5;

export const EVENT_INFO = {
  name: 'Prompt to Product',
  tagline: 'Anybody Can Code.',
  dates: 'December 16, 2026',
  location: '10:00 AM – 4:00 PM · Prompt to Product',
  prizePool: 'Certificates & Recognition',
  targetDateIso: '2026-12-16T10:00:00',
};

export const STATS = [
  { label: 'Prize Pool', value: '$50K+' },
  { label: 'Hackers', value: '600+' },
  { label: 'Hours of Building', value: '48' },
  { label: 'Mentors & Judges', value: '40+' },
];

export const TRACKS: Track[] = [
  {
    id: 'fintech-inclusion',
    title: 'FinTech & Financial Inclusion',
    tag: 'Domain 01',
    description:
      'Irregular-income management, multilingual financial literacy, transparent loan comparisons, and emergency resilience.',
    prize: '4 Defined + 1 Open',
    accent: 'from-cyan-400 to-blue-500',
  },
  {
    id: 'healthtech-wellness',
    title: 'HealthTech & Personal Wellness',
    tag: 'Domain 02',
    description:
      'Accessible personal wellness, preventive health guidance, care coordination, and patient-first digital tools.',
    prize: '4 Defined + 1 Open',
    accent: 'from-rose-400 to-red-500',
  },
  {
    id: 'agritech-sustainability',
    title: 'AgriTech & Sustainable Agriculture',
    tag: 'Domain 03',
    description:
      'Smart farming intelligence, crop & resource optimization, and sustainable agricultural workflows.',
    prize: '3 Defined + 1 Open',
    accent: 'from-emerald-400 to-teal-500',
  },
  {
    id: 'ai-agents-automation',
    title: 'AI Agents & Intelligent Automation',
    tag: 'Domain 04',
    description:
      'Design intelligent copilots, multimodal tools, and agentic workflows powered by Google AI Studio.',
    prize: '4 Defined + 1 Open',
    accent: 'from-blue-400 to-indigo-500',
  },
  {
    id: 'smart-education',
    title: 'Smart Education & Knowledge Intelligence',
    tag: 'Domain 05',
    description:
      'Interactive learning platforms, adaptive assessments, and intelligent knowledge discovery.',
    prize: '3 Defined + 1 Open',
    accent: 'from-amber-400 to-orange-500',
  },
  {
    id: 'logistics-supply-chain',
    title: 'Logistics & Supply Chain Intelligence',
    tag: 'Domain 06',
    description:
      'Disaster relief allocation, reverse logistics, inventory visibility, and coordination workflows.',
    prize: '5 Defined + 1 Open',
    accent: 'from-violet-400 to-fuchsia-500',
  },
];

export const SCHEDULE: ScheduleDay[] = [
  {
    day: 'Day 1',
    date: 'Fri, Oct 16',
    items: [
      { time: '5:00 PM', title: 'Check-in & Swag Pickup', location: 'Main Atrium', type: 'ceremony' },
      { time: '6:30 PM', title: 'Opening Ceremony & Keynote', location: 'Auditorium A', type: 'ceremony' },
      { time: '7:30 PM', title: 'Team Formation Mixer & Dinner', location: 'Commons Hall', type: 'food' },
      { time: '8:30 PM', title: 'Hacking Officially Begins', location: 'All Floors', type: 'hacking' },
    ],
  },
  {
    day: 'Day 2',
    date: 'Sat, Oct 17',
    items: [
      { time: '9:00 AM', title: 'Breakfast & Mentor Office Hours', location: 'Commons Hall', type: 'food' },
      { time: '11:00 AM', title: 'Workshop: Rapid AI Prototyping', location: 'Room 204', type: 'workshop' },
      { time: '2:00 PM', title: 'Workshop: Pitching Your MVP', location: 'Room 204', type: 'workshop' },
      { time: '11:59 PM', title: 'Midnight Snacks & Hardware Lab', location: 'Maker Space', type: 'food' },
    ],
  },
  {
    day: 'Day 3',
    date: 'Sun, Oct 18',
    items: [
      { time: '9:00 AM', title: 'Project Submissions Due', location: 'Devpost Portal', type: 'hacking' },
      { time: '10:30 AM', title: 'Expo & Live Judging', location: 'Main Expo Floor', type: 'ceremony' },
      { time: '2:00 PM', title: 'Top 8 Finalist Demos', location: 'Auditorium A', type: 'ceremony' },
      { time: '4:00 PM', title: 'Awards & Closing Ceremony', location: 'Auditorium A', type: 'ceremony' },
    ],
  },
];

export const FAQS: FaqItem[] = [
  {
    question: 'Who can participate in HackSphere 2026?',
    answer:
      'Any university student, recent graduate, designer, or developer aged 18+ can join—whether you are attending your first hackathon or your tenth.',
  },
  {
    question: 'How big can teams be, and what if I do not have one?',
    answer:
      'Teams must have 4 to 5 members. Only the Team Leader registers and manages the team roster, problem statement, and project submission from the dashboard.',
  },
  {
    question: 'Does it cost anything to attend?',
    answer:
      'Admission is completely free for accepted hackers, including meals, workspace access, API credits, and event swag.',
  },
  {
    question: 'Can we start building before the event?',
    answer:
      'All project code and designs must be created during the 48-hour hacking window. You are welcome to brainstorm ideas and review public APIs beforehand.',
  },
];

export const INITIAL_APPLICATIONS: HackerApplication[] = [
  {
    id: 'app-100',
    name: 'Alex Rivera',
    email: 'hacker@hacksphere.dev',
    branch: 'CSE',
    section: 'A',
    rollNo: '22CS100',
    mobileNumber: '9876500000',
    trackId: 'ai-agents',
    status: 'approved',
    submittedAt: 'Oct 1, 2026',
  },
  {
    id: 'app-101',
    name: 'Maya Lin',
    email: 'maya.lin@stanford.edu',
    branch: 'CSE',
    section: 'A',
    rollNo: '22CS104',
    mobileNumber: '9876501010',
    trackId: 'ai-agents',
    status: 'approved',
    submittedAt: 'Oct 1, 2026',
  },
  {
    id: 'app-102',
    name: 'Jordan Patel',
    email: 'jpatel@mit.edu',
    branch: 'ECE',
    section: 'B',
    rollNo: '22EC042',
    mobileNumber: '9876502020',
    trackId: 'climate-tech',
    status: 'pending',
    submittedAt: 'Oct 2, 2026',
  },
  {
    id: 'app-103',
    name: 'Elena Gomez',
    email: 'elena.g@berkeley.edu',
    branch: 'IT',
    section: 'A',
    rollNo: '22IT019',
    mobileNumber: '9876503030',
    trackId: 'fintech-web3',
    status: 'waitlisted',
    submittedAt: 'Oct 3, 2026',
  },
  {
    id: 'app-104',
    name: 'Rohan Verma',
    email: 'rohan.verma@college.edu',
    branch: 'CSE',
    section: 'A',
    rollNo: '22CS118',
    mobileNumber: '9876504040',
    trackId: 'ai-agents',
    status: 'approved',
    submittedAt: 'Oct 4, 2026',
  },
  {
    id: 'app-105',
    name: 'Priya Sharma',
    email: 'priya.sharma@college.edu',
    branch: 'CSE',
    section: 'B',
    rollNo: '22CS088',
    mobileNumber: '9876505050',
    trackId: 'social-impact',
    status: 'approved',
    submittedAt: 'Oct 4, 2026',
  },
  {
    id: 'app-106',
    name: 'Ananya Reddy',
    email: 'ananya@college.edu',
    branch: 'CSE',
    section: 'A',
    rollNo: '22CS201',
    mobileNumber: '9876511111',
    status: 'approved',
    submittedAt: 'Oct 5, 2026',
  },
  {
    id: 'app-107',
    name: 'Kiran Kumar',
    email: 'kiran@college.edu',
    branch: 'CSE',
    section: 'A',
    rollNo: '22CS202',
    mobileNumber: '9876522222',
    status: 'approved',
    submittedAt: 'Oct 5, 2026',
  },
  {
    id: 'app-108',
    name: 'Vikram Singh',
    email: 'vikram@college.edu',
    branch: 'ECE',
    section: 'A',
    rollNo: '22EC203',
    mobileNumber: '9876533333',
    status: 'approved',
    submittedAt: 'Oct 5, 2026',
  },
  {
    id: 'app-109',
    name: 'Sneha Nair',
    email: 'sneha@college.edu',
    branch: 'IT',
    section: 'B',
    rollNo: '22IT204',
    mobileNumber: '9876544444',
    status: 'approved',
    submittedAt: 'Oct 5, 2026',
  },
];

export const INITIAL_TEAMS: TeamDetails[] = [
  {
    teamName: 'ByteBuilders',
    teamCode: 'HS-1042',
    leadEmail: 'maya.lin@stanford.edu',
    isFormed: true,
    problemStatementId: 'ps-01',
    members: [
      {
        id: 'mem-101',
        name: 'Maya Lin',
        email: 'maya.lin@stanford.edu',
        rollNo: '22CS104',
        branchSection: 'CSE - Sec A',
        role: 'Team Lead',
      },
      {
        id: 'mem-102',
        name: 'Rohan Verma',
        email: 'rohan.verma@college.edu',
        rollNo: '22CS118',
        branchSection: 'CSE - Sec A',
        role: 'Backend',
      },
    ],
  },
  {
    teamName: 'EcoPulse',
    teamCode: 'HS-2088',
    leadEmail: 'jpatel@mit.edu',
    isFormed: true,
    members: [
      {
        id: 'mem-201',
        name: 'Jordan Patel',
        email: 'jpatel@mit.edu',
        rollNo: '22EC042',
        branchSection: 'ECE - Sec B',
        role: 'Team Lead',
      },
    ],
  },
  {
    teamName: 'QuantumCrew',
    teamCode: 'HS-3150',
    leadEmail: 'elena.g@berkeley.edu',
    isFormed: true,
    problemStatementId: 'ps-03',
    members: [
      {
        id: 'mem-301',
        name: 'Elena Gomez',
        email: 'elena.g@berkeley.edu',
        rollNo: '22IT019',
        branchSection: 'IT - Sec A',
        role: 'Team Lead',
      },
      {
        id: 'mem-302',
        name: 'Priya Sharma',
        email: 'priya.sharma@college.edu',
        rollNo: '22CS088',
        branchSection: 'CSE - Sec B',
        role: 'UI / UX',
      },
    ],
  },
];

export const PROBLEM_STATEMENTS: ProblemStatement[] = [
  {
    id: 'ps-01',
    code: 'PS-01',
    title: 'Autonomous Campus Helpdesk & Routing Agent',
    domain: 'AI & Automation',
    difficulty: 'Intermediate',
    description:
      'Build an AI assistant that triages student queries across academics, hostel maintenance, and exam schedules, routing unresolved tickets to the right department with context.',
    deliverable: 'Web chat interface + ticket routing dashboard with live escalation logs.',
    maxTeams: 3,
  },
  {
    id: 'ps-02',
    code: 'PS-02',
    title: 'Smart Microgrid Energy Load Predictor',
    domain: 'Sustainability',
    difficulty: 'Advanced',
    description:
      'Create a forecasting and anomaly-detection dashboard that predicts peak power demand across campus labs and optimizes solar + battery usage schedules.',
    deliverable: 'Interactive load forecast visualizer with automated peak-shaving alerts.',
    maxTeams: 3,
  },
  {
    id: 'ps-03',
    code: 'PS-03',
    title: 'Real-Time UPI & Micro-Payment Scam Detector',
    domain: 'FinTech & Security',
    difficulty: 'Intermediate',
    description:
      'Design a lightweight risk-scoring system that detects spoofed QR codes, phishing payment links, and suspicious transaction patterns before users confirm payment.',
    deliverable: 'Verification portal/browser tool with risk score breakdown.',
    maxTeams: 2,
  },
  {
    id: 'ps-04',
    code: 'PS-04',
    title: 'Multilingual Voice Triage for Rural Clinics',
    domain: 'Health & Accessibility',
    difficulty: 'Advanced',
    description:
      'Build an accessible voice-first symptom intake tool that captures patient complaints in regional languages and generates structured summaries for doctors.',
    deliverable: 'Voice/text intake app with structured clinical summary view.',
    maxTeams: 3,
  },
  {
    id: 'ps-05',
    code: 'PS-05',
    title: 'Zero-Trust Student Credential & Certificate Verifier',
    domain: 'FinTech & Security',
    difficulty: 'Beginner',
    description:
      'Develop a tamper-evident verification system allowing recruiters and clubs to instantly verify hackathons, internships, and academic certificates via QR or ID.',
    deliverable: 'Issuer portal + public instant verification page.',
    maxTeams: 3,
  },
  {
    id: 'ps-06',
    code: 'PS-06',
    title: 'Adaptive Peer Study & Lab Skill Matcher',
    domain: 'AI & Automation',
    difficulty: 'Beginner',
    description:
      'Create a skill-gap analyzer that pairs students with complementary strengths for lab projects and generates personalized 7-day practice roadmaps.',
    deliverable: 'Skill assessment UI + peer matching & roadmap tracker.',
    maxTeams: 3,
  },
];

