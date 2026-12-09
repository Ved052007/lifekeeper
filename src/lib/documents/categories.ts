export const MISCELLANEOUS_TAG = 'miscellaneous'

export interface LifeAdminCategoryMeta {
  id: string
  label: string
  selectLabel: string
  shortDesc: string
  badge: string
}

export const LIFE_ADMIN_CATEGORIES: LifeAdminCategoryMeta[] = [
  {
    id: 'INSURANCE',
    label: 'Insurance',
    selectLabel: 'Insurance (Health, Auto, Home, Life)',
    shortDesc: 'Auto, Home, Health, Life',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  {
    id: 'HEALTH_MEDICAL',
    label: 'Health & Medical',
    selectLabel: 'Health & Medical (Records, Rx, Labs)',
    shortDesc: 'Lab work, prescriptions',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  {
    id: 'LEGAL_ESTATE',
    label: 'Legal & Estate',
    selectLabel: 'Legal & Estate (Wills, Deeds, Contracts)',
    shortDesc: 'Wills, trusts, directives',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  {
    id: 'TAXES_FINANCE',
    label: 'Taxes & Finance',
    selectLabel: 'Taxes & Finance (W2, 1099, Returns)',
    shortDesc: 'Returns, 1099, investments',
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  {
    id: 'FAMILY_IDENTITY',
    label: 'Family & Vital',
    selectLabel: 'Family & Identity (Passports, IDs, Vital)',
    shortDesc: 'Passports, birth certs',
    badge: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  {
    id: 'PROPERTY_VEHICLE',
    label: 'Property & Vehicle',
    selectLabel: 'Property & Vehicle (Title, Leases)',
    shortDesc: 'Mortgage, deed, titles',
    badge: 'bg-stone-100 text-stone-800 border-stone-200',
  },
  {
    id: 'RECEIPTS_WARRANTIES',
    label: 'Warranties & Receipts',
    selectLabel: 'Receipts & Warranties (Electronics, Appliances)',
    shortDesc: 'Purchases, guarantees',
    badge: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  {
    id: 'EMPLOYMENT_CAREER',
    label: 'Employment',
    selectLabel: 'Employment & Career (Offers, Resumes)',
    shortDesc: 'Contracts, benefits',
    badge: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  {
    id: 'MISCELLANEOUS',
    label: 'Miscellaneous',
    selectLabel: 'Miscellaneous (General Records & Notes)',
    shortDesc: 'General records & notes',
    badge: 'bg-slate-100 text-slate-800 border-slate-200',
  },
  {
    id: 'OTHER',
    label: 'Other',
    selectLabel: 'Other (Uncategorized Documents)',
    shortDesc: 'Any other documents',
    badge: 'bg-warm-light text-warm-ink border-warm-border',
  },
]

const CATEGORY_META_BY_ID: Record<string, LifeAdminCategoryMeta> = Object.fromEntries(
  LIFE_ADMIN_CATEGORIES.map((item) => [item.id, item])
)

export function hasMiscellaneousTag(tags: unknown): boolean {
  if (!Array.isArray(tags)) return false
  return tags.some((tag) => typeof tag === 'string' && tag.trim().toLowerCase() === MISCELLANEOUS_TAG)
}

/** Map UI category selection (including 'MISCELLANEOUS') onto valid Prisma DocumentType + tags. */
export function resolveUploadCategory(
  uiCategory: string,
  tags: string[] = [],
  stripMiscellaneousWhenNonMisc = false
): { documentType: string; tags: string[] } {
  const cleaned = tags.filter(
    (tag) => typeof tag === 'string' && tag.trim().length > 0 && (!stripMiscellaneousWhenNonMisc || tag.trim().toLowerCase() !== MISCELLANEOUS_TAG)
  )
  if (uiCategory === 'MISCELLANEOUS') {
    const withMisc = cleaned.some((tag) => tag.trim().toLowerCase() === MISCELLANEOUS_TAG)
      ? cleaned
      : [...cleaned, MISCELLANEOUS_TAG]
    return { documentType: 'OTHER', tags: withMisc }
  }
  return {
    documentType: uiCategory || 'OTHER',
    tags: cleaned,
  }
}

/** Determine UI category key from persisted documentType and tags. */
export function resolveUiCategory(documentType?: string | null, tags?: unknown): string {
  if ((!documentType || documentType === 'OTHER') && hasMiscellaneousTag(tags)) {
    return 'MISCELLANEOUS'
  }
  return documentType || 'OTHER'
}

export function getCategoryMeta(documentType?: string | null, tags?: unknown): LifeAdminCategoryMeta {
  const key = resolveUiCategory(documentType, tags)
  return CATEGORY_META_BY_ID[key] ?? CATEGORY_META_BY_ID.OTHER
}
