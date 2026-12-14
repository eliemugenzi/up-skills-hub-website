'use client';

import { type CourseMode } from '@up-skills-hub/shared';
import { useTranslations } from 'next-intl';
import { createContext, type ReactNode, use, useState } from 'react';
import { SegmentedControl } from '@/components/ui/segmented-control';

type CourseModeState = {
  modes: CourseMode[];
  mode: CourseMode;
  setMode: (mode: CourseMode) => void;
};

const CourseModeContext = createContext<CourseModeState | null>(null);

/**
 * Holds the study mode picked on the course page (FR-CRD-02), so the toggle,
 * the summary card and the mobile apply bar all show the same mode and fee.
 */
export function CourseModeProvider({
  modes,
  children,
}: {
  modes: CourseMode[];
  children: ReactNode;
}) {
  const [mode, setMode] = useState<CourseMode>(modes[0] ?? 'online');
  return <CourseModeContext value={{ modes, mode, setMode }}>{children}</CourseModeContext>;
}

export function useCourseMode(): CourseModeState {
  const state = use(CourseModeContext);
  if (!state) throw new Error('useCourseMode must be used inside <CourseModeProvider>');
  return state;
}

/** Online / Onsite toggle; renders nothing when the course has one mode. */
export function CourseModeToggle({ className }: { className?: string }) {
  const t = useTranslations('CourseDetails');
  const common = useTranslations('Common');
  const { modes, mode, setMode } = useCourseMode();
  if (modes.length < 2) return null;
  return (
    <SegmentedControl
      label={t('modeLabel')}
      options={modes.map((value) => ({ value, label: common(`modes.${value}`) }))}
      value={mode}
      onChange={setMode}
      className={className}
    />
  );
}
