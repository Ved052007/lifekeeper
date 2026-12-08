import type { DocumentSection } from '@/types/documents';

export function applySectionEdits<T extends Partial<DocumentSection> & { id: string; content?: string }>(
  sections: T[],
  sectionEdits: Record<string, string>
): T[] {
  if (!Array.isArray(sections)) return [];
  if (!sectionEdits || Object.keys(sectionEdits).length === 0) return sections;

  return sections.map((section) => {
    if (section.id && Object.prototype.hasOwnProperty.call(sectionEdits, section.id)) {
      return {
        ...section,
        content: sectionEdits[section.id],
      };
    }
    return section;
  });
}
