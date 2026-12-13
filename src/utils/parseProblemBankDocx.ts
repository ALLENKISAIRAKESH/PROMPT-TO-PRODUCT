import JSZip from 'jszip';

export interface ParsedProblemStatement {
  code: string;
  title: string;
  domain: string;
  description: string;
  max_teams: number;
  is_published: boolean;
}

const DOMAIN_RE = /^DOMAIN\s+\d+\s*[—–-]\s*(.+)$/i;
const PS_RE = /^(PS-[A-Z0-9-]+)\s*[—–-]\s*(.+)$/i;

function toTitleCaseDomain(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .replace(/\bAi\b/g, 'AI')
    .replace(/\bFintech\b/gi, 'FinTech')
    .replace(/\bHealthtech\b/gi, 'HealthTech')
    .replace(/\bAgritech\b/gi, 'AgriTech');
}

const SECTION_HEADERS = new Set([
  'problem statement',
  'what participants are asked to build',
  'core features',
  'optional innovations',
  'preparation before the event',
  'constraints',
  'open-innovation challenge',
  'core expectations',
]);

function formatBodyLines(rawLines: string[]): string {
  const out: string[] = [];
  let inList = false;

  for (const line of rawLines) {
    const lower = line.toLowerCase();
    if (SECTION_HEADERS.has(lower)) {
      if (lower === 'what participants are asked to build') {
        inList = false;
        continue;
      }
      if (out.length > 0) out.push('');
      out.push(`${line}:`);
      inList = lower === 'core features' || lower === 'optional innovations' || lower === 'core expectations';
      continue;
    }
    if (lower.startsWith('develop a functional software product addressing')) {
      continue;
    }
    out.push(inList ? `• ${line}` : line);
  }
  return out.join('\n').trim();
}

export function parseProblemLines(lines: string[], defaultMaxTeams = 5): ParsedProblemStatement[] {
  const results: ParsedProblemStatement[] = [];
  let currentDomain = 'General';
  let current: { code: string; title: string; domain: string; bodyLines: string[] } | null = null;

  const flush = () => {
    if (!current) return;
    const description = formatBodyLines(current.bodyLines) || current.title;
    results.push({
      code: current.code.toUpperCase(),
      title: current.title,
      domain: current.domain,
      description: description.slice(0, 2500),
      max_teams: defaultMaxTeams,
      is_published: true,
    });
    current = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^Common participant guidelines$/i.test(line)) {
      flush();
      break;
    }

    const domainMatch = line.match(DOMAIN_RE);
    if (domainMatch) {
      currentDomain = toTitleCaseDomain(domainMatch[1]);
      continue;
    }

    const psMatch = line.match(PS_RE);
    if (psMatch) {
      flush();
      current = {
        code: psMatch[1].trim(),
        title: psMatch[2].trim(),
        domain: currentDomain,
        bodyLines: [],
      };
      continue;
    }

    if (current) {
      current.bodyLines.push(line);
    }
  }

  flush();
  return results;
}

export async function parseProblemBankFile(file: File): Promise<ParsedProblemStatement[]> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.txt') || lower.endsWith('.md')) {
    const text = await file.text();
    return parseProblemLines(text.split(/\r?\n/));
  }

  if (!lower.endsWith('.docx')) {
    throw new Error('Unsupported file type. Please upload a .docx or .txt problem bank file.');
  }

  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error('Invalid .docx file (word/document.xml missing).');
  }

  const xmlText = await docEntry.async('text');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');
  const paragraphs = Array.from(xmlDoc.getElementsByTagName('w:p'));
  const lines = paragraphs
    .map((p) =>
      Array.from(p.getElementsByTagName('w:t'))
        .map((t) => t.textContent ?? '')
        .join('')
        .trim(),
    )
    .filter(Boolean);

  return parseProblemLines(lines);
}
