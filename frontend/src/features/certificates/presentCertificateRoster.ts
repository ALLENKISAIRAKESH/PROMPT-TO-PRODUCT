import { backupServerUrl, isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getMockDb } from '../../services/mockStore';
import type { TemplateField } from './types';

export interface PresentRosterFallbackEntry {
  rollNo: string;
  name: string;
  dept: string;
  teamNameFallback?: string;
}

/**
 * Exact union of participants present in EITHER:
 *  - Final_Present_List_153_PTP_2026.pdf (153 students)
 *  - Afternoon_Presentees_165_PTP_2026.pdf (165 students)
 * Total: 171 unique eligible roll numbers.
 */
export const OFFICIAL_PRESENT_ROSTER: PresentRosterFallbackEntry[] = [
  { rollNo: '247Y1A0202', name: 'AKULA AKSHAYA', dept: 'EEE (A)' },
  { rollNo: '247Y1A0205', name: 'Pothnak Deepshika', dept: 'EEE (A)' },
  { rollNo: '247Y1A0212', name: 'PURANAM SAHITHYA', dept: 'EEE (A)' },
  { rollNo: '247Y1A0213', name: 'DANDE SAI SIDDHI', dept: 'EEE (A)' },
  { rollNo: '247Y1A0401', name: 'Nelapatla Abhiram', dept: 'ECE (A)' },
  { rollNo: '247Y1A0402', name: 'Kasaboyina Aishwarya', dept: 'ECE (3A)' },
  { rollNo: '247Y1A0411', name: 'Chandu murishetti', dept: 'ECE (A)' },
  { rollNo: '247Y1A0419', name: 'Puriya Gayatri', dept: 'ECE (3A)' },
  { rollNo: '247Y1A0423', name: 'G. Maha Lakshmi', dept: 'ECE (3A)' },
  { rollNo: '247Y1A0432', name: 'Kimidi Rakesh', dept: 'ECE (A)' },
  { rollNo: '247Y1A0433', name: 'K Rimsy', dept: 'ECE (A)' },
  { rollNo: '247Y1A0446', name: 'M Siddu', dept: 'ECE (A)' },
  { rollNo: '247Y1A0450', name: 'G. Sri Laxmi', dept: 'ECE (3A)' },
  { rollNo: '247Y1A0451', name: 'M Swathika', dept: 'ECE (A)' },
  { rollNo: '247Y1A0453', name: 'Thota Thrisha', dept: 'ECE (A)' },
  { rollNo: '247Y1A0466', name: 'Sheik Arshia Ansari', dept: 'ECE (A)' },
  { rollNo: '247Y1A0468', name: 'Bunny', dept: 'ECE (A)' },
  { rollNo: '247Y1A0474', name: 'KALLEM JASMINE', dept: 'ECE (A)' },
  { rollNo: '247Y1A0488', name: 'V Raghavendra', dept: 'CSM (A)' },
  { rollNo: '247Y1A0599', name: 'SANDKATLAWAR SAIKIRAN', dept: 'CSE (B)' },
  { rollNo: '247Y1A05A0', name: 'SAI RAM', dept: 'CSE (B)' },
  { rollNo: '247Y1A05A1', name: 'Golkonda Sanjana', dept: 'CSE (B)' },
  { rollNo: '247Y1A05A2', name: 'SHAIK ASIF', dept: 'CSE (B)' },
  { rollNo: '247Y1A05A3', name: 'MOOTHA SIDDU', dept: 'CSE (B)' },
  { rollNo: '247Y1A05B0', name: 'E.Srujitha', dept: 'CSE (B)' },
  { rollNo: '247Y1A05B1', name: 'NIMMA REDDY SURYA TEJA REDDY', dept: 'CSE (B)' },
  { rollNo: '247Y1A05B3', name: 'Alishala Varsha', dept: 'CSE (B)' },
  { rollNo: '247Y1A05B4', name: 'Gouti Veena Sri', dept: 'CSE (B)' },
  { rollNo: '247Y1A05B8', name: 'Abhinav Sai Bitavaram', dept: 'CSE (B)' },
  { rollNo: '247Y1A05C4', name: 'Ashwini Sathpally', dept: 'CSE (B)' },
  { rollNo: '247Y1A05C8', name: 'Dhana Laxmi', dept: 'CSE (B)' },
  { rollNo: '247Y1A05D8', name: 'B.Kranthivardhan', dept: 'CSE (B)' },
  { rollNo: '247Y1A05E6', name: 'Manaswini', dept: 'CSE (B)' },
  { rollNo: '247Y1A05F2', name: 'Rajini', dept: 'CSE (Pace B)' },
  { rollNo: '247Y1A05F3', name: 'Kasarapu Rekha', dept: 'CSE (B)' },
  { rollNo: '247Y1A05F5', name: 'Samanvi', dept: 'CSE (Pace B)' },
  { rollNo: '247Y1A05F9', name: 'P.Shalini', dept: 'CSE (Pace B)' },
  { rollNo: '247Y1A05G7', name: 'GIRI THARUN', dept: 'CSE (B)' },
  { rollNo: '247Y1A05G8', name: 'Vasista.Mandapati', dept: 'CSE (Pace B)' },
  { rollNo: '247Y1A05H0', name: 'B.Varshith', dept: 'CSE (B)' },
  { rollNo: '247Y1A05H2', name: 'Vishnupriya', dept: 'CSS (Pace B)' },
  { rollNo: '247Y1A05H6', name: 'KARNATI AKASH REDDY', dept: 'CSE (B)' },
  { rollNo: '247Y1A05J2', name: 'Gudur Bhaskar Reddy', dept: 'CSE (B)' },
  { rollNo: '247Y1A05J6', name: 'Kiran Kumar B', dept: 'CSE (B)' },
  { rollNo: '247Y1A05K1', name: 'Lekha Ruthwik K', dept: 'CSE (D)' },
  { rollNo: '247Y1A05K4', name: 'Gurram Mani Chandra', dept: 'CSE (B)' },
  { rollNo: '247Y1A05K6', name: 'MANOJ KUMAR GIROD', dept: 'CSE (B)' },
  { rollNo: '247Y1A05K7', name: 'MD FAIZ', dept: 'CSE (B)' },
  { rollNo: '247Y1A05L1', name: 'NAVANEETH', dept: 'CSE (B)' },
  { rollNo: '247Y1A05L5', name: 'BODA RAVIKANTH', dept: 'CSE (B)' },
  { rollNo: '247Y1A05M0', name: 'Nama Sahith Kumar', dept: 'CSE (B)' },
  { rollNo: '247Y1A05M3', name: 'Ranga Sai praneeth', dept: 'CSE (B)' },
  { rollNo: '247Y1A05N1', name: 'V NAVANEETH RAM', dept: 'CSE (C)' },
  { rollNo: '247Y1A05N2', name: 'J SRISHANTH', dept: 'CSE (C)' },
  { rollNo: '247Y1A05N5', name: 'Shamirpet vaishnavi', dept: 'CSE (C)' },
  { rollNo: '247Y1A05N8', name: 'vilas', dept: 'CSE (C)' },
  { rollNo: '247Y1A05P0', name: 'Ramadurgam Vishnu Vardhan', dept: 'CSE (C)' },
  { rollNo: '247Y1A05P1', name: 'Yeshwanth Kommoji', dept: 'CSE (C)' },
  { rollNo: '247Y1A05P2', name: 'Zunaira Annam', dept: 'CSE (C)' },
  { rollNo: '247Y1A05Q0', name: 'Kummari Ashok', dept: 'CSE (C)' },
  { rollNo: '247Y1A05Q1', name: 'Bhargavi', dept: 'CSE (C)' },
  { rollNo: '247Y1A05Q2', name: 'G.chandana', dept: 'CSE (C)' },
  { rollNo: '247Y1A05Q3', name: 'charan reddy', dept: 'CSE (C)' },
  { rollNo: '247Y1A05Q7', name: 'Hari Krishna N', dept: 'CSE (C)' },
  { rollNo: '247Y1A05Q9', name: 'Hasini', dept: 'CSE (C)' },
  { rollNo: '247Y1A05R0', name: 'Hema sri', dept: 'CSE (C)' },
  { rollNo: '247Y1A05R1', name: 'Prudhvi Raj Isa', dept: 'CSE (C)' },
  { rollNo: '247Y1A05R6', name: 'Mahidhar Bingi', dept: 'CSE (C)' },
  { rollNo: '247Y1A05R7', name: 'Banoth Nandini', dept: 'CSE (C)' },
  { rollNo: '247Y1A05T0', name: 'T.Niharika', dept: 'CSE (C)' },
  { rollNo: '247Y1A05T3', name: 'Priya Darshini', dept: 'CSE (C)' },
  { rollNo: '247Y1A05T5', name: 'R.Rishitha', dept: 'CSE (C)' },
  { rollNo: '247Y1A05U0', name: 'Sanhith Reddy', dept: 'CSE (C)' },
  { rollNo: '247Y1A05U4', name: 'Nalla shiva charan', dept: 'CSE (C)' },
  { rollNo: '247Y1A05U5', name: 'Shravan Kumar Girmaji', dept: 'CSE (C)' },
  { rollNo: '247Y1A05U6', name: 'siddhi ozha', dept: 'CSE (C)' },
  { rollNo: '247Y1A05U7', name: 'Lavu Sri Chaitanya', dept: 'CSE (C)' },
  { rollNo: '247Y1A05V2', name: 'Syed jainap', dept: 'CSE (C)' },
  { rollNo: '247Y1A05V4', name: 'varshika reddy', dept: 'CSE (C)' },
  { rollNo: '247Y1A05V5', name: 'Varun Erabati', dept: 'CSE (C)' },
  { rollNo: '247Y1A6602', name: 'Abhilash Reddy Yeruva', dept: 'CSM (A)' },
  { rollNo: '247Y1A6603', name: 'THUMMA ABHINAYA SRI', dept: 'CSM (A)' },
  { rollNo: '247Y1A6604', name: 'gajjala advitha', dept: 'CSM (A)' },
  { rollNo: '247Y1A6612', name: 'KOPPISHETTY BHUMIKA SATYA', dept: 'CSM (A)' },
  { rollNo: '247Y1A6614', name: 'Tummari Hari Hara Nandan', dept: 'CSM (A)' },
  { rollNo: '247Y1A6615', name: 'HARI PRASAD', dept: 'CSM (A)' },
  { rollNo: '247Y1A6616', name: 'MADIREDDY HARINI', dept: 'CSM (A)' },
  { rollNo: '247Y1A6617', name: 'A Harshavardhan', dept: 'CSM (A)' },
  { rollNo: '247Y1A6623', name: 'B Karthik Kumar', dept: 'CSM (A)' },
  { rollNo: '247Y1A6624', name: 'C Kaushik Kumar', dept: 'CSM (A)' },
  { rollNo: '247Y1A6625', name: 'SAJJA KRISHNA PRANAV', dept: 'CSM (A)' },
  { rollNo: '247Y1A6629', name: 'G Manoj Kumar', dept: 'CSM (A)' },
  { rollNo: '247Y1A6633', name: 'M.Navya sree', dept: 'CSM (A)' },
  { rollNo: '247Y1A6636', name: 'KOTHAGOLLA PALLAVI', dept: 'CSM (A)' },
  { rollNo: '247Y1A6637', name: 'C.PAVITHRA', dept: 'CSM (A)' },
  { rollNo: '247Y1A6640', name: 'KARLA RAGHAVENDRA', dept: 'CSM (A)' },
  { rollNo: '247Y1A6643', name: 'KANTHETI RAHUL KRISHNA', dept: 'CSM (A)' },
  { rollNo: '247Y1A6644', name: 'Goutha Rohan', dept: 'CSM (A)' },
  { rollNo: '247Y1A6648', name: 'Tungana Sai Teja', dept: 'CSM (A)' },
  { rollNo: '247Y1A6651', name: 'R.Shashi Ram', dept: 'CSM (A)' },
  { rollNo: '247Y1A6657', name: 'PERUGOLLA SUVARNA', dept: 'CSM (A)' },
  { rollNo: '247Y1A6658', name: 'JOHN TINA FLORIP', dept: 'CSM (A)' },
  { rollNo: '247Y1A6664', name: 'K Yugendhar', dept: 'CSM (A)' },
  { rollNo: '247Y1A6671', name: 'K.Amrutha', dept: 'CSM (A)' },
  { rollNo: '247Y1A6677', name: 'Dhivia Deshbhratar', dept: 'CSM (A)' },
  { rollNo: '247Y1A6678', name: 'K Bala Sravya', dept: 'CSM (A)' },
  { rollNo: '247Y1A6679', name: 'M Dhanusri', dept: 'CSM (A)' },
  { rollNo: '247Y1A6683', name: 'Harshith Ushakoyala', dept: 'CSM (A)' },
  { rollNo: '247Y1A6685', name: 'J Jahnavi', dept: 'CSM (A)' },
  { rollNo: '247Y1A6688', name: 'Lohith Kumar Kale', dept: 'CSM (A)' },
  { rollNo: '247Y1A6704', name: 'B. Anu sri', dept: 'CSD (A)' },
  { rollNo: '247Y1A6705', name: 'P Ashritha', dept: 'CSD (A)' },
  { rollNo: '247Y1A6713', name: 'J Deekshitha', dept: 'CSD (A)' },
  { rollNo: '247Y1A6717', name: 'Ragula Hansika', dept: 'CSD (Pace-A)' },
  { rollNo: '247Y1A6719', name: 'MEDISHETTI HAVISH', dept: 'CSD (A)' },
  { rollNo: '247Y1A6723', name: 'GAJELLY JASON NOAH', dept: 'CSD (A)' },
  { rollNo: '247Y1A6729', name: 'P.Nandha Kumari', dept: 'CSD (A)' },
  { rollNo: '247Y1A6730', name: 'PAMBALLA NANDINI', dept: 'CSD (A)' },
  { rollNo: '247Y1A6732', name: 'CHERUKUPALLY NIKHIL', dept: 'CSD (A)' },
  { rollNo: '247Y1A6733', name: 'R Nishitha', dept: 'CSD (A)' },
  { rollNo: '247Y1A6740', name: 'N.pujith kalyanrao', dept: 'CSD (A)' },
  { rollNo: '247Y1A6742', name: 'SHAIK RAMEEZ', dept: 'CSD (A)' },
  { rollNo: '247Y1A6752', name: 'k.sathya sohan tej', dept: 'CSD (A)' },
  { rollNo: '247Y1A6754', name: 'K.sravya', dept: 'CSD (A)' },
  { rollNo: '247Y1A6759', name: 'Taran', dept: 'CSD', teamNameFallback: 'brainzyyy' },
  { rollNo: '247Y1A6764', name: 'K Yamini Sahiti', dept: 'CSD (A)' },
  { rollNo: '247Y1A6768', name: 'Potharaju Abhinaya', dept: 'CSD (A)' },
  { rollNo: '247Y1A6770', name: 'Akshaya N', dept: 'CSD (A)' },
  { rollNo: '247Y1A6773', name: 'BADDAM ASHWITH REDDY', dept: 'CSD (A)' },
  { rollNo: '247Y1A6779', name: 'Gudala Divya sri', dept: 'CSD (A)' },
  { rollNo: '247Y1A6781', name: 'CHIRRA HARSHA VARDHAN REDDY', dept: 'CSD (A)' },
  { rollNo: '247Y1A6783', name: 'Jasmitha', dept: 'CSD (A)' },
  { rollNo: '247Y1A6790', name: 'Meghana', dept: 'CSD (A)' },
  { rollNo: '247Y1A6792', name: 'Nikitha', dept: 'CSD (A)' },
  { rollNo: '247Y1A6793', name: 'VILASAGARAM NITHIN', dept: 'CSD (A)' },
  { rollNo: '247Y1A6799', name: 'Marri Rakshitha', dept: 'CSD (A)' },
  { rollNo: '247Y1A67A3', name: 'GAVINOLLA SAINATH REDDY', dept: 'CSD (A)' },
  { rollNo: '247Y1A67A7', name: 'Sravani', dept: 'CSD (A)' },
  { rollNo: '247Y1A67A8', name: 'Harini', dept: 'CSD (B)' },
  { rollNo: '247Y1A67B2', name: 'Chittavena Srinithya', dept: 'CSD (A)' },
  { rollNo: '247Y1A67B6', name: 'Kothakonda Teja Sree', dept: 'CSD (A)' },
  { rollNo: '247Y1A67C5', name: 'GADE VENU', dept: 'CSD (A)' },
  { rollNo: '247Y1A67E8', name: 'J. LAVAKUMAR', dept: 'CSD (A)' },
  { rollNo: '257Y1A05V3', name: 'Neeradi Hrushikesh', dept: 'CSE (E)' },
  { rollNo: '257Y1A05V6', name: 'Palati Vishnu Vardhan', dept: 'CSE (E)' },
  { rollNo: '257Y1A05W3', name: 'Karthik', dept: 'CSE (E)' },
  { rollNo: '257Y1A05W5', name: 'Shaurya Nair', dept: 'CSE (E)' },
  { rollNo: '257Y5A0209', name: 'P chatrapathi', dept: 'EEE (A)' },
  { rollNo: '257Y5A0210', name: 'Paramala saketh', dept: 'EEE (A)' },
  { rollNo: '257Y5A0211', name: 'S.Saikiran', dept: 'EEE (A)' },
  { rollNo: '257Y5A0501', name: 'Rakesh Budige', dept: 'CSE (C)' },
  { rollNo: '257Y5A0502', name: 'Chikati Niharika', dept: 'CSE (C)' },
  { rollNo: '257Y5A0503', name: 'E.Rohit', dept: 'CSE (C)' },
  { rollNo: '257Y5A0505', name: 'Kowlampeta Bhuvaneshwari', dept: 'CSE (C)' },
  { rollNo: '257Y5A0506', name: 'P.Shivasai', dept: 'CSE (C)' },
  { rollNo: '257Y5A0507', name: 'B.Rachana', dept: 'CSE (C)' },
  { rollNo: '257Y5A0510', name: 'Veeravalli Priya Harshitha', dept: 'CSE (C)' },
  { rollNo: '257Y5A0511', name: 'Votarikari Keerthi Prasanna', dept: 'CSE (C)' },
  { rollNo: '257Y5A0513', name: 'Praharshitha', dept: 'CSE (C)' },
  { rollNo: '257Y5A0515', name: 'E.Mohan Goud', dept: 'CSE (C)' },
  { rollNo: '257Y5A0517', name: 'SATHVIKA', dept: 'CSE (C)' },
  { rollNo: '257Y5A0519', name: 'Ayyori Rushikesh', dept: 'CSE (C)' },
  { rollNo: '257Y5A0520', name: 'Ch.Tejasri', dept: 'CSE (C)' },
  { rollNo: '257Y5A0522', name: 'Guduru Shivaram', dept: 'CSE (C)' },
  { rollNo: '257Y5A0523', name: 'Tharun', dept: 'CSE (C)' },
  { rollNo: '257Y5A0524', name: 'Vinay Siddam', dept: 'CSE (C)' },
  { rollNo: '257Y5A0525', name: 'Kantem Ruthik', dept: 'CSE (C)' },
  { rollNo: '257Y5A0526', name: 'Middela Akshith reddy', dept: 'CSE (C)' },
  { rollNo: '257Y5A0528', name: 'Sheeza Tasneem', dept: 'CSE (C)' },
  { rollNo: '257Y5A0529', name: 'RITHIKA', dept: 'CSE (C)' },
  { rollNo: '257Y5A0530', name: 'V SIRI', dept: 'CSE (C)' },
];

export const PRESENT_ROSTER_BY_ROLL = new Map(
  OFFICIAL_PRESENT_ROSTER.map((entry) => [entry.rollNo.toUpperCase(), entry]),
);

export function normalizeOfficialRoll(raw?: string | null): string {
  const clean = (raw ?? '').trim().toUpperCase();
  if (clean === '2471A6754') return '247Y1A6754';
  return clean;
}

export interface PresentTeamMember {
  participantId: string | null;
  name: string;
  rollNo: string;
  dept: string;
  isLeader: boolean;
  isEligiblePresent: boolean;
}

export interface PresentTeamGroup {
  teamId: string;
  teamCode: string;
  teamName: string;
  eligibleMembers: PresentTeamMember[];
  ineligibleMembers: PresentTeamMember[];
}

export interface CertificatePortalConfig {
  enabledTeamCodes: string[];
  templateId: string | null;
  issueDate: string;
  eventName: string;
  category: string;
}

const DEFAULT_PORTAL_CONFIG: CertificatePortalConfig = {
  enabledTeamCodes: [],
  templateId: null,
  issueDate: 'Dec 16, 2026',
  eventName: 'Prompt to Product',
  category: 'Participation',
};

interface RawTeamRow {
  id: string;
  name: string;
  code: string;
  leader_id: string | null;
}

interface RawParticipantRow {
  id: string;
  name: string;
  roll_no: string;
  branch?: string | null;
  section?: string | null;
  role?: string | null;
}

interface RawTeamMemberRow {
  team_id: string;
  participant_id: string;
  role: string;
}

export function buildPresentTeamsFromRows(
  teams: RawTeamRow[],
  participants: RawParticipantRow[],
  teamMembers: RawTeamMemberRow[],
): PresentTeamGroup[] {
  const partById = new Map(participants.map((p) => [p.id, p]));
  const groups: PresentTeamGroup[] = [];
  const seenRollsInTeams = new Set<string>();

  for (const team of teams) {
    const tms = teamMembers.filter((tm) => tm.team_id === team.id);
    const eligibleMembers: PresentTeamMember[] = [];
    const ineligibleMembers: PresentTeamMember[] = [];
    const seenRollInThisTeam = new Set<string>();

    const sortedTms = [...tms].sort((a, b) => {
      const aLead = a.participant_id === team.leader_id || a.role === 'leader' ? 0 : 1;
      const bLead = b.participant_id === team.leader_id || b.role === 'leader' ? 0 : 1;
      return aLead - bLead;
    });

    for (const tm of sortedTms) {
      const p = partById.get(tm.participant_id);
      if (!p) continue;
      const normRoll = normalizeOfficialRoll(p.roll_no);
      if (!normRoll || normRoll === '.' || normRoll === '..') continue;
      if (seenRollInThisTeam.has(normRoll)) continue;
      seenRollInThisTeam.add(normRoll);
      seenRollsInTeams.add(normRoll);

      const official = PRESENT_ROSTER_BY_ROLL.get(normRoll);
      const isLeader = p.id === team.leader_id || tm.role === 'leader';
      const dept =
        official?.dept ||
        [p.branch || '', p.section ? `(${p.section})` : ''].filter(Boolean).join(' ') ||
        '-';
      const entry: PresentTeamMember = {
        participantId: p.id,
        name: p.name?.trim() || official?.name || normRoll,
        rollNo: normRoll,
        dept,
        isLeader,
        isEligiblePresent: Boolean(official),
      };
      if (official) {
        eligibleMembers.push(entry);
      } else {
        ineligibleMembers.push(entry);
      }
    }

    // Include fallback members from official sheets whose teamNameFallback matches (e.g. Taran 247Y1A6759 in brainzyyy)
    for (const fallback of OFFICIAL_PRESENT_ROSTER) {
      if (
        fallback.teamNameFallback &&
        fallback.teamNameFallback.toLowerCase() === team.name.trim().toLowerCase() &&
        !seenRollInThisTeam.has(fallback.rollNo)
      ) {
        seenRollInThisTeam.add(fallback.rollNo);
        seenRollsInTeams.add(fallback.rollNo);
        eligibleMembers.push({
          participantId: null,
          name: fallback.name,
          rollNo: fallback.rollNo,
          dept: fallback.dept,
          isLeader: false,
          isEligiblePresent: true,
        });
      }
    }

    if (eligibleMembers.length > 0) {
      groups.push({
        teamId: team.id,
        teamCode: team.code.toUpperCase(),
        teamName: team.name,
        eligibleMembers,
        ineligibleMembers,
      });
    }
  }

  groups.sort((a, b) => a.teamName.toLowerCase().localeCompare(b.teamName.toLowerCase()));
  return groups;
}

export async function fetchCertificatePortalConfig(): Promise<CertificatePortalConfig> {
  try {
    const res = await fetch(`${backupServerUrl}/api/certificates/portal-config`);
    if (res.ok) {
      const json = (await res.json()) as { ok?: boolean; config?: CertificatePortalConfig };
      if (json.ok && json.config) return json.config;
    }
  } catch {
    // Fall back to direct Supabase read
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase
      .from('ptp_verification_settings')
      .select('published_config')
      .eq('event_id', 'PTP-2026-CERT-PORTAL')
      .maybeSingle();
    if (!error && data?.published_config) {
      return {
        ...DEFAULT_PORTAL_CONFIG,
        ...(data.published_config as Partial<CertificatePortalConfig>),
      };
    }
  }

  try {
    const raw = localStorage.getItem('ptp_cert_portal_config_v1');
    if (raw) return { ...DEFAULT_PORTAL_CONFIG, ...(JSON.parse(raw) as Partial<CertificatePortalConfig>) };
  } catch {
    // ignore
  }
  return DEFAULT_PORTAL_CONFIG;
}

export async function saveCertificatePortalConfig(
  config: CertificatePortalConfig,
): Promise<CertificatePortalConfig> {
  try {
    localStorage.setItem('ptp_cert_portal_config_v1', JSON.stringify(config));
  } catch {
    // ignore
  }

  try {
    const res = await fetch(`${backupServerUrl}/api/certificates/portal-config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config),
    });
    if (res.ok) {
      const json = (await res.json()) as { ok?: boolean; config?: CertificatePortalConfig };
      if (json.config) return json.config;
    }
  } catch {
    // ignore network error and fallback to Supabase direct if admin session active
  }

  if (isSupabaseConfigured && supabase) {
    await supabase.from('ptp_verification_settings').upsert(
      {
        event_id: 'PTP-2026-CERT-PORTAL',
        version: 1,
        published_config: config,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'event_id' },
    );
  }

  return config;
}

export async function fetchPresentTeamsRoster(): Promise<PresentTeamGroup[]> {
  try {
    const res = await fetch(`${backupServerUrl}/api/certificates/portal-teams`);
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        teams?: RawTeamRow[];
        participants?: RawParticipantRow[];
        teamMembers?: RawTeamMemberRow[];
      };
      if (json.ok && Array.isArray(json.teams) && json.teams.length > 0) {
        return buildPresentTeamsFromRows(
          json.teams,
          json.participants ?? [],
          json.teamMembers ?? [],
        );
      }
    }
  } catch {
    // fall through
  }

  if (isSupabaseConfigured && supabase) {
    const [teamsRes, partsRes, tmsRes] = await Promise.all([
      supabase.from('teams').select('id, name, code, leader_id'),
      supabase.from('participants').select('id, name, roll_no, branch, section, role'),
      supabase.from('team_members').select('team_id, participant_id, role'),
    ]);
    if (!teamsRes.error && teamsRes.data && teamsRes.data.length > 0) {
      return buildPresentTeamsFromRows(
        teamsRes.data as RawTeamRow[],
        (partsRes.data ?? []) as RawParticipantRow[],
        (tmsRes.data ?? []) as RawTeamMemberRow[],
      );
    }
  }

  const db = getMockDb();
  return buildPresentTeamsFromRows(
    db.teams as unknown as RawTeamRow[],
    db.participants as unknown as RawParticipantRow[],
    db.team_members as unknown as RawTeamMemberRow[],
  );
}

export async function fetchTemplateAsset(templateId?: string | null): Promise<{
  template: {
    id: string;
    name: string;
    category: string;
    mime_type: 'image/png' | 'image/jpeg' | 'application/pdf';
    layout_json: TemplateField[];
  };
  bytes: Uint8Array;
}> {
  const qs = templateId ? `?id=${encodeURIComponent(templateId)}` : '';
  const res = await fetch(`${backupServerUrl}/api/certificates/template-asset${qs}`);
  const json = (await res.json()) as {
    ok?: boolean;
    error?: string;
    template?: {
      id: string;
      name: string;
      category: string;
      mime_type: 'image/png' | 'image/jpeg' | 'application/pdf';
      layout_json: TemplateField[];
    };
    base64Bytes?: string;
  };
  if (!res.ok || !json.ok || !json.template || !json.base64Bytes) {
    throw new Error(json.error || 'Certificate template is not available yet.');
  }
  const binary = atob(json.base64Bytes);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return { template: json.template, bytes };
}

export async function recordIssuedCertificate(params: {
  participantId: string | null;
  templateId: string;
  publicId: string;
  snapshotJson: Record<string, string>;
}): Promise<string> {
  try {
    const res = await fetch(`${backupServerUrl}/api/certificates/issue-record`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    if (res.ok) {
      const json = (await res.json()) as { publicId?: string };
      if (json.publicId) return json.publicId;
    }
  } catch {
    // non-blocking
  }
  return params.publicId;
}
