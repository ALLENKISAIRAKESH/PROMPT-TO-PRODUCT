-- ============================================================================
-- PROMPT TO PRODUCT 2026 — Push Verified Google Form Submissions to Portal
-- Source: Google Form Responses (39 rows -> 38 unique teams, dup #37 skipped)
-- Target: public.submissions (matches supabaseSync.saveSubmission exact schema)
-- Safe by default: ON CONFLICT (team_id) DO NOTHING preserves existing portal
-- submissions. Run inside Supabase Dashboard -> SQL Editor (ieahuusnrwqmpfxpdjte).
-- ============================================================================

BEGIN;

-- 1. Form #1 | ThinkSync (HS-3464) | Project: CareerBridge AI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'CareerBridge AI',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #1).
Live Deployment: https://drive.google.com/drive/folders/1Iy5Zepo73sRBtwFAirEHMvcbu8rRengb?usp=sharing',
  'https://drive.google.com/drive/folders/1Iy5Zepo73sRBtwFAirEHMvcbu8rRengb?usp=sharing',
  'https://drive.google.com/drive/folders/1Iy5Zepo73sRBtwFAirEHMvcbu8rRengb?usp=sharing',
  'https://drive.google.com/drive/folders/1Iy5Zepo73sRBtwFAirEHMvcbu8rRengb?usp=sharing',
  '2026-12-16 15:50:24.840000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-3464'
ON CONFLICT (team_id) DO NOTHING;

-- 2. Form #2 | Syntax Error (HS-5869) | Project: EduMind  AI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'EduMind  AI',
  'Tools Used: Google Developer Tools (Python) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #2).
Live Deployment: http://127.0.0.1:8000/',
  'https://github.com/yeshwanth-kommoji/edumind-ai',
  'https://drive.google.com/drive/folders/1Iv6NlmZljtJxq774H2vAehw1vQoQM_uX?usp=sharing',
  'https://drive.google.com/drive/folders/1Iv6NlmZljtJxq774H2vAehw1vQoQM_uX?usp=sharing',
  '2026-12-16 15:52:10.040000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-5869'
ON CONFLICT (team_id) DO NOTHING;

-- 3. Form #3 | Thunderbolts (HS-9990) | Project: StockSense AI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'StockSense AI',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #3).
Live Deployment: https://stocksense-ai-8421.web.app/',
  'https://github.com/harshith7171/StockSense',
  'https://docs.google.com/presentation/d/16ewx77q2lXRCKYgBoXAovYuOxuf-rBPw/edit?usp=sharing&ouid=112584842250609388921&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1cDWD9ruT9KD9K9XgXF5Fqn8PISX3UMz4?usp=sharing',
  '2026-12-16 15:52:22.154000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-9990'
ON CONFLICT (team_id) DO NOTHING;

-- 4. Form #4 | Hack Attackers (HS-4241) | Project: CampusCore Student Academic & Service Portal
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'CampusCore Student Academic & Service Portal',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #4).
Live Deployment: https://campuscore-college-administration-student-service.ai.studio',
  'https://github.com/harshareddy-hr/CampusCore.git',
  'https://docs.google.com/presentation/d/1_kIJ51ByJRY346hIb9mu-7GaTjIk5bjg/edit?usp=sharing&ouid=110143313386175118314&rtpof=true&sd=true',
  'https://drive.google.com/file/d/1qRe0NFkEfh_5fTq4EmYvUnUaNTuSWrFf/view?usp=drive_link',
  '2026-12-16 15:53:06.872000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-4241'
ON CONFLICT (team_id) DO NOTHING;

-- 5. Form #5 | Future Forge (HS-3920) | Project: JAL SUTRA
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'JAL SUTRA',
  'Tools Used: Google Developer Tools (JavaScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #5).
Live Deployment: https://6b2255ee057585248761e39b--idyllic-otter-3b1e1f.netlify.app',
  'https://github.com/vasistamandapati-cpu/jalsutra',
  'https://docs.google.com/presentation/d/1eK2fQIE4cSfUsn0_pXnzPCLYACihn6_-/edit?usp=drivesdk&ouid=111002186145224907261&rtpof=true&sd=true',
  'https://drive.google.com/file/d/1b5gm1DcdWyiEic_iKjVpXxNgMXGdOjrO/view?usp=drivesdk',
  '2026-12-16 15:53:26.293000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-3920'
ON CONFLICT (team_id) DO NOTHING;

-- 6. Form #6 | SparkX (HS-3811) | Project: QueueCare-Intelligent Hospital Appointment & Queue Managemen
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'QueueCare-Intelligent Hospital Appointment & Queue Management',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #6).
Live Deployment: https://script.google.com/a/macros/mlritm.ac.in/s/AKfycbz855HqVRh3N84M1F_HWCvH3tUwsrPyNhqgPXZKdLlBmPbAdmZKZuyxFHYpllIarZLh/exec',
  'https://github.com/priyapatelkatkam21-max/QueueCare-Hospital-Queue-Management',
  'https://docs.google.com/presentation/d/1iHURjPfRZhbstTokyPrp_wdzFh-v7oWo/edit?usp=sharing&ouid=102142627292640414914&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1a-4NgIuXpI3f5j9z8KDJ4aHp-otdnoN3?usp=sharing',
  '2026-12-16 15:53:57.395000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-3811'
ON CONFLICT (team_id) DO NOTHING;

-- 7. Form #7 | Innovatex (HS-1960) | Project: Health Tech
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Health Tech',
  'Tools Used: Google Developer Tools (CSS) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #7).',
  'https://github.com/swathikamalkapur-bit/Innovatex',
  'https://drive.google.com/drive/folders/114bNRh1U6QoTRmxuQ-cJk4C7bZLOdYeY',
  'https://drive.google.com/drive/folders/1xhmtgimdD9vE-FJFZ3Zf9zPCNxqQpwxg',
  '2026-12-16 15:54:08.497000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-1960'
ON CONFLICT (team_id) DO NOTHING;

-- 8. Form #8 | Epic (HS-1961) | Project: Stock Pulse
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Stock Pulse',
  'Tools Used: Google Developer Tools (HTML) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #8).
Live Deployment: https://stockpulse-hackathon.web.app/',
  'https://github.com/havish7013/stockpulse-inventory',
  'https://docs.google.com/presentation/d/1gSrxjyE3tHNSdzVLt2Qbm2EZlCAtee-5/edit?usp=sharing&ouid=113056983900836817425&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1epLH_y1JI5OqPiC05w9unPR5w8ga3BcY?usp=sharing',
  '2026-12-16 15:55:05.695000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-1961'
ON CONFLICT (team_id) DO NOTHING;

-- 9. Form #9 | Technova (HS-1166) | Project: AI agents and intelligent automation
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'AI agents and intelligent automation',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #9).',
  'https://GitHub.com/sheezatasneem123-del/campusdesk',
  'https://docs.google.com/presentation/d/1uM7RrfWAgBXEyHSf0ow_1SE048P_1LZW/edit?usp=sharing&ouid=110290692714968635839&rtpof=true&sd=true',
  'https://drive.google.com/file/d/11kn7hhwKrl5eVrABffkHLxFNSMNRcoGr/view?usp=sharing',
  '2026-12-16 15:55:31.065000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-1166'
ON CONFLICT (team_id) DO NOTHING;

-- 10. Form #10 | Tri-Core (HS-5963) | Project: Agricultural Market Price Intelligence
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Agricultural Market Price Intelligence',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #10).',
  'https://github.com/nelpatlaabhiram-pixel/Agricultural-Market-Price-Intelligence-.git',
  'https://docs.google.com/presentation/d/1T2pQUPBTG1elqNKL029gajFWT1GFgcoi/edit?slide=id.p1#slide=id.p1',
  'https://drive.google.com/drive/home ; https://drive.google.com/drive/home',
  '2026-12-16 15:56:22.237000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-5963'
ON CONFLICT (team_id) DO NOTHING;

-- 11. Form #11 | Code Snippets (HS-7573) | Project: AgriPrice Intelligence
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'AgriPrice Intelligence',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #11).',
  'https://github.com/Dhivia-Deshbhratar/AgriPrice-Intelligence-',
  'https://docs.google.com/presentation/d/10UDOCU_t5fc_VvKxFlSCBWq9mHLRyAK_/edit?usp=drive_link&ouid=110939124913992294176&rtpof=true&sd=true',
  'https://github.com/Dhivia-Deshbhratar/AgriPrice-Intelligence-',
  '2026-12-16 15:56:28.024000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-7573'
ON CONFLICT (team_id) DO NOTHING;

-- 12. Form #12 | QUADRA (HS-1805) | Project: Open Innovation in AgriTech & Sustainable Agriculture
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Open Innovation in AgriTech & Sustainable Agriculture',
  'Tools Used: Google Developer Tools (JavaScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #12).',
  'https://github.com/sunnynimma/agrisathi-AI',
  'https://docs.google.com/presentation/d/1gxeEp2PvLo4eWdWDJjJDV7nVWg7K1c2B/edit?usp=drivesdk&ouid=100845002970624803099&rtpof=true&sd=true',
  'https://drive.google.com/file/d/1vfmXYEtcra7tqBDPTFll8yKPwvVEr7Pm/view?usp=drivesdk',
  '2026-12-16 15:56:42.883000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-1805'
ON CONFLICT (team_id) DO NOTHING;

-- 13. Form #13 | Wildcards (HS-2392) | Project: Smart study planner
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Smart study planner',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #13).',
  'https://github.com/manichandragurram/study-planner.git',
  'https://docs.google.com/presentation/d/1HMaqPBw1iiEjpREmc6mBja-MqUZbh5RW/edit?usp=sharing&ouid=111436641169064459985&rtpof=true&sd=true',
  'https://drive.google.com/file/d/12L6ldBvic4M-0s6sYyDDqs8jLsRSxNfM/view?usp=sharing',
  '2026-12-16 15:57:27.398000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-2392'
ON CONFLICT (team_id) DO NOTHING;

-- 14. Form #14 | TEAM APEX (HS-5308) | Project: AGRITECH & SUSTAINABLE AGRICULTURE
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'AGRITECH & SUSTAINABLE AGRICULTURE',
  'Tools Used: Google Developer Tools (HTML) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #14).',
  'https://github.com/247y1a05u0-design/agriculture-market-price-intelligence',
  'https://docs.google.com/presentation/d/11zHzX67PGam-hzVODxX_34hLn_-OYyG7/edit?usp=drivesdk&ouid=100702508145995944519&rtpof=true&sd=true',
  'https://drive.google.com/file/d/1HI5PXyb2wwR4lBqOJaD1VX4glrIBLWWl/view?usp=drivesdk',
  '2026-12-16 15:57:33.494000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-5308'
ON CONFLICT (team_id) DO NOTHING;

-- 15. Form #15 | Vibe builders (HS-9932) | Project: Smart edu ai
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Smart edu ai',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #15).
Live Deployment: https://chat.google.com/dm/3sNZvSAAAAE/CymyxQiJHsk/CymyxQiJHsk',
  'https://chat.google.com/dm/3sNZvSAAAAE/CymyxQiJHsk/CymyxQiJHsk',
  'https://docs.google.com/presentation/d/16fUB48q0PIstWMRbCz8-00BQ_9GBqPIz/edit?usp=drivesdk&ouid=100203818419274738313&rtpof=true&sd=true',
  'https://drive.google.com/file/d/1lojCpBMp0iswJmEJ4MkNdq95F0ThsXsZ/view?usp=sharing',
  '2026-12-16 15:59:02.766000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-9932'
ON CONFLICT (team_id) DO NOTHING;

-- 16. Form #16 | TEAM CODEX (HS-5618) | Project: DocuVerify-AI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'DocuVerify-AI',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #16).
Live Deployment: https://doc-verify-weld.vercel.app/',
  'https://github.com/Prasad-Scripts/DocVerify.git',
  'https://docs.google.com/presentation/d/14p-lEi6Jmfbh0qyOnXlOL_bIs09xZ-54/edit?usp=drive_link&ouid=103047011805668868744&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1TS8Z9W4PtNkfOH-bqaOgJJPChtmJdH8W?usp=drive_link',
  '2026-12-16 15:59:34.315000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-5618'
ON CONFLICT (team_id) DO NOTHING;

-- 17. Form #17 | PromptX (HS-3668) | Project: CropLedger
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'CropLedger',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #17).',
  'https://github.com/alishalavarsha22/CropLedger',
  'https://drive.google.com/file/d/1P33_rwkXSYtfqDeHtqzBN00DKHMXrHic/view?usp=sharing',
  'https://drive.google.com/drive/folders/1S7USjswrER2gwO8_CUp4Mne8oGEQPjMy?usp=sharing',
  '2026-12-16 16:00:35.132000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-3668'
ON CONFLICT (team_id) DO NOTHING;

-- 18. Form #18 | Team Horror (HS-6233) | Project: Smart Education & Knowledge Intelligence
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Smart Education & Knowledge Intelligence',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #18).',
  'https://github.com/Manaswini-cyber1/conceptlens-ai.git',
  'https://docs.google.com/presentation/d/1wdbaq5dfZuowWt6fSTzg75WFQzszh9_U/edit?usp=sharing&ouid=117897633394520040520&rtpof=true&sd=true',
  'https://drive.google.com/file/d/1iYEKy5Y-aAhEEhg5e12I44EXOpUq5OB9/view?usp=sharing',
  '2026-12-16 16:01:28.470000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-6233'
ON CONFLICT (team_id) DO NOTHING;

-- 19. Form #19 | Kainova (HS-8329) | Project: ReliefSync AI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'ReliefSync AI',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #19).',
  'https://github.com/gnikithaaa/ReliefSync.git',
  'https://docs.google.com/presentation/d/1RrD1q8JTKiD1Xxf82YtiVY6rHZf7NtF6/edit?usp=sharing&ouid=118030581853155180821&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1S0I_A63lDZtVdV3TylczuQGc7Ab3H8E1?usp=drive_link',
  '2026-12-16 16:01:31.143000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-8329'
ON CONFLICT (team_id) DO NOTHING;

-- 20. Form #20 | Vision-Quest (HS-7811) | Project: MedLink
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'MedLink',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #20).
Live Deployment: https://medlink-nine-omega.vercel.app',
  'https://github.com/abhilash-6602/Medlink.git',
  'https://drive.google.com/drive/folders/1CE5rNUxbuR8R51l2E0yV8USC7jE_cUgd',
  'https://drive.google.com/drive/folders/1CE5rNUxbuR8R51l2E0yV8USC7jE_cUgd',
  '2026-12-16 16:02:19.313000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-7811'
ON CONFLICT (team_id) DO NOTHING;

-- 21. Form #21 | Cozy girls (HS-3462) | Project: CareBridgeAI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'CareBridgeAI',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #21).
Live Deployment: https://carebridge-ai-ecru.vercel.app/',
  'https://github.com/kothakondatejasree13-gif/carebridge-ai.git',
  'https://docs.google.com/presentation/d/1GSxSxPfh6mPqwRevASDq91D9RkDTp6mv/edit?usp=drive_link&ouid=103994332943672362310&rtpof=true&sd=true',
  'https://carebridge-ai-ecru.vercel.app/',
  '2026-12-16 16:02:44.297000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-3462'
ON CONFLICT (team_id) DO NOTHING;

-- 22. Form #22 | TriNova (HS-5459) | Project: Resolve-ai
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Resolve-ai',
  'Tools Used: Google Developer Tools (HTML) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #22).
Live Deployment: http://127.0.0.1:5173/#governance',
  'https://github.com/keerthiprasannaaa23-cmd/Resolve-ai',
  'https://drive.google.com/file/d/16rec_G-KOYc5urMJ0KWaU58bc7Oj_xbk/view?usp=drivesdk',
  'https://drive.google.com/file/d/106ZWTNKX8HJFumWoaaTohmNEQdDVgXEZ/view?usp=drivesdk',
  '2026-12-16 16:03:26.600000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-5459'
ON CONFLICT (team_id) DO NOTHING;

-- 23. Form #23 | Ayushman Bhava (HS-5817) | Project: Conceptpulse
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Conceptpulse',
  'Tools Used: Google Developer Tools (TypeScript) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #23).
Live Deployment: https://concept-pulse.vercel.app/',
  'https://github.com/LazyTech05/ConceptPulse.git',
  'https://drive.google.com/file/d/1OnJ96KXoP68CbBsStzHOci9AJFahhOFL/view?usp=drive_link',
  'https://drive.google.com/drive/folders/1PbohSMTrTANfRmjrBzU_WY4dvdx3vG6l?usp=drive_link',
  '2026-12-16 16:07:18.840000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-5817'
ON CONFLICT (team_id) DO NOTHING;

-- 24. Form #24 | Speed up (HS-8328) | Project: CampusDesk AI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'CampusDesk AI',
  'Tools Used: Google Developer Tools (JS/TS) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #24).',
  'https://github.com/Sri-Navaneeth-Ram/college-admin-agent.git',
  'https://docs.google.com/presentation/d/1Aj3N2IA8gvPEFDHYas_xGsyyajg1_u0q/edit?usp=drive_link&ouid=107018166494483811230&rtpof=true&sd=true',
  'https://drive.google.com/file/d/1vMMTf8c1q-pwTRsTPItQd5-qBmGlUb59/view?usp=drive_link',
  '2026-12-16 16:07:50.099000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-8328'
ON CONFLICT (team_id) DO NOTHING;

-- 25. Form #25 | CropTech (HS-2732) | Project: KRISHI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'KRISHI',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #25).',
  'http://localhost:8080/index.html',
  'https://drive.google.com/file/d/1NGMVH14zcJ8rp-Bm36U3P8Y0J7Lm93t8/view?usp=drive_link',
  'https://docs.google.com/videos/d/1xZZNbupAlm1PfTpPf5zCh5un4Zzet9horTyTLzwhTYs/play?usp=sharing',
  '2026-12-16 16:10:01.972000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-2732'
ON CONFLICT (team_id) DO NOTHING;

-- 26. Form #26 | Code Strom (HS-2865) | Project: ArogyaCare OPD
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'ArogyaCare OPD',
  'Tools Used: Google Developer Tools (JS/TS) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #26).
Live Deployment: https://arogyacare-healthcare.vercel.app/',
  'https://github.com/hema008sri-collab/arogyacare-healthcare',
  'https://docs.google.com/presentation/d/1A9TNsZ65biJMAssSdoZ2Y0nUUJMM3aPCDKW_hILrrnI/edit?usp=sharing',
  'https://drive.google.com/drive/folders/1xtQwClkxeqTpfb_i4nBny3_6JsmnwBuM?usp=sharing',
  '2026-12-16 16:11:34.112000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-2865'
ON CONFLICT (team_id) DO NOTHING;

-- 27. Form #27 | TEAM VISION (HS-2206) | Project: careplus meds
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'careplus meds',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #27).
Live Deployment: https://share.gemini.google/JJfCp7hl8Ani',
  'https://github.com/gajileadavitha/healthtech/settings/pages',
  'https://drive.google.com/drive/folders/1NUCDI8ktBKb4IEd7kWUgt3RRJdVLtdLC?dmr=1&ec=wgc-drive-hero-goto',
  'https://drive.google.com/drive/folders/1NUCDI8ktBKb4IEd7kWUgt3RRJdVLtdLC?dmr=1&ec=wgc-drive-hero-goto',
  '2026-12-16 16:13:00.499000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-2206'
ON CONFLICT (team_id) DO NOTHING;

-- 28. Form #28 | Bhagat_Singh (HS-9315) | Project: TrackWise
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'TrackWise',
  'Tools Used: Google Developer Tools (JS/TS) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #28).',
  'https://github.com/bitavaram2006-abhi/trackwise',
  'https://docs.google.com/presentation/d/1dm3SqSineJKcf2QOFy-wKYRI_0mKUKeu/edit?usp=drivesdk&ouid=112431052874365035489&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1qFUaP_Tcw5oKbUcGJGkXgXsCK5XLI8bl',
  '2026-12-16 16:45:39.724000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-9315'
ON CONFLICT (team_id) DO NOTHING;

-- 29. Form #29 | Team 365 (HS-7386) | Project: TEXTBOOK TO QUIZ
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'TEXTBOOK TO QUIZ',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #29).
Live Deployment: http://localhost:8080/#github',
  '',
  'https://docs.google.com/presentation/d/115HXioSWZua7EX6SFYKzIYtAiKMW0UmK/edit?usp=drive_link&ouid=115473726053799743625&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1O7Q7zsmILaz3rJ5NBQLMcCM7MERIKQUN?usp=drive_link',
  '2026-12-16 17:09:36.160000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-7386'
ON CONFLICT (team_id) DO NOTHING;

-- 30. Form #30 | Ctrl Freaks (HS-3172) | Project: Intelligent academic planning and examination preparation.
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Intelligent academic planning and examination preparation.',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #30).',
  'https://github.com/chindamtejasri468-maker/Intelligent-Academic-planning-and-examination-preparation',
  'https://drive.google.com/drive/folders/1Bn6b8ofbl9IQ4QFKG4DciUzUGWC4hsCI?usp=drive_link',
  'https://drive.google.com/drive/folders/1Om7GA6vUX6x0QKYp0aqmtYI5pGn1ejrF?usp=drive_link',
  '2026-12-16 17:12:16.857000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-3172'
ON CONFLICT (team_id) DO NOTHING;

-- 31. Form #31 | Nexora (HS-4735) | Project: AdaptPlan
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'AdaptPlan',
  'Tools Used: Google Developer Tools (JS/TS) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #31).',
  'https://github.com/niharika7-codes/Academic-planner',
  'https://docs.google.com/presentation/d/1AeMFoS-HgHv2pGuTPkrsNoWIMZDtzjlO/edit?usp=sharing&ouid=100412791215714911875&rtpof=true&sd=true',
  'https://drive.google.com/file/d/1AOomEeupOYFPzeKsj-btP_nX-Q9wQv1H/view?usp=sharing,https://drive.google.com/file/d/1fKe_-5AmvFAdM5RGTPvZfUDKN-qp8_DU/view?usp=sharing,https://drive.google.com/file/d/1TMc1tE-kCufN0Rz-otLd6J0WqExMZ70e/view?usp=sharing,https://drive.google.com/file/d/1hxjAN-ZLOuIosg99stvhWtWi8oseENhd/view?usp=sharing,https://drive.google.com/file/d/1-AmLgh5Mpwy7f7Pt9s03ZOIUtn17Y1c0/view?usp=sharing,https://drive.google.com/file/d/1suW50seCH7PNne96Edx47ow9jPeF-9S2/view?usp=sharing',
  '2026-12-16 18:26:40.049000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-4735'
ON CONFLICT (team_id) DO NOTHING;

-- 32. Form #32 | Hustle Hub (HS-1757) | Project: Open Innovation in Smart Education & Knowledge Intelligence
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Open Innovation in Smart Education & Knowledge Intelligence',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #32).
Live Deployment: http://localhost:5173/',
  'https://github.com/ragulahansika789-cpu/my-first-project',
  'https://docs.google.com/presentation/d/1juf6SPORbYWyL168UZa6mxL3rjtGzMZX/edit?usp=drive_link&ouid=101278186012176701335&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/14htsRr9ZSYvgsggiS7lHcjIAeUbzZxeX?usp=drive_link',
  '2026-12-16 19:37:42.716000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-1757'
ON CONFLICT (team_id) DO NOTHING;

-- 33. Form #33 | SYNTAX SQUAD (HS-2117) | Project: EDu
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'EDu',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #33).
Live Deployment: http://localhost:5173/',
  'https://github.com/abhinaya0924/smart-study-planner.git',
  'https://docs.google.com/presentation/d/17NaG4F37X2CTPueiyE-q9SS2AzMoqbcy/edit?usp=sharing&ouid=103034684618838221131&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1hTIUrpsUnMw4RF6pTt1G9qOl_HqoQS3O',
  '2026-12-16 19:49:32.413000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-2117'
ON CONFLICT (team_id) DO NOTHING;

-- 34. Form #34 | FarmFusion (HS-8139) | Project: KrishiRakshak
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'KrishiRakshak',
  'Tools Used: Google Developer Tools (JS/TS) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #34).
Live Deployment: https://krishirakshak-2026.netlify.app/',
  'https://github.com/gudaladivyasri-oss/krishirakshak',
  'https://docs.google.com/presentation/d/1kHUF5oHNfR5_zqyqM9I6OITeJp6w_I63fmwLOQibHlc/edit?usp=sharing',
  'https://drive.google.com/file/d/1d4o_VL0ZqZLSBpDK_z6BfmN7y2GnP5zD/view?usp=sharing',
  '2026-12-16 20:53:22.366000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-8139'
ON CONFLICT (team_id) DO NOTHING;

-- 35. Form #35 | team innovation (HS-2573) | Project: CLEARLOAN
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'CLEARLOAN',
  'Tools Used: Google Developer Tools — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #35).
Live Deployment: https://clearloan-78733.web.app/',
  'https://github.com/varshikareddyyy/clearloan',
  'https://docs.google.com/presentation/d/1HCMQSHufXfxNC7pYalNeYPSlTcxou4Gv/edit?usp=sharing&ouid=100708923495308162475&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/1Sr14xSTPCK7w_y-ekzS7zKHGCFFNIyB9?usp=sharing',
  '2026-12-16 21:22:41.546000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-2573'
ON CONFLICT (team_id) DO NOTHING;

-- 36. Form #36 | brainzyyy (HS-2672) | Project: Inventory360
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Inventory360',
  'Tools Used: Google Developer Tools (Python) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #36).',
  'https://github.com/Taran1023/my-website.git',
  'https://drive.google.com/drive/folders/1kJ4eJNHOn-1ChQGPtcNPKTBxABF78mrn?usp=drive_link',
  'https://drive.google.com/drive/folders/1ffK_j4cRBNtIMizY70QbB15wWGE1nwF-?usp=drive_link',
  '2026-12-16 21:22:45+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-2672'
ON CONFLICT (team_id) DO NOTHING;

-- 37. Form #38 | Hexacore (HS-9843) | Project: ZeroWaste AI
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'ZeroWaste AI',
  'Tools Used: Google Developer Tools (JS/TS) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #38).
Live Deployment: https://drive.google.com/file/d/10yaw6XqT_jLTVF8Qnngtwl_lkv2oMFLx/view?usp=sharing',
  'https://github.com/ShaikAsif27/ZeroWaste-AI.git',
  'https://docs.google.com/presentation/d/1YUMUms3k6KUHxUxkXORrkEJwk8HeIOip/edit?usp=sharing&rtpof=true&sd=true',
  'https://drive.google.com/drive/folders/14dDWRLEngBPXM5ErnjMn6X2dWqIt3iMl?usp=sharing',
  '2026-12-16 23:04:05.990000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-9843'
ON CONFLICT (team_id) DO NOTHING;

-- 38. Form #39 | ZeroToOne (HS-9948) | Project: Converge
INSERT INTO public.submissions (team_id, problem_statement_id, project_title, tagline, github_url, screenshot_url, video_url, submitted_at, is_late)
SELECT
  t.id,
  t.problem_statement_id,
  'Converge',
  'Tools Used: Google Developer Tools (JS/TS) — Prompt to Product Submission
Tool Utilization: Synced from verified hackathon submission form (Form #39).',
  'https://github.com/Lekh6/Converge',
  'https://drive.google.com/drive/folders/1zWYjAPPl_EfF4ddCHBiVqMTnup_0noPk',
  'https://drive.google.com/drive/folders/1XFFpSIM4gcNQSgs7ByjFr7UoQ-DvoXQY',
  '2026-12-16 23:09:29.049000+05:30'::timestamptz,
  false
FROM public.teams t
WHERE t.code = 'HS-9948'
ON CONFLICT (team_id) DO NOTHING;

COMMIT;

-- Verification query:
-- SELECT t.code, t.name, s.project_title, s.github_url, s.screenshot_url AS ppt_url, s.video_url AS evidence_url FROM public.submissions s JOIN public.teams t ON t.id = s.team_id ORDER BY t.name;