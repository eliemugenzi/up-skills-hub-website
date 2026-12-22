import type { Program } from '@up-skills-hub/shared';

/**
 * Program search (FR-CRS-02), shared by the Programs page, the Home search
 * box and the registration form's program picker. A program matches when
 * every word of the query appears in its name, description, category,
 * levels or exams, skills, tools or jobs, ignoring case, accents,
 * punctuation and word order ("excel business" finds "Microsoft Excel for
 * Business", "ielts" finds "English Exam Preparation").
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('en')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Everything a program can be found by, normalised once. */
export function programKeywords(program: Program, categoryLabel: string): string {
  const parts =
    program.kind === 'INTERNSHIP'
      ? [
          program.name,
          program.shortDescription,
          categoryLabel,
          ...program.levels.map((l) => l.level),
        ]
      : [
          program.name,
          program.shortDescription,
          categoryLabel,
          ...(program.options?.items.map((item) => item.label) ?? []),
          ...program.skillsLearned,
          ...program.tools,
          ...program.jobs,
        ];
  return normalizeSearchText(parts.join(' '));
}

/** True when every word of `query` occurs in `keywords` (an empty query matches everything). */
export function matchesQuery(keywords: string, query: string): boolean {
  const words = normalizeSearchText(query).split(' ').filter(Boolean);
  return words.every((word) => keywords.includes(word));
}

/**
 * How well a program's name matches the search, for ordering results:
 * 0 when the name holds every word, 1 when it holds some, 2 when only other
 * text matched (or there is no search).
 */
export function nameRelevance(name: string, query: string): 0 | 1 | 2 {
  const words = normalizeSearchText(query).split(' ').filter(Boolean);
  if (!words.length) return 2;
  const normalizedName = normalizeSearchText(name);
  const found = words.filter((word) => normalizedName.includes(word)).length;
  return found === words.length ? 0 : found > 0 ? 1 : 2;
}
