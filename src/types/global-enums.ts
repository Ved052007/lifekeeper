export type DataSourceId = string;

export interface DataSourceInfo {
  id: DataSourceId;
  name: string;
  description: string;
  category: 'government' | 'commercial' | 'internal';
  reliability: number;
  isRealTime: boolean;
  isExternal: boolean;
}

export const DATA_SOURCE: Record<string, DataSourceInfo> = {
  SAM_GOV: {
    id: 'SAM_GOV',
    name: 'SAM.gov',
    description: 'Official U.S. government contract opportunities and entity registrations',
    category: 'government',
    reliability: 99,
    isRealTime: true,
    isExternal: true,
  },
  USASPENDING: {
    id: 'USASPENDING',
    name: 'USAspending.gov',
    description: 'Federal award and contract spending database',
    category: 'government',
    reliability: 98,
    isRealTime: false,
    isExternal: true,
  },
  GRANTS_GOV: {
    id: 'GRANTS_GOV',
    name: 'Grants.gov',
    description: 'Federal grant opportunities portal',
    category: 'government',
    reliability: 97,
    isRealTime: true,
    isExternal: true,
  },
  INTERNAL: {
    id: 'INTERNAL',
    name: 'Lifekeeper Vault',
    description: 'Internal organization document vault',
    category: 'internal',
    reliability: 100,
    isRealTime: true,
    isExternal: false,
  },
};

export function getDataSourcesByCategory(
  category: DataSourceInfo['category']
): DataSourceInfo[] {
  return Object.values(DATA_SOURCE).filter((source) => source.category === category);
}
