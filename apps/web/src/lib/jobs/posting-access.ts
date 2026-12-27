import 'server-only';
import { Role, type SessionUser } from '@up-skills-hub/shared';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth/session';

/**
 * Who may open the posting pages (M5–M7). Visitors sign in as an employer
 * and come back to `path`; trainees and admins get `null`, and the page
 * explains that only employers post tasks. The API checks the role again.
 */
export async function employerForPosting(path: string): Promise<SessionUser | null> {
  const user = await getSession();
  if (!user) {
    redirect(`/login?${new URLSearchParams({ as: 'employer', next: path }).toString()}`);
  }
  if (user.mustChangePassword) redirect('/first-login');
  return user.role === Role.EMPLOYER ? user : null;
}
