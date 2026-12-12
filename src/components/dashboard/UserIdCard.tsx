import { Download, ShieldCheck, Users } from 'lucide-react';
import { useState } from 'react';
import { QrCodeSvg } from '@/components/QrCodeSvg';
import { ProfileAvatar } from '@/components/ui/ProfileAvatar';
import { useAvatar } from '@/context/AvatarContext';
import { getAvatarPreset } from '@/data/avatars';
import { EVENT_INFO } from '../../data/hackathonData';
import type { HackerApplication, TeamDetails } from '../../types/auth';

interface UserIdCardProps {
  application: HackerApplication;
  team: TeamDetails | null;
}

function buildQrCells(seedText: string): boolean[] {
  const size = 7;
  const cells: boolean[] = [];
  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let row = 0; row < size; row += 1) {
    for (let col = 0; col < size; col += 1) {
      const isCornerMarker =
        (row < 2 && col < 2) || (row < 2 && col >= size - 2) || (row >= size - 2 && col < 2);
      if (isCornerMarker) {
        cells.push(true);
      } else {
        const bit = ((hash >> ((row * size + col) % 24)) ^ (row * 7 + col * 13)) & 1;
        cells.push(bit === 1);
      }
    }
  }
  return cells;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

async function exportCardToPng({
  svg,
  width,
  height,
  filename,
  teamPhoto,
}: {
  svg: string;
  width: number;
  height: number;
  filename: string;
  teamPhoto: string | null;
}) {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);
  try {
    const baseImg = await loadImage(svgUrl);
    ctx.drawImage(baseImg, 0, 0, width, height);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }

  if (teamPhoto) {
    try {
      const photoImg = await loadImage(teamPhoto);
      const boxX = 272;
      const boxY = 116;
      const boxW = 120;
      const boxH = 76;
      const imgRatio = photoImg.width / photoImg.height;
      const boxRatio = boxW / boxH;

      let drawW = boxW;
      let drawH = boxH;
      let offsetX = boxX;
      let offsetY = boxY;

      if (imgRatio > boxRatio) {
        drawW = boxH * imgRatio;
        offsetX = boxX - (drawW - boxW) / 2;
      } else {
        drawH = boxW / imgRatio;
        offsetY = boxY - (drawH - boxH) / 2;
      }

      ctx.save();
      drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 10);
      ctx.clip();
      ctx.drawImage(photoImg, offsetX, offsetY, drawW, drawH);
      ctx.restore();

      ctx.save();
      drawRoundedRectPath(ctx, boxX, boxY, boxW, boxH, 10);
      ctx.strokeStyle = '#333333';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    } catch {
      // Keep the SVG fallback frame if custom photo cannot be drawn
    }
  }

  const triggerDownload = (href: string) => {
    const link = document.createElement('a');
    link.href = href;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  await new Promise<void>((resolve) => {
    canvas.toBlob((pngBlob) => {
      if (pngBlob) {
        const pngUrl = URL.createObjectURL(pngBlob);
        triggerDownload(pngUrl);
        URL.revokeObjectURL(pngUrl);
      } else {
        triggerDownload(canvas.toDataURL('image/png'));
      }
      resolve();
    }, 'image/png');
  });
}

export function UserIdCard({ application, team }: UserIdCardProps) {
  const { getUserAvatarId } = useAvatar();
  const [isDownloading, setIsDownloading] = useState(false);
  const teamPhoto = team?.teamPhoto ?? null;

  const avatarId = getUserAvatarId(application.email, application.name);
  const avatarPreset = getAvatarPreset(avatarId, application.email || application.name);
  const passCode = `HS-2026-${(application.rollNo || application.id.slice(-4)).toUpperCase()}`;
  const displayCode = team ? team.teamCode : passCode;
  const branchSec = [application.branch, application.section ? `Sec ${application.section}` : '']
    .filter(Boolean)
    .join(' · ');
  const qrSeed = team ? `${team.teamCode}-${team.teamName}` : `${passCode}-${application.email}`;
  const qrCells = buildQrCells(qrSeed);

  const handleDownloadCard = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const qrSvgRects = qrCells
        .map((filled, idx) => {
          if (!filled) return '';
          const row = Math.floor(idx / 7);
          const col = idx % 7;
          return `<rect x="${322 + col * 9}" y="${488 + row * 9}" width="7" height="7" rx="1" fill="#000000"/>`;
        })
        .join('');

      if (team) {
        const memberLines = team.members
          .slice(0, 5)
          .map((m, idx) => {
            const y = 262 + idx * 36;
            return `
              <circle cx="44" cy="${y - 4}" r="6" fill="#222222" stroke="#444444"/>
              <text x="58" y="${y}" fill="#ffffff" font-family="Arial, sans-serif" font-size="13" font-weight="bold">${escapeXml(m.name)}</text>
              <text x="380" y="${y}" fill="#aaaaaa" font-family="monospace" font-size="11" text-anchor="end">${escapeXml(m.rollNo || 'N/A')}</text>
            `;
          })
          .join('');

        const avatarGroupSvg = team.members
          .slice(0, 5)
          .map((m, idx) => {
            const mAvatarId = getUserAvatarId(m.email, m.name);
            const mPreset = getAvatarPreset(mAvatarId, m.email || m.name);
            const x = 282 + idx * 16;
            return `
              <clipPath id="teamMemClip${idx}"><circle cx="${x + 15}" cy="154" r="15"/></clipPath>
              <g clip-path="url(#teamMemClip${idx})">
                <svg x="${x}" y="139" width="30" height="30" viewBox="0 0 64 64">${mPreset.svgInner}</svg>
              </g>
              <circle cx="${x + 15}" cy="154" r="15" fill="none" stroke="#0a0a0a" stroke-width="2"/>
            `;
          })
          .join('');

        const teamPhotoFrameSvg = `<rect x="272" y="116" width="120" height="76" rx="10" fill="#121212" stroke="#2a2a2a"/>${
          teamPhoto ? '' : avatarGroupSvg
        }`;

        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="590" viewBox="0 0 420 590">
  <rect width="420" height="590" rx="20" fill="#0a0a0a" stroke="#333333" stroke-width="2"/>
  <rect x="170" y="18" width="80" height="10" rx="5" fill="#222222"/>
  <circle cx="52" cy="64" r="20" fill="#111111" stroke="#333333"/>
  <text x="52" y="69" fill="#ffffff" font-family="Arial, sans-serif" font-size="13" font-weight="bold" text-anchor="middle">HS</text>
  <text x="84" y="60" fill="#ffffff" font-family="Arial, sans-serif" font-size="16" font-weight="bold">${escapeXml(EVENT_INFO.name)}</text>
  <text x="84" y="78" fill="#888888" font-family="Arial, sans-serif" font-size="11">OFFICIAL TEAM ID CARD</text>
  <line x1="28" y1="100" x2="392" y2="100" stroke="#222222"/>
  <text x="28" y="138" fill="#888888" font-family="Arial, sans-serif" font-size="10">TEAM NAME</text>
  <text x="28" y="164" fill="#ffffff" font-family="Arial, sans-serif" font-size="22" font-weight="bold">${escapeXml(team.teamName)}</text>
  ${teamPhotoFrameSvg}
  <text x="28" y="220" fill="#888888" font-family="Arial, sans-serif" font-size="10">TEAM MEMBERS (${team.members.length})</text>
  <rect x="28" y="232" width="364" height="214" rx="10" fill="#121212" stroke="#222222"/>
  ${memberLines}
  <line x1="28" y1="466" x2="392" y2="466" stroke="#222222"/>
  <text x="28" y="502" fill="#888888" font-family="Arial, sans-serif" font-size="11">TEAM CODE</text>
  <text x="28" y="532" fill="#ededed" font-family="monospace" font-size="22" font-weight="bold">${escapeXml(team.teamCode)}</text>
  <text x="28" y="556" fill="#888888" font-family="Arial, sans-serif" font-size="11">STATUS: ${team.isFormed ? 'LOCKED' : 'DRAFT'}</text>
  <rect x="314" y="480" width="77" height="77" rx="8" fill="#ffffff"/>
  ${qrSvgRects}
</svg>`;

        await exportCardToPng({
          svg,
          width: 420,
          height: 590,
          filename: `${team.teamCode}-team-id-card.png`,
          teamPhoto,
        });
        return;
      }

      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="420" height="580" viewBox="0 0 420 580">
  <defs>
    <clipPath id="avatarClip">
      <circle cx="356" cy="158" r="32"/>
    </clipPath>
  </defs>
  <rect width="420" height="580" rx="20" fill="#0a0a0a" stroke="#333333" stroke-width="2"/>
  <rect x="170" y="18" width="80" height="10" rx="5" fill="#222222"/>
  <circle cx="52" cy="68" r="20" fill="#111111" stroke="#333333"/>
  <text x="52" y="73" fill="#ffffff" font-family="Arial, sans-serif" font-size="13" font-weight="bold" text-anchor="middle">HS</text>
  <text x="86" y="64" fill="#ffffff" font-family="Arial, sans-serif" font-size="16" font-weight="bold">${escapeXml(EVENT_INFO.name)}</text>
  <text x="86" y="82" fill="#888888" font-family="Arial, sans-serif" font-size="11">OFFICIAL HACKER PASS</text>
  <line x1="28" y1="108" x2="392" y2="108" stroke="#222222"/>
  <text x="28" y="148" fill="#888888" font-family="Arial, sans-serif" font-size="11">PARTICIPANT</text>
  <text x="28" y="178" fill="#ffffff" font-family="Arial, sans-serif" font-size="24" font-weight="bold">${escapeXml(application.name)}</text>
  <g clip-path="url(#avatarClip)">
    <svg x="324" y="126" width="64" height="64" viewBox="0 0 64 64">${avatarPreset.svgInner}</svg>
  </g>
  <circle cx="356" cy="158" r="32" fill="none" stroke="#333333" stroke-width="2"/>
  <text x="28" y="218" fill="#888888" font-family="Arial, sans-serif" font-size="11">ROLL NO</text>
  <text x="28" y="240" fill="#ededed" font-family="Arial, sans-serif" font-size="16" font-weight="bold">${escapeXml(application.rollNo || 'N/A')}</text>
  <text x="220" y="218" fill="#888888" font-family="Arial, sans-serif" font-size="11">BRANCH &amp; SEC</text>
  <text x="220" y="240" fill="#ededed" font-family="Arial, sans-serif" font-size="16" font-weight="bold">${escapeXml(branchSec || 'N/A')}</text>
  <text x="28" y="286" fill="#888888" font-family="Arial, sans-serif" font-size="11">TEAM</text>
  <text x="28" y="308" fill="#ffffff" font-family="Arial, sans-serif" font-size="15">No team created yet</text>
  <text x="28" y="352" fill="#888888" font-family="Arial, sans-serif" font-size="11">MOBILE</text>
  <text x="28" y="374" fill="#ffffff" font-family="Arial, sans-serif" font-size="14">${escapeXml(application.mobileNumber || 'N/A')}</text>
  <text x="28" y="416" fill="#888888" font-family="Arial, sans-serif" font-size="11">EMAIL</text>
  <text x="28" y="438" fill="#ffffff" font-family="Arial, sans-serif" font-size="14">${escapeXml(application.email)}</text>
  <line x1="28" y1="470" x2="392" y2="470" stroke="#222222"/>
  <text x="28" y="505" fill="#888888" font-family="Arial, sans-serif" font-size="11">PASS ID</text>
  <text x="28" y="528" fill="#ededed" font-family="monospace" font-size="16" font-weight="bold">${escapeXml(passCode)}</text>
  <rect x="314" y="480" width="77" height="77" rx="8" fill="#ffffff"/>
  ${qrSvgRects}
</svg>`;

      await exportCardToPng({
        svg,
        width: 420,
        height: 580,
        filename: `${passCode}-id-card.png`,
        teamPhoto: null,
      });
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <div className="flex h-full flex-col rounded-xl border border-[#333] bg-[#0a0a0a] p-5 shadow-2xl">
      {/* Lanyard slot */}
      <div className="mx-auto mb-4 h-2.5 w-16 rounded-full border border-[#333] bg-[#161616]" />

      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#222] pb-3.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#333] bg-[#121212] text-xs font-bold text-white">
            HS
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-white">{EVENT_INFO.name}</p>
            <p className="text-[10px] uppercase tracking-wider text-[#888]">
              {team ? 'Official Team ID' : 'Official Hacker ID'}
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#333] bg-[#121212] px-2 py-1 text-[10px] font-semibold uppercase text-[#ededed]">
          <ShieldCheck className="h-3 w-3" />
          {team ? (team.isFormed ? 'Locked' : 'Draft') : application.status}
        </span>
      </div>

      {team ? (
        <div className="mt-4 space-y-3">
          {/* Team Name (left) + Team Photo (right) */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] uppercase tracking-wider text-[#888]">Team Name</p>
              <p className="mt-0.5 truncate text-lg font-bold text-white">{team.teamName}</p>
            </div>

            <div className="shrink-0 overflow-hidden rounded-lg border border-[#333] bg-[#121212]">
              {teamPhoto ? (
                <img
                  src={teamPhoto}
                  alt={`${team.teamName} team photo`}
                  className="h-16 w-24 object-cover"
                />
              ) : (
                <div className="flex h-16 w-24 flex-col items-center justify-center gap-1 px-1.5">
                  <div className="flex items-center -space-x-2">
                    {team.members.slice(0, 4).map((member) => (
                      <ProfileAvatar
                        key={member.id}
                        email={member.email}
                        name={member.name}
                        size="xs"
                        className="ring-1 ring-[#0a0a0a]"
                      />
                    ))}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[9px] font-medium uppercase tracking-wider text-[#888]">
                    <Users className="h-2.5 w-2.5" />
                    Photo
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Team Members */}
          <div className="rounded-lg border border-[#222] bg-[#121212] p-3">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-[#888]">
              Team Members ({team.members.length})
            </p>
            <div className="space-y-1.5">
              {team.members.map((member) => {
                const isLead = member.email?.toLowerCase() === team.leadEmail.toLowerCase();
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <ProfileAvatar email={member.email} name={member.name} size="xs" />
                      <span className="truncate font-medium text-white">{member.name}</span>
                    </div>
                    <span
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium ${
                        isLead
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          : 'border-[#333] bg-black text-[#aaa]'
                      }`}
                    >
                      {member.rollNo || '—'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-[#888]">Participant Name</p>
              <p className="mt-0.5 truncate text-lg font-bold text-white">{application.name}</p>
            </div>
            <ProfileAvatar email={application.email} name={application.name} size="lg" />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg border border-[#222] bg-[#121212] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#888]">Roll No</p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-white">
                {application.rollNo || '—'}
              </p>
            </div>
            <div className="rounded-lg border border-[#222] bg-[#121212] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[#888]">Branch &amp; Sec</p>
              <p className="mt-0.5 text-sm font-semibold text-white">{branchSec || '—'}</p>
            </div>
          </div>
        </div>
      )}

      {/* Footer: Team Code + QR Code */}
      <div className="mt-4 flex items-center justify-between gap-4 border-t border-[#222] pt-3.5">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[#888]">
            {team ? 'Team Code' : 'Pass ID'}
          </p>
          <p className="mt-0.5 font-mono text-base font-bold text-[#ededed]">{displayCode}</p>
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => void handleDownloadCard()}
            className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-[#ededed] px-3 py-1.5 text-xs font-semibold text-black transition hover:bg-white disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            {isDownloading ? 'Exporting PNG...' : `Download ${team ? 'Team ID' : 'ID Card'}`}
          </button>
        </div>

        {/* Scannable Team / Pass QR */}
        <QrCodeSvg
          value={team ? `PTP:TEAM:v1:${team.teamCode}` : displayCode}
          size={84}
          className="border border-[#333]"
        />
      </div>
    </div>
  );
}
