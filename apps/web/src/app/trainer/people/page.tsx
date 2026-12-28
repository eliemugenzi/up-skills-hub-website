import { MemberKind, formatDate } from '@up-skills-hub/shared';
import { Users } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { MemberId } from '@/components/admin/trainees/trainee-table';
import { KIND_TONES } from '@/components/admin/trainees/trainee-format';
import { UrlSearch } from '@/components/dashboard/url-search';
import { UrlSelect } from '@/components/dashboard/url-select';
import { getSubjectLabel } from '@/components/trainer/subject-label';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { getTrainerMe, listMyPeople } from '@/lib/data/trainer';
import { fromUrlValue, toUrlValue } from '@/lib/url-enum';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('TrainerArea.people');
  return { title: t('metaTitle'), robots: { index: false, follow: false } };
}

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

/**
 * TR2 My trainees & interns (SRD 5.2, FR-TRA-09): everyone assigned to the
 * signed-in trainer, with no contact details. Filters live in the URL. The
 * certificate status and "View request" columns arrive with requests (TR1).
 */
export default async function TrainerPeoplePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const [t, tKinds, people, me, label] = await Promise.all([
    getTranslations('TrainerArea.people'),
    getTranslations('AdminTrainees.kind'),
    listMyPeople(),
    getTrainerMe(),
    getSubjectLabel(),
  ]);
  const programLabel = (person: (typeof people)[number]) =>
    person.optionLabel ? `${person.programName} · ${person.optionLabel}` : person.programName;
  const programs = [...new Set(people.map(programLabel))].sort();
  const program = one(params.program) ?? '';
  const kind = fromUrlValue(Object.values(MemberKind), one(params.kind));
  const q = (one(params.q) ?? '').trim().toLowerCase();
  const shown = people.filter(
    (person) =>
      (!program || programLabel(person) === program) &&
      (!kind || person.kind === kind) &&
      (!q ||
        person.fullName.toLowerCase().includes(q) ||
        person.memberId.toLowerCase().includes(q)),
  );
  const status = (person: (typeof people)[number]) =>
    person.completedOn ? (
      <Badge tone="success">{t('completed', { date: formatDate(person.completedOn) })}</Badge>
    ) : (
      <Badge tone="info">{t('inProgress')}</Badge>
    );

  return (
    <div className="flex flex-col gap-xl px-lg py-2xl lg:px-2xl">
      <div className="flex flex-col gap-xs">
        <div className="flex flex-wrap items-center gap-md">
          <h1 className="text-h2-mobile text-on-surface lg:text-h1">{t('title')}</h1>
          <Badge tone="neutral">{t('count', { count: people.length })}</Badge>
        </div>
        <p className="text-body-md text-on-surface-variant">
          {me.subjects.length
            ? t('intro', { subjects: me.subjects.map(label).join(', ') })
            : t('introNone')}
        </p>
      </div>

      {people.length ? (
        <div className="grid gap-md rounded-lg border border-outline bg-surface p-md sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
          <UrlSelect
            id="people-program"
            name="program"
            label={t('programFilter')}
            className="lg:w-64"
            options={[
              { value: '', label: t('allPrograms') },
              ...programs.map((name) => ({ value: name, label: name })),
            ]}
          />
          <UrlSelect
            id="people-kind"
            name="kind"
            label={t('kindFilter')}
            className="lg:w-48"
            options={[
              { value: '', label: t('allKinds') },
              ...Object.values(MemberKind).map((value) => ({
                value: toUrlValue(value),
                label: tKinds(value),
              })),
            ]}
          />
          <UrlSearch
            id="people-search"
            label={t('searchLabel')}
            placeholder={t('searchPlaceholder')}
            className="w-full sm:col-span-2 lg:min-w-64 lg:flex-1"
          />
        </div>
      ) : null}

      {shown.length === 0 ? (
        <EmptyState
          icon={<Users strokeWidth={1.75} aria-hidden />}
          title={people.length ? t('emptySearchTitle') : t('emptyTitle')}
          description={people.length ? t('emptySearch') : t('emptyText')}
        />
      ) : (
        <>
          <div className="hidden overflow-x-auto rounded-lg border border-outline bg-surface lg:block">
            <table className="w-full text-left text-body-sm">
              <caption className="sr-only">{t('tableLabel')}</caption>
              <thead className="border-b border-outline bg-surface-alt text-overline text-on-surface-variant uppercase">
                <tr>
                  <th scope="col" className="px-lg py-md">
                    {t('columns.person')}
                  </th>
                  <th scope="col" className="px-md py-md">
                    {t('columns.program')}
                  </th>
                  <th scope="col" className="px-md py-md">
                    {t('columns.kind')}
                  </th>
                  <th scope="col" className="px-md py-md">
                    {t('columns.started')}
                  </th>
                  <th scope="col" className="px-md py-md">
                    {t('columns.status')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline">
                {shown.map((person) => (
                  <tr key={person.enrolmentId}>
                    <th scope="row" className="px-lg py-md text-left font-normal">
                      <div className="flex items-center gap-md">
                        <Avatar name={person.fullName} src={null} size="sm" />
                        <div className="flex flex-col items-start gap-xs">
                          <span className="text-label text-on-surface">{person.fullName}</span>
                          <MemberId value={person.memberId} />
                        </div>
                      </div>
                    </th>
                    <td className="px-md py-md text-on-surface">{programLabel(person)}</td>
                    <td className="px-md py-md">
                      <Badge tone={KIND_TONES[person.kind]}>{tKinds(person.kind)}</Badge>
                    </td>
                    <td className="px-md py-md whitespace-nowrap text-on-surface-variant">
                      {person.startedOn ? formatDate(person.startedOn) : '—'}
                    </td>
                    <td className="px-md py-md">{status(person)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="flex flex-col gap-sm lg:hidden">
            {shown.map((person) => (
              <li
                key={person.enrolmentId}
                className="flex flex-col gap-sm rounded-lg border border-outline bg-surface p-md"
              >
                <div className="flex flex-wrap items-center gap-sm">
                  <span className="text-label text-on-surface">{person.fullName}</span>
                  <Badge tone={KIND_TONES[person.kind]} className="ml-auto">
                    {tKinds(person.kind)}
                  </Badge>
                </div>
                <MemberId value={person.memberId} className="self-start" />
                <p className="text-body-sm text-on-surface">{programLabel(person)}</p>
                <div className="flex flex-wrap items-center gap-sm text-caption text-on-surface-variant">
                  {person.startedOn ? t('startedOn', { date: formatDate(person.startedOn) }) : null}
                  {status(person)}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
