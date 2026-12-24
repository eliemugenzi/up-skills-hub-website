import { redirect } from 'next/navigation';

/** AD9 Site content opens on its first section, the Home hero. */
export default function AdminContentPage() {
  redirect('/admin/content/hero');
}
