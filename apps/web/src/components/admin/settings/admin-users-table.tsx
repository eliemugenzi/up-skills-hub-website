import { type AdminUser, type AdminUserStatus, formatDate } from '@up-skills-hub/shared';
import { getTranslations } from 'next-intl/server';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { AdminUserActions } from './admin-user-actions';

const STATUS_TONES: Record<AdminUserStatus, BadgeTone> = {
  ACTIVE: 'success',
  INVITED: 'info',
  DEACTIVATED: 'neutral',
};

/**
 * AD11 Admin users: a table on wide screens, cards on phones. Actions sit on
 * each row (there is no detail page for staff accounts).
 */
export async function AdminUsersTable({ users }: { users: AdminUser[] }) {
  const t = await getTranslations('AdminSettings.users');
  const nameOf = (user: AdminUser) => user.name ?? user.email.split('@')[0]!;
  const lastSignIn = (user: AdminUser) =>
    user.lastLoginAt ? formatDate(user.lastLoginAt) : t('never');
  const target = (user: AdminUser) => ({
    id: user.id,
    name: nameOf(user),
    email: user.email,
    status: user.status,
    isYou: user.isYou,
  });
  const status = (user: AdminUser) => (
    <Badge tone={STATUS_TONES[user.status]}>{t(`statuses.${user.status}`)}</Badge>
  );
  const name = (user: AdminUser) => (
    <>
      {user.name ?? (
        <span className="font-normal text-on-surface-variant italic">{t('noName')}</span>
      )}
      {user.isYou ? (
        <Badge tone="skill" className="ml-sm align-middle">
          {t('you')}
        </Badge>
      ) : null}
    </>
  );

  return (
    <>
      <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
        <table className="w-full text-left">
          <caption className="sr-only">{t('tableLabel')}</caption>
          <thead className="border-b border-outline bg-surface-alt">
            <tr className="text-overline text-on-surface-variant uppercase">
              <th scope="col" className="px-md py-md">
                {t('name')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('email')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('lastSignIn')}
              </th>
              <th scope="col" className="px-md py-md">
                {t('status')}
              </th>
              <th scope="col" className="px-md py-md text-right">
                <span className="sr-only">{t('actions')}</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline">
            {users.map((user) => (
              <tr key={user.id} className="text-body-sm text-on-surface">
                <th scope="row" className="px-md py-md text-label font-semibold">
                  {name(user)}
                </th>
                <td className="px-md py-md break-all">{user.email}</td>
                <td className="px-md py-md tabular-nums whitespace-nowrap">{lastSignIn(user)}</td>
                <td className="px-md py-md">{status(user)}</td>
                <td className="px-md py-md text-right">
                  <AdminUserActions user={target(user)} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="flex flex-col gap-md lg:hidden">
        {users.map((user) => (
          <li
            key={user.id}
            className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-lg"
          >
            <span className="flex flex-wrap items-center justify-between gap-sm">
              <span className="text-label font-semibold text-on-surface">{name(user)}</span>
              {status(user)}
            </span>
            <span className="text-body-sm break-all text-on-surface-variant">{user.email}</span>
            <span className="text-caption text-on-surface-variant">
              {t('lastSignIn')}: {lastSignIn(user)}
            </span>
            <div className="pt-xs">
              <AdminUserActions user={target(user)} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
