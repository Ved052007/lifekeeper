import { nanoid } from 'nanoid';
import { processingTransition } from './processing-state';

export interface DocumentTemplateDefinition {
  id: string;
  name: string;
  description: string;
  type: string;
  content: string;
  metadata: {
    complexityScore: number;
    urgencyLevel: 'low' | 'medium' | 'high' | 'critical';
    tags: string[];
  };
}

export interface CreateDocumentOptions {
  templateId?: string;
  autoSave?: boolean;
  generateInitialContent?: boolean;
}

const DEFAULT_TEMPLATES: DocumentTemplateDefinition[] = [
  {
    id: 'insurance-policy-summary',
    name: 'Insurance Policy Record',
    description: 'Structured template for health, auto, home, or life insurance policies.',
    type: 'INSURANCE',
    content:
      '<h1>Insurance Policy Summary</h1><h2>Policy Details</h2><p>Policy Number: </p><p>Provider: </p><p>Effective Date: </p><p>Renewal Date: </p><h2>Coverage & Deductibles</h2><p>Enter coverage terms here.</p>',
    metadata: {
      complexityScore: 4,
      urgencyLevel: 'medium',
      tags: ['insurance', 'policy', 'coverage'],
    },
  },
  {
    id: 'estate-planning-checklist',
    name: 'Estate & Legal Directive',
    description: 'Template for wills, power of attorney, and beneficiary directives.',
    type: 'LEGAL_ESTATE',
    content:
      '<h1>Estate & Legal Directive</h1><h2>Key Contacts & Executors</h2><p>Primary Executor: </p><p>Legal Counsel: </p><h2>Important Instructions</h2><p>Document locations and key instructions.</p>',
    metadata: {
      complexityScore: 7,
      urgencyLevel: 'high',
      tags: ['legal', 'estate', 'directive'],
    },
  },
  {
    id: 'gov-proposal-template',
    name: 'Executive Proposal & Brief',
    description: 'Formal structured proposal with executive summary and deliverables.',
    type: 'PROPOSAL',
    content:
      '<h1>Executive Proposal</h1><h2>1. Executive Summary</h2><p>Outline key objectives and value proposition.</p><h2>2. Scope & Deliverables</h2><p>Detail milestones and timelines.</p>',
    metadata: {
      complexityScore: 6,
      urgencyLevel: 'medium',
      tags: ['proposal', 'executive', 'deliverables'],
    },
  },
  {
    id: 'medical-care-record',
    name: 'Medical & Care Summary',
    description: 'Organize prescriptions, provider visits, and emergency contacts.',
    type: 'HEALTH_MEDICAL',
    content:
      '<h1>Medical & Care Summary</h1><h2>Primary Physicians</h2><p>Provider Name & Phone: </p><h2>Medications & Allergies</h2><p>List current medications and known allergies.</p>',
    metadata: {
      complexityScore: 5,
      urgencyLevel: 'high',
      tags: ['health', 'medical', 'care'],
    },
  },
];

export class DocumentCreatorService {
  private static instance: DocumentCreatorService;

  static getInstance(): DocumentCreatorService {
    if (!DocumentCreatorService.instance) {
      DocumentCreatorService.instance = new DocumentCreatorService();
    }
    return DocumentCreatorService.instance;
  }

  async getAvailableTemplates(): Promise<DocumentTemplateDefinition[]> {
    return DEFAULT_TEMPLATES;
  }

  async createDocument(
    request: {
      name?: string;
      type?: string;
      content?: string;
      organizationId: string;
      createdBy: string;
      tags?: string[];
      urgencyLevel?: 'low' | 'medium' | 'high' | 'critical';
      complexityScore?: number;
      isEditable?: boolean;
    },
    options: CreateDocumentOptions = {}
  ) {
    const id = nanoid();
    const docName = request.name?.trim() || 'Untitled Document';
    const docType = request.type || 'OTHER';
    const template = options.templateId
      ? DEFAULT_TEMPLATES.find((t) => t.id === options.templateId)
      : undefined;

    let bodyContent = request.content?.trim() || '';
    if (!bodyContent && template) {
      bodyContent = template.content;
    } else if (!bodyContent && options.generateInitialContent) {
      bodyContent = `<h1>${docName}</h1><p>Created in Lifekeeper Vault (${docType}).</p>`;
    }

    const plainText = bodyContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const size = Buffer.byteLength(bodyContent || docName, 'utf8');
    const summary = plainText ? plainText.slice(0, 240) : `${docName} (${docType})`;

    const headingMatch = bodyContent.match(/^#\s+([^\r\n]+)(?:\r?\n([\s\S]*))?$/);
    const sectionTitle = headingMatch ? headingMatch[1].trim() : request.name;
    const sectionContent = headingMatch
      ? ((headingMatch[2] ?? '').trim() || bodyContent)
      : (bodyContent || `<p>${request.name}</p>`);

    return {
      id,
      name: docName,
      type: docType,
      documentType: docType,
      organizationId: request.organizationId,
      uploadedById: request.createdBy,
      size,
      filePath: `/documents/${id}`,
      mimeType: 'text/html',
      extractedText: plainText,
      summary,
      securityClassification: 'INTERNAL' as const,
      workflowStatus: 'DRAFT' as const,
      content: {
        extractedText: plainText,
        summary,
        keywords: request.tags ?? [],
        sections: [
          {
            id: '1',
            title: sectionTitle,
            content: sectionContent,
            order: 1,
          },
        ],
        tables: [],
        images: [],
      },
      processing: processingTransition(
        { currentStatus: 'COMPLETED', progress: 100 },
        'COMPLETED',
        null,
        { progress: 100 }
      ),
      analysis: {
        urgencyLevel: request.urgencyLevel ?? template?.metadata.urgencyLevel ?? 'medium',
        complexityScore: request.complexityScore ?? template?.metadata.complexityScore ?? 5,
      },
      entities: { entities: [], totalCount: 0 },
      sharing: { permissions: [], share: null, shareViews: [], comments: [] },
      revisions: { revisions: [] },
      embeddings: { vectors: [] },
    };
  }
}
