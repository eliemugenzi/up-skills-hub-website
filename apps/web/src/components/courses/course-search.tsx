'use client';

import { Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/ui/input';
import { useCourseParams } from './use-course-params';

/** How long typing must pause before the results update. */
export const SEARCH_DEBOUNCE_MS = 300;

/** "Search courses" (FR-CRS-02): filters by course name through `?q=`. */
export function CourseSearch() {
  const t = useTranslations('Courses.filters');
  const { get, setParam } = useCourseParams();
  const urlValue = get('q') ?? '';
  const [value, setValue] = useState(urlValue);
  const [syncedUrlValue, setSyncedUrlValue] = useState(urlValue);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // The debounced update must use the latest URL, not the one from when typing began.
  const setParamRef = useRef(setParam);
  useEffect(() => {
    setParamRef.current = setParam;
  }, [setParam]);

  // The URL can change without typing (e.g. "Clear filters"): show its value.
  if (urlValue !== syncedUrlValue) {
    setSyncedUrlValue(urlValue);
    if (urlValue !== value.trim()) setValue(urlValue);
  }

  useEffect(() => () => clearTimeout(timer.current), []);

  function update(next: string) {
    setValue(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(
      () => setParamRef.current('q', next.trim() || null),
      SEARCH_DEBOUNCE_MS,
    );
  }

  return (
    <form
      role="search"
      className="w-full lg:w-90"
      onSubmit={(event) => {
        event.preventDefault();
        clearTimeout(timer.current);
        setParam('q', value.trim() || null);
      }}
    >
      <label htmlFor="course-search" className="sr-only">
        {t('searchLabel')}
      </label>
      <Input
        id="course-search"
        type="search"
        name="q"
        value={value}
        onChange={(event) => update(event.target.value)}
        placeholder={t('searchPlaceholder')}
        autoComplete="off"
        maxLength={80}
        prefix={<Search strokeWidth={1.75} aria-hidden />}
      />
    </form>
  );
}
