import { z } from 'zod';

export const IdParamSchema = z.object({
  id: z.string().min(1),
});

export const OrganizationCreateSchema = z
  .object({
    name: z.string().min(1).max(200),
    slug: z.string().min(1).max(200).optional(),
    billingEmail: z.string().email().optional().nullable(),
    planType: z.string().optional().nullable(),
    settings: z.record(z.string(), z.any()).optional(),
    features: z.record(z.string(), z.any()).optional(),
  })
  .passthrough();

export const OrganizationUpdateSchema = OrganizationCreateSchema.partial();

export const ProfileUpdateSchema = z
  .object({
    companyName: z.string().optional(),
    dbaName: z.string().optional().nullable(),
    uei: z.string().optional().nullable(),
    duns: z.string().optional().nullable(),
    cageCode: z.string().optional().nullable(),
    addressLine1: z.string().optional().nullable(),
    addressLine2: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    state: z.string().optional().nullable(),
    zipCode: z.string().optional().nullable(),
    country: z.string().optional(),
    primaryContactName: z.string().optional().nullable(),
    primaryContactEmail: z.string().optional().nullable(),
    primaryContactPhone: z.string().optional().nullable(),
    website: z.string().optional().nullable(),
    businessType: z.string().optional().nullable(),
    yearEstablished: z.number().optional().nullable(),
    employeeCount: z.string().optional().nullable(),
    annualRevenue: z.string().optional().nullable(),
    primaryNaics: z.string().optional().nullable(),
    secondaryNaics: z.array(z.string()).optional(),
    certifications: z.any().optional(),
    coreCompetencies: z.array(z.string()).optional(),
    competencyDetails: z.any().optional(),
    pastPerformance: z.any().optional(),
    securityClearance: z.string().optional().nullable(),
    brandVoice: z.string().optional().nullable(),
    brandTone: z.string().optional().nullable(),
    geographicPreferences: z.any().optional(),
    organizationLevels: z.array(z.string()).optional(),
  })
  .passthrough();

export const UserUpdateSchema = z.strictObject({
  firstName: z.string().trim().min(1).max(200).optional().nullable(),
  lastName: z.string().trim().min(1).max(200).optional().nullable(),
  timezone: z.string().trim().min(1).max(128).refine(zone => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  }, 'Unknown timezone').optional().nullable(),
  emailOptIn: z.boolean().optional(),
}).refine(value => Object.keys(value).length > 0, 'No preferences supplied');

export function createValidationError(error: z.ZodError) {
  return {
    success: false,
    error: 'Validation error',
    details: error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
      code: issue.code,
    })),
  };
}
