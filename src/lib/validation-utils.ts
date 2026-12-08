export interface ValidationConfig {
  realTimeValidation?: boolean;
  debounceMs?: number;
  strictMode?: boolean;
}

export interface ValidationContext {
  organizationId?: string;
  userId?: string;
  [key: string]: any;
}

export interface ValidationError {
  field: string;
  message: string;
  severity: 'error' | 'warning' | 'suggestion';
  code: string;
}

export interface FieldValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
  suggestions: ValidationError[];
  score: number;
}

export interface FormValidationResult {
  isValid: boolean;
  overallScore: number;
  fieldResults: Record<string, FieldValidationResult>;
  errors: ValidationError[];
  warnings: ValidationError[];
  suggestions: ValidationError[];
  nextSteps: string[];
}

function okResult(score = 100): FieldValidationResult {
  return { isValid: true, errors: [], warnings: [], suggestions: [], score };
}

function errResult(
  field: string,
  message: string,
  code = 'INVALID_VALUE'
): FieldValidationResult {
  return {
    isValid: false,
    errors: [{ field, message, severity: 'error', code }],
    warnings: [],
    suggestions: [],
    score: 0,
  };
}

export class FieldValidator {
  constructor(
    public config: ValidationConfig = {},
    public context: ValidationContext = {}
  ) {}

  validateCompanyName(value: any): FieldValidationResult {
    if (!value || typeof value !== 'string' || !value.trim()) {
      return errResult('companyName', 'Name is required', 'REQUIRED');
    }
    return okResult(100);
  }

  validateEmail(value: any): FieldValidationResult {
    if (!value) return okResult(50);
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value));
    return valid
      ? okResult(100)
      : errResult('primaryContactEmail', 'Invalid email format', 'INVALID_EMAIL');
  }

  validateNaicsCode(value: any): FieldValidationResult {
    if (!value) return okResult(50);
    return /^\d{6}$/.test(String(value))
      ? okResult(100)
      : errResult('primaryNaics', 'NAICS code must be 6 digits', 'INVALID_NAICS');
  }

  validateUEI(value: any): FieldValidationResult {
    if (!value) return okResult(50);
    return /^[A-Za-z0-9]{12}$/.test(String(value))
      ? okResult(100)
      : errResult('uei', 'UEI must be 12 alphanumeric characters', 'INVALID_UEI');
  }

  validatePhoneNumber(value: any): FieldValidationResult {
    if (!value) return okResult(50);
    return String(value).replace(/\D/g, '').length >= 7
      ? okResult(100)
      : errResult('primaryContactPhone', 'Invalid phone number', 'INVALID_PHONE');
  }

  validateStateCode(value: any): FieldValidationResult {
    if (!value) return okResult(50);
    return String(value).trim().length >= 2
      ? okResult(100)
      : errResult('state', 'Invalid state code', 'INVALID_STATE');
  }

  validateZipCode(value: any): FieldValidationResult {
    if (!value) return okResult(50);
    return /^\d{5}(-\d{4})?$/.test(String(value))
      ? okResult(100)
      : errResult('zipCode', 'Invalid ZIP code', 'INVALID_ZIP');
  }
}

export class FormValidator {
  private fieldValidator: FieldValidator;

  constructor(config: ValidationConfig = {}, context: ValidationContext = {}) {
    this.fieldValidator = new FieldValidator(config, context);
  }

  async validateProfileForm(data: any): Promise<FormValidationResult> {
    const fieldResults: Record<string, FieldValidationResult> = {
      companyName: this.fieldValidator.validateCompanyName(data?.companyName),
      primaryContactEmail: this.fieldValidator.validateEmail(
        data?.primaryContactEmail
      ),
    };
    const errors = Object.values(fieldResults).flatMap((r) => r.errors);
    const warnings = Object.values(fieldResults).flatMap((r) => r.warnings);
    const suggestions = Object.values(fieldResults).flatMap((r) => r.suggestions);
    const scores = Object.values(fieldResults).map((r) => r.score);
    const overallScore = scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 100;
    return {
      isValid: errors.length === 0,
      overallScore,
      fieldResults,
      errors,
      warnings,
      suggestions,
      nextSteps: [],
    };
  }

  async validateOrganizationForm(data: any): Promise<FormValidationResult> {
    return this.validateProfileForm(data);
  }
}

export function debounceValidation<T extends (...args: any[]) => Promise<any>>(
  fn: T,
  wait = 300
): (...args: Parameters<T>) => Promise<Awaited<ReturnType<T>>> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) =>
    new Promise((resolve, reject) => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        fn(...args).then(resolve).catch(reject);
      }, wait);
    });
}
