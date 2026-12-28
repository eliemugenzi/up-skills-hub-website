import {
  Award,
  BadgeCheck,
  BarChart2,
  BookOpen,
  Briefcase,
  Building2,
  CheckSquare,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  Inbox,
  Layers,
  LayoutDashboard,
  type LucideIcon,
  Mail,
  MessageSquare,
  Quote,
  Search,
  Settings,
  ShieldAlert,
  Star,
  User,
  UserCheck,
  Users,
} from 'lucide-react';

/** Which sidebar to show: trainees and interns share a dashboard with one different link. */
export type DashboardNavKind = 'ADMIN' | 'TRAINEE' | 'INTERN' | 'EMPLOYER' | 'TRAINER';

export type DashboardNavItem = {
  /** Key in the DashboardShell.items messages. */
  key: string;
  icon: LucideIcon;
  /** Pages not built yet have no href and show a "Soon" tag. */
  href?: string;
  /** Shows a count badge, e.g. new registrations. */
  count?:
    | 'newRegistrations'
    | 'pendingEmployers'
    | 'newContactMessages'
    | 'newServiceRequests'
    | 'pendingTasks'
    | 'openDisputes'
    | 'newApplicants'
    | 'unreadMessages'
    | 'certificateRequests'
    | 'reviewQueue';
};

export type DashboardNavGroup = { key?: string; items: DashboardNavItem[] };

/**
 * The sidebars from the dashboard designs (AD1, AD3–AD5). Every link the
 * design shows is listed; the ones without a page yet show "Soon".
 */
export const DASHBOARD_NAV: Record<DashboardNavKind, DashboardNavGroup[]> = {
  ADMIN: [
    { items: [{ key: 'overview', icon: LayoutDashboard, href: '/admin' }] },
    {
      key: 'people',
      items: [
        {
          key: 'registrations',
          icon: ClipboardList,
          href: '/admin/registrations',
          count: 'newRegistrations',
        },
        { key: 'trainees', icon: Users, href: '/admin/trainees' },
        {
          key: 'certificates',
          icon: BadgeCheck,
          href: '/admin/certificates',
          count: 'certificateRequests',
        },
        { key: 'employers', icon: Building2, href: '/admin/employers', count: 'pendingEmployers' },
      ],
    },
    {
      key: 'learning',
      items: [
        { key: 'programs', icon: BookOpen, href: '/admin/programs' },
        { key: 'internship', icon: GraduationCap, href: '/admin/programs/internship' },
      ],
    },
    {
      key: 'content',
      items: [
        { key: 'siteContent', icon: FileText, href: '/admin/content' },
        { key: 'stories', icon: Award, href: '/admin/stories' },
        { key: 'services', icon: Briefcase, href: '/admin/services' },
        { key: 'team', icon: UserCheck, href: '/admin/content/team' },
      ],
    },
    {
      key: 'inbox',
      items: [
        {
          key: 'contactMessages',
          icon: Mail,
          href: '/admin/inbox',
          count: 'newContactMessages',
        },
        {
          key: 'serviceRequests',
          icon: Inbox,
          href: '/admin/inbox/service-requests',
          count: 'newServiceRequests',
        },
      ],
    },
    {
      key: 'marketplace',
      items: [
        { key: 'tasks', icon: CheckSquare, href: '/admin/tasks', count: 'pendingTasks' },
        { key: 'payments', icon: CreditCard, href: '/admin/payments' },
        { key: 'disputes', icon: ShieldAlert, href: '/admin/disputes', count: 'openDisputes' },
      ],
    },
    {
      items: [
        { key: 'reports', icon: BarChart2, href: '/admin/reports' },
        { key: 'settings', icon: Settings, href: '/admin/settings' },
      ],
    },
  ],
  // SRD 5.2, FR-CRT-46: Review queue (home, with the pending count), people, Reviewed, account.
  TRAINER: [
    {
      items: [
        {
          key: 'reviewQueue',
          icon: ClipboardList,
          href: '/trainer/requests',
          count: 'reviewQueue',
        },
        { key: 'myPeople', icon: Users, href: '/trainer/people' },
        { key: 'reviewed', icon: CheckSquare, href: '/trainer/reviewed' },
        { key: 'myAccount', icon: User, href: '/trainer/account' },
      ],
    },
  ],
  TRAINEE: learnerNav('myProgram', BookOpen),
  INTERN: learnerNav('myInternship', GraduationCap),
  EMPLOYER: [
    {
      items: [
        { key: 'overview', icon: LayoutDashboard, href: '/employer' },
        { key: 'companyProfile', icon: Building2, href: '/employer/company' },
        { key: 'settings', icon: Settings },
      ],
    },
    {
      key: 'hiring',
      items: [
        { key: 'myJobs', icon: Briefcase, href: '/employer/jobs' },
        { key: 'applicants', icon: Users, href: '/employer/applicants', count: 'newApplicants' },
        {
          key: 'messages',
          icon: MessageSquare,
          href: '/employer/messages',
          count: 'unreadMessages',
        },
        { key: 'payments', icon: CreditCard, href: '/employer/payments' },
        { key: 'ratings', icon: Star },
      ],
    },
  ],
};

function learnerNav(programKey: string, programIcon: LucideIcon): DashboardNavGroup[] {
  return [
    {
      items: [
        { key: 'overview', icon: LayoutDashboard, href: '/trainee' },
        {
          key: programKey,
          icon: programIcon,
          href: programKey === 'myProgram' ? '/trainee/program' : '/trainee/internship',
        },
        { key: 'myCertificates', icon: Award, href: '/trainee/certificates' },
        { key: 'myProfile', icon: User, href: '/trainee/profile' },
        { key: 'skills', icon: Layers, href: '/trainee/skills' },
        { key: 'settings', icon: Settings },
      ],
    },
    {
      key: 'marketplace',
      items: [
        { key: 'myJobs', icon: Briefcase, href: '/trainee/jobs' },
        {
          key: 'messages',
          icon: MessageSquare,
          href: '/trainee/messages',
          count: 'unreadMessages',
        },
        { key: 'ratings', icon: Star, href: '/trainee/ratings' },
        { key: 'jobs', icon: Search, href: '/jobs' },
      ],
    },
    {
      key: 'comingSoon',
      items: [{ key: 'testimonials', icon: Quote }],
    },
  ];
}

/** The nav item for a path: an exact match, else the longest section prefix (e.g. /admin/registrations/…). */
export function activeNavItem(kind: DashboardNavKind, pathname: string): DashboardNavItem | null {
  let best: DashboardNavItem | null = null;
  for (const group of DASHBOARD_NAV[kind]) {
    for (const item of group.items) {
      if (!item.href) continue;
      const matches = pathname === item.href || pathname.startsWith(`${item.href}/`);
      if (matches && (!best?.href || item.href.length > best.href.length)) best = item;
    }
  }
  return best;
}
