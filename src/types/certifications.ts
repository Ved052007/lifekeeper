export type CertificationStatus = 'active' | 'pending' | 'expired' | 'revoked';

export interface UserCertification {
  id: string;
  certificationId: string;
  name?: string;
  status: CertificationStatus;
  isActivated: boolean;
  verificationStatus?: 'verified' | 'unverified' | 'pending';
  obtainedDate?: string;
  expirationDate?: string;
  certificateNumber?: string;
  issuingAuthority?: string;
  notes?: string;
}

export interface CertificationFormData {
  certificationId: string;
  name?: string;
  status?: CertificationStatus;
  isActivated?: boolean;
  obtainedDate?: string;
  expirationDate?: string;
  certificateNumber?: string;
  issuingAuthority?: string;
  notes?: string;
}

export interface GovCertificationDefinition {
  id: string;
  name: string;
  fullName: string;
  description: string;
  issuingAgency: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  applicableIndustries: string[];
  tags: string[];
  isActive: boolean;
  categoryName?: string;
}

export interface GovCertificationDatabase {
  certificationCategories: Array<{
    id: string;
    name: string;
    certifications: GovCertificationDefinition[];
  }>;
}

export function isExpiringSoon(
  cert: UserCertification,
  daysThreshold = 30
): boolean {
  if (!cert.expirationDate) return false;
  const exp = new Date(cert.expirationDate).getTime();
  if (Number.isNaN(exp)) return false;
  const now = Date.now();
  const diffDays = (exp - now) / (1000 * 60 * 60 * 24);
  return diffDays > 0 && diffDays <= daysThreshold;
}

export function isExpired(cert: UserCertification): boolean {
  if (!cert.expirationDate) return false;
  const exp = new Date(cert.expirationDate).getTime();
  if (Number.isNaN(exp)) return false;
  return exp < Date.now();
}

export function calculateCertificationCompleteness(
  certifications: UserCertification[]
): number {
  if (!certifications || certifications.length === 0) return 0;
  const active = certifications.filter((c) => c.status === 'active').length;
  return Math.min(100, Math.round((active / Math.max(certifications.length, 1)) * 100));
}
