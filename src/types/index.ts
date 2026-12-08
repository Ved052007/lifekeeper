import type { DataSourceId } from './global-enums';

export type UserRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'VIEWER';
export type Plan = 'STARTER' | 'PROFESSIONAL' | 'ENTERPRISE';

export interface Address {
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  country?: string;
}

export interface OrganizationSettings {
  [key: string]: unknown;
}

export interface OrganizationFeatures {
  [key: string]: unknown;
}

export interface User {
  id: string;
  clerkId: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  imageUrl?: string | null;
  role: UserRole;
  organizationId: string;
  timezone?: string | null;
  emailOptIn?: boolean;
  lastActiveAt?: Date | string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  deletedAt?: Date | string | null;
}

export interface Organization {
  id: string;
  name: string;
  slug: string;
  plan?: Plan;
  stripeCustomerId?: string | null;
  subscriptionStatus?: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'UNPAID' | string;
  planType?: string | null;
  billingEmail?: string | null;
  settings?: OrganizationSettings;
  features?: OrganizationFeatures;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  deletedAt?: Date | string | null;
}

export interface Profile {
  id: string;
  organizationId: string;
  createdById: string;
  updatedById?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  deletedAt?: Date | string | null;

  companyName: string;
  dbaName?: string | null;
  uei?: string | null;
  duns?: string | null;
  cageCode?: string | null;

  addressLine1?: string | null;
  addressLine2?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  country: string;

  primaryContactName?: string | null;
  primaryContactEmail?: string | null;
  primaryContactPhone?: string | null;
  website?: string | null;

  logoUrl?: string | null;
  bannerUrl?: string | null;
  contactProfileImageUrl?: string | null;

  businessType?: string | null;
  yearEstablished?: number | null;
  employeeCount?: string | null;
  annualRevenue?: string | null;

  primaryNaics?: string | null;
  secondaryNaics?: string[];
  certifications?: Record<string, any> | null;
  coreCompetencies?: string[];
  competencyDetails?: any;
  pastPerformance?: any;
  securityClearance?: string | null;

  brandVoice?: string | null;
  brandTone?: string | null;
  geographicPreferences?: any;
  organizationLevels?: string[];

  profileCompleteness: number;
  samGovSyncedAt?: Date | string | null;
  samGovData?: any;
  profileEmbeddings?: any;

  organization?: Organization;
  createdBy?: User;
  updatedBy?: User;
}

export interface SearchFilters {
  query?: string;
  naicsCodes?: string[];
  pscCodes?: string[];
  cfda?: string;
  agencies?: string[];
  sourceSystem?: string[];
  dataSources?: DataSourceId[];
  minValue?: number;
  maxValue?: number;
  fundingAmount?: number;
  deadline?: string;
  postedFrom?: string | Date;
  postedTo?: string | Date;
  states?: string[];
  performanceStates?: string[];
  performanceCountry?: string[];
  performanceCity?: string[];
  opportunityTypes?: string[];
  contractTypes?: string[];
  setAsideTypes?: string[];
  competitionTypes?: string[];
  securityClearances?: string[];
  procurementMethods?: string[];
  contractDurations?: string[];
  opportunityStatus?: string[];
  awardStatus?: string[];
  awardTypes?: string[];
  competencies?: string[];
  smallBusinessSetAside?: boolean;
  facilityClearanceReq?: boolean;
  personnelClearanceReq?: number;
  minConfidenceScore?: number;
  tags?: string[];
  securityClearanceRequired?: string[];
  [key: string]: unknown;
}

export interface SearchParams extends SearchFilters {
  sort?: string;
  order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
  dataProviders?: string[];
  excludeProviders?: string[];
  dataFreshness?: 'realtime' | 'today' | 'week' | 'month';
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
