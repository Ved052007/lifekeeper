export const ALLOWED_FILE_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
] as const

export const MAX_FILE_SIZE = 50 * 1024 * 1024 // 50MB

export const UI_CONSTANTS = {
  DEFAULT_PAGE_SIZE: 25,
  MAX_PAGE_SIZE: 100,
  DEBOUNCE_MS: 300,
  TOAST_DURATION_MS: 4000,
  MAX_FILE_SIZE_MB: 50,
  ROOT_FOLDER_ID: 'root',
  DRAG_EFFECT_MOVE: 'move',
} as const

export const TREE_OPERATIONS = {
  CREATE_FOLDER: 'create_folder',
  UPDATE_FOLDER: 'update_folder',
  DELETE_FOLDER: 'delete_folder',
  MOVE_FOLDER: 'move_folder',
  CREATE_DOCUMENT: 'create_document',
  UPDATE_DOCUMENT: 'update_document',
  DELETE_DOCUMENT: 'delete_document',
  MOVE_DOCUMENT: 'move_document',
  UPLOAD_FILE: 'upload_file',
  UPDATE_DOCUMENT_METADATA: 'update_document_metadata',
  DRAG_DROP_BLOCKED: 'drag_drop_blocked',
} as const

export const DOCUMENT_TYPES = {
  INSURANCE: 'INSURANCE',
  HEALTH_MEDICAL: 'HEALTH_MEDICAL',
  LEGAL_ESTATE: 'LEGAL_ESTATE',
  TAXES_FINANCE: 'TAXES_FINANCE',
  FAMILY_IDENTITY: 'FAMILY_IDENTITY',
  PROPERTY_VEHICLE: 'PROPERTY_VEHICLE',
  RECEIPTS_WARRANTIES: 'RECEIPTS_WARRANTIES',
  EMPLOYMENT_CAREER: 'EMPLOYMENT_CAREER',
  OTHER: 'OTHER',
  PROPOSAL: 'PROPOSAL',
  CONTRACT: 'CONTRACT',
  CERTIFICATION: 'CERTIFICATION',
  COMPLIANCE: 'COMPLIANCE',
  TEMPLATE: 'TEMPLATE',
  PDF: 'PDF',
  WORD: 'WORD',
  EXCEL: 'EXCEL',
  POWERPOINT: 'POWERPOINT',
  IMAGE: 'IMAGE',
  VIDEO: 'VIDEO',
  AUDIO: 'AUDIO',
  ARCHIVE: 'ARCHIVE',
} as const

export const EDITOR_KEYWORDS = [
  'contract',
  'policy',
  'insurance',
  'agreement',
  'invoice',
  'receipt',
  'warranty',
  'medical',
  'tax',
  'estate',
  'deed',
  'title',
]
