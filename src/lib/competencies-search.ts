import type { CompetencyWithCategory } from '@/types/competencies';

export interface SearchResult extends CompetencyWithCategory {
  score?: number;
  matchedFields?: string[];
}

export interface SearchCompetenciesOptions {
  query: string;
  categoryFilter?: string[];
  functionalAreaFilter?: string[];
  complexityLevelFilter?: string[];
  limit?: number;
}

export function searchCompetencies(
  competencies: CompetencyWithCategory[],
  options: SearchCompetenciesOptions
): {
  results: SearchResult[];
  stats: {
    totalResults: number;
    categoryBreakdown: Record<string, number>;
    functionalAreaBreakdown: Record<string, number>;
    complexityBreakdown: Record<string, number>;
  };
} {
  const q = (options.query || '').trim().toLowerCase();
  const limit = options.limit ?? 50;

  let filtered = competencies.filter((c) => {
    if (
      options.categoryFilter?.length &&
      !options.categoryFilter.includes(c.categoryName)
    ) {
      return false;
    }
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.pscCode.toLowerCase().includes(q) ||
      c.description.toLowerCase().includes(q) ||
      c.categoryName.toLowerCase().includes(q) ||
      c.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });

  filtered = filtered.slice(0, limit);
  const categoryBreakdown: Record<string, number> = {};
  for (const item of filtered) {
    categoryBreakdown[item.categoryName] =
      (categoryBreakdown[item.categoryName] || 0) + 1;
  }

  return {
    results: filtered.map((c) => ({ ...c, score: 1 })),
    stats: {
      totalResults: filtered.length,
      categoryBreakdown,
      functionalAreaBreakdown: {},
      complexityBreakdown: {},
    },
  };
}

export function getPopularCompetencies(
  competencies: CompetencyWithCategory[],
  limit = 10
): CompetencyWithCategory[] {
  return competencies.slice(0, limit);
}

export function getSearchSuggestions(
  competencies: CompetencyWithCategory[],
  query: string,
  limit = 5
): string[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const suggestions = new Set<string>();
  for (const c of competencies) {
    for (const kw of c.keywords || []) {
      if (kw.toLowerCase().includes(q)) suggestions.add(kw);
      if (suggestions.size >= limit) break;
    }
    if (suggestions.size >= limit) break;
  }
  return Array.from(suggestions);
}
