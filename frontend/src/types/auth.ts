export type UserRole = 'user' | 'admin';

export interface AuthSession {
  name: string;
  email: string;
  role: UserRole;
  isWinnerCloudSession?: boolean;
}

export type ApplicationStatus = 'pending' | 'approved' | 'waitlisted';

export type UserGender = 'male' | 'female';

export interface RegistrationPayload {
  name: string;
  email: string;
  password?: string;
  gender?: UserGender;
  branch?: string;
  section?: string;
  rollNo?: string;
  mobileNumber?: string;
  trackId?: string;
  avatarId?: string;
}

export interface HackerApplication extends RegistrationPayload {
  id: string;
  status: ApplicationStatus;
  submittedAt: string;
}

export type UserDashboardSection =
  | 'overview'
  | 'problems'
  | 'attendance'
  | 'submission'
  | 'certificate'
  | 'winner';

export interface ProblemStatement {
  id: string;
  code: string;
  title: string;
  domain: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  description: string;
  deliverable: string;
  maxTeams: number;
}

export interface TeamMember {
  id: string;
  name: string;
  email?: string;
  mobileNumber?: string;
  gender?: UserGender;
  rollNo: string;
  branchSection: string;
  role: string;
}

export interface TeamDetails {
  teamName: string;
  teamCode: string;
  leadEmail: string;
  isFormed: boolean;
  teamPhoto?: string;
  problemStatementId?: string;
  members: TeamMember[];
}

export type TeamRequestStatus = 'pending' | 'accepted' | 'declined';

export interface TeamJoinRequest {
  id: string;
  teamCode: string;
  teamName: string;
  applicantName: string;
  applicantEmail: string;
  applicantRollNo: string;
  applicantBranchSection: string;
  status: TeamRequestStatus;
  createdAt: string;
}

export interface TeamInviteRequest {
  id: string;
  teamCode: string;
  teamName: string;
  invitedByName: string;
  targetName: string;
  targetEmail: string;
  targetRollNo: string;
  status: TeamRequestStatus;
  createdAt: string;
}

export interface AttendanceCheckpoint {
  id: string;
  label: string;
  schedule: string;
  checkedIn: boolean;
  checkedInAt?: string;
}

export interface ProjectSubmission {
  projectTitle: string;
  problemStatementId?: string;
  problemCode?: string;
  problemTitle?: string;
  problemDomain?: string;
  teamName?: string;
  teamCode?: string;
  githubUrl: string;
  demoUrl: string;
  presentationUrl?: string;
  liveDeploymentUrl?: string;
  toolsUsed?: string;
  toolUtilization?: string;
  evidenceUrl?: string;
  summary: string;
  submittedAt: string;
}
