import type { AIProcessingData } from './document-processing-result';
import { jsonObject, processingJson, processingSnapshot, processingTransition, processingTransaction, mergeProcessingEvents } from '@/lib/documents/processing-state';
import { fileProcessor, isLegacyOcrPlaceholder, isLikelyBinaryGarbage } from '@/lib/file-processing'
import { DocumentSection, ProcessingStatus, DocumentContent } from '@/types/documents'
import { prisma } from '@/lib/db'
import { documentSectionsAnalyzer } from '@/lib/ai/services/document-sections-analyzer'
import { contentIntegrator } from './services/content-integrator'
import { ResponseValidators } from '@/lib/ai/utils/response-validators'

/**
 * Document Processing Service
 *
 * Leverages existing file processing from chat functionality to extract text,
 * then uses AI (via existing AIServiceManager and PromptLibrary) to organize
 * content into structured document sections and metadata.
 */
export class DocumentProcessor {

  constructor() {
    // File extraction and basic structure preparation.
  }

  /**
   * Basic processing: Only text extraction and document sections (6 simple steps)
   * Used for file uploads to get basic structure without full AI analysis
   */
  async processDocumentBasic(
    documentId: string,
    organizationId: string,
    runId: string,
    onProgress?: (step: string, progress: number) => void
  ): Promise<{
    success: boolean
    skipped?: boolean
    aiData?: AIProcessingData
    error?: string
  }> {
    if (!documentId || !organizationId || !runId) return { success: false, error: 'Missing processing scope' }
    try {
      const document = await prisma.document.findFirst({
        where: { id: documentId, organizationId, deletedAt: null, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } },
      })
      const current = processingSnapshot(document?.processing)
      if (!document || current.runId !== runId || current.currentStatus !== 'PROCESSING') {
        return { success: false, skipped: true }
      }

      if (!document.filePath && !document.extractedText?.trim()) {
        return { success: false, error: 'No file or extracted text attached to document' }
      }

      // STEP 1/6: Extract text from file (17%)
      onProgress?.('Step 1/6: Extracting text from file', 17)

      let extractionResult: { success: boolean; text?: string; metadata?: any; error?: string }

      // Check if document already has valid extracted text (reject corrupt binary streams & legacy OCR placeholders)
      const hasCleanText =
        document.extractedText &&
        document.extractedText.trim().length > 0 &&
        !isLikelyBinaryGarbage(document.extractedText) &&
        !isLegacyOcrPlaceholder(document.extractedText);

      if (hasCleanText) {
        extractionResult = {
          success: true,
          text: document.extractedText,
          metadata: document.content || {}
        }
      } else if (document.filePath) {
        extractionResult = await this.extractTextFromFile(document.filePath, document.mimeType, document.organizationId)
      } else {
        return { success: false, error: 'No file path available' }
      }

      if (!extractionResult.success) {
        return { success: false, error: extractionResult.error }
      }

      // STEP 2/6: Organize document sections (33%)
      onProgress?.('Step 2/6: Organizing document sections', 33)

      let sectionsResult: { success: boolean; sections?: any[]; error?: string }

      // Check if document already has sections from previous processing
      const existingSections = (document.content as any)?.sections
      if (existingSections && Array.isArray(existingSections) && existingSections.length > 0) {
        sectionsResult = {
          success: true,
          sections: existingSections
        }
      } else {
        sectionsResult = await documentSectionsAnalyzer.analyzeSections(
          extractionResult.text!,
          document.name,
          document.documentType
        )
      }

      if (!sectionsResult.success || !sectionsResult.sections) {
        return { success: false, error: 'Section extraction failed' }
      }

      // STEP 3/6: Extract basic keywords (50%)
      onProgress?.('Step 3/6: Extracting basic keywords', 50)
      const keywords = ResponseValidators.extractKeywords(extractionResult.text!, 10);

      // STEP 4/6: Calculate basic quality scores (67%)
      onProgress?.('Step 4/6: Calculating basic quality scores', 67)
      const qualityScore = this.calculateQualityScore(extractionResult.text!);
      const readabilityScore = this.calculateReadabilityScore(extractionResult.text!);

      // STEP 5/6: Prepare document data (83%)
      onProgress?.('Step 5/6: Preparing document data', 83)

      const aiData: AIProcessingData = {
        status: {
          status: ProcessingStatus.COMPLETED,
          progress: 100,
          startedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
          retryCount: 0
        },
        content: {
          extractedText: extractionResult.text!,
          summary: '', // Empty - will be filled during full analysis
          keywords,
          keyPoints: [], // Empty - will be filled during full analysis
          actionItems: [], // Empty - will be filled during full analysis
          questions: [] // Empty - will be filled during full analysis
        },
        structure: {
          sections: sectionsResult.sections,
          tables: extractionResult.metadata?.tables || [],
          images: extractionResult.metadata?.images || [],
          ocrResults: extractionResult.metadata?.ocrResults || []
        },
        analysis: {
          qualityScore,
          readabilityScore,
          complexityMetrics: {
            readabilityScore
          },
          entities: [], // Empty - will be filled during full analysis
          scoringMethod: 'text-statistics',
          suggestions: [] // Empty - will be filled during full analysis
        },
        processedAt: new Date().toISOString(),
        modelVersion: 'basic-processing-v2.0',
        processingHistory: [
          {
            timestamp: new Date().toISOString(),
            event: 'Basic processing completed - Ready for full analysis',
            success: true
          }
        ]
      }

      // STEP 6/6: Save results (100%)
      onProgress?.('Step 6/6: Save results - Basic processing complete', 100)
      const committed = await this.updateDocumentWithAIData(documentId, aiData, extractionResult.text!, runId, document)
      if (!committed) return { success: false, skipped: true }

      return { success: true, aiData }

    } catch {
      const message = 'Basic document processing failed'
      console.error(message)
      // The job failure callback owns the terminal transition after retries.
      return { success: false, error: message }
    }
  }

  /**
   * Extract text from file using existing file processing service
   */
  private async extractTextFromFile(filePath: string, mimeType: string, organizationId: string): Promise<{
    success: boolean
    text?: string
    metadata?: any
    error?: string
  }> {
    try {
      const { downloadFileWithFallback } = await import('@/lib/storage/path-utils');
      const { data } = await downloadFileWithFallback(filePath, organizationId);
      if (!data) return { success: false, error: 'Document file is unavailable' };
      const fileBuffer = Buffer.from(await data.arrayBuffer());

      const result = await fileProcessor.processFileWithFallback(
        fileBuffer,
        mimeType,
        {
          maxTextLength: 10 * 1024 * 1024, // 10MB max - significantly increased
          extractMetadata: true,
          timeout: 120000, // 120 seconds for document processing
          preserveFormatting: true, // Preserve original formatting
        }
      )

      if (!result.success) {
        return { success: false, error: 'File processing failed' };
      }

      return {
        success: true,
        text: result.text,
        metadata: result.metadata
      }

    } catch {
      return { success: false, error: 'File extraction unavailable' };
    }
  }

  /**
   * Convert simple DocumentSection objects to complex DocumentContent.sections format
   */
  private convertSectionsToDocumentContent(sections: DocumentSection[]): DocumentContent['sections'] {
    return sections.map((section, index) => ({
      id: section.id ?? crypto.randomUUID(),
      title: section.title,
      content: section.content,
      pageNumber: section.pageNumber || null,
      sectionOrder: index + 1,
      sectionType: 'content',
      parentId: null,
      level: 1
    }))
  }

  /**
   * Update document with AI data and related models
   */
  private async updateDocumentWithAIData(
    documentId: string,
    aiData: AIProcessingData,
    extractedText: string,
    expectedRunId: string,
    sourceDocument: { organizationId: string; filePath: string | null; extractedText: string | null; content: unknown }
  ): Promise<boolean> {

    // Convert simple sections to the complex DocumentContent format
    const convertedSections = aiData.structure?.sections ?
      this.convertSectionsToDocumentContent(aiData.structure.sections) : []

    // Convert processing history to the expected DocumentProcessing format
    const processingEvents = aiData.processingHistory?.map((historyItem, index) => ({
      id: `event-${Date.now()}-${index}`,
      userId: null, // System-generated events
      event: historyItem.event,
      eventType: historyItem.success === false ? 'FAILED' : index === aiData.processingHistory.length - 1 ? 'COMPLETED' : 'PROGRESS', // Default to completed for successful events
      success: historyItem.success,
      error: historyItem.success === false ? (historyItem.details || 'Processing failed') : null,
      timestamp: historyItem.timestamp,
      duration: null,
      metadata: historyItem.details ? { details: historyItem.details } : null
    })) || []

    return processingTransaction(prisma, async (tx) => {
      const where = { id: documentId, organizationId: sourceDocument.organizationId, deletedAt: null }
      const current = await tx.document.findFirst({
        where: { ...where, workflowStatus: { notIn: ['ARCHIVED', 'REJECTED'] } },
        select: { filePath: true, processing: true, embeddings: true, extractedText: true, analysis: true, content: true, summary: true },
      })
      if (!current) return false
      const snapshot = processingSnapshot(current.processing)
      if (snapshot.runId !== expectedRunId || snapshot.currentStatus !== 'PROCESSING') return false
      if (current.filePath !== sourceDocument.filePath || current.extractedText !== sourceDocument.extractedText ||
        JSON.stringify(current.content) !== JSON.stringify(sourceDocument.content)) throw new Error('Document changed during processing')
      const completed = processingTransition(snapshot, 'COMPLETED')
      const content = jsonObject(current.content);
      await tx.document.update({
        where,
        data: {
          // Split aiData into correct JSON fields with proper structure
          processing: processingJson({ ...completed, events: mergeProcessingEvents(completed.events, processingEvents) }),
          content: {
            ...content,
            extractedText: aiData.content.extractedText,
            summary: aiData.content.summary || current.summary || '',
            keywords: aiData.content.keywords,
            keyPoints: content.keyPoints ?? [],
            actionItems: content.actionItems ?? [],
            questions: content.questions ?? [],
            // Convert sections to the expected format
            sections: convertedSections,
            tables: aiData.structure?.tables?.map(processingJson) ?? [],
            images: aiData.structure?.images?.map(processingJson) ?? []
          },
          analysis: { ...jsonObject(current.analysis), qualityScore: aiData.analysis.qualityScore, readabilityScore: aiData.analysis.readabilityScore, complexityMetrics: aiData.analysis.complexityMetrics, scoringMethod: 'text-statistics' },
          embeddings: current.extractedText === extractedText ? jsonObject(current.embeddings) : {},
          // Direct fields
          extractedText,
          summary: aiData.content.summary || current.summary || '',
        }
      })
      return true
    })
  }

  /**
   * Fallback section creation based on text structure
   */
  private createFallbackSections(text: string): DocumentSection[] {
    const lines = text.split('\n')
    const sections: DocumentSection[] = []
    let currentSection: DocumentSection | null = null
    let sectionContent: string[] = []

    for (const line of lines) {
      const trimmed = line.trim()

      // Heuristic for section headers
      if (trimmed.length > 0 && trimmed.length < 100 &&
          (/^[A-Z]/.test(trimmed) && !trimmed.endsWith('.')) ||
          trimmed.match(/^\d+\.?\s+[A-Z]/)) {

        // Save previous section
        if (currentSection && sectionContent.length > 0) {
          currentSection.content = sectionContent.join('\n').trim()
          sections.push(currentSection)
        }

        // Start new section
        currentSection = {
          title: trimmed,
          content: '',
          pageNumber: 1
        }
        sectionContent = []
      } else if (currentSection && trimmed.length > 0) {
        sectionContent.push(line)
      }
    }

    // Add final section
    if (currentSection && sectionContent.length > 0) {
      currentSection.content = sectionContent.join('\n').trim()
      sections.push(currentSection)
    }

    // If no sections found, create a single section
    if (sections.length === 0) {
      sections.push({
        title: 'Document Content',
        content: text,
        pageNumber: 1
      })
    }

    return sections
  }

  private calculateQualityScore(text: string): number {
    // Simple quality score based on length and structure
    const words = text.split(/\s+/).length
    const paragraphs = text.split(/\n\s*\n/).length

    let score = 0
    if (words > 100) score += 30
    if (words > 500) score += 30
    if (paragraphs > 3) score += 20
    if (text.includes('\n')) score += 20

    return Math.min(100, score)
  }

  private calculateReadabilityScore(text: string): number {
    // Simple readability: average sentence length
    const sentences = text.split(/[.!?]+/).filter(s => s.trim().length > 0)
    const words = text.split(/\s+/).length

    if (sentences.length === 0) return 50

    const avgSentenceLength = words / sentences.length

    // Score inversely related to sentence length
    if (avgSentenceLength < 15) return 90
    if (avgSentenceLength < 20) return 70
    if (avgSentenceLength < 30) return 50
    return 30
  }

  /**
   * Extract text only from document - for basic processing endpoint
   */
  async extractTextOnly(documentId: string, forceReprocess = false): Promise<{
    success: boolean
    extractedText?: string
    error?: string
  }> {
    try {
      // Get document from database
      const document = await prisma.document.findUnique({
        where: { id: documentId },
        select: {
          id: true,
          filePath: true,
          mimeType: true,
          extractedText: true,
          organizationId: true,
        }
      })

      if (!document) {
        return { success: false, error: 'Document not found' }
      }

      // If text already extracted, return it
      if (!forceReprocess && document.extractedText && document.extractedText.trim().length > 0) {
        return {
          success: true,
          extractedText: document.extractedText
        }
      }

      // Extract text from file
      if (!document.filePath && !document.extractedText?.trim()) {
        return { success: false, error: 'No file or extracted text attached to document' }
      }

      const extractionResult = await this.extractTextFromFile(document.filePath, document.mimeType, document.organizationId)

      if (!extractionResult.success || !extractionResult.text) {
        return {
          success: false,
          error: extractionResult.error || 'Text extraction failed'
        }
      }

      return {
        success: true,
        extractedText: extractionResult.text
      }

    } catch {
      console.error('Text extraction failed')
      return { success: false, error: 'Text extraction failed' }
    }
  }

  /**
   * Parse document structure only - for basic processing endpoint
   */
  async parseStructureOnly(documentId: string, suppliedText?: string): Promise<{
    success: boolean
    structure?: {
      sections: any[]
      tables: any[]
      images: any[]
    }
    error?: string
  }> {
    try {
      // Get document from database
      const document = await prisma.document.findUnique({
        where: { id: documentId },
        select: {
          id: true,
          name: true,
          filePath: true,
          mimeType: true,
          extractedText: true,
        documentType: true,
          content: true,
          organizationId: true
        }
      })

      if (!document) {
        return { success: false, error: 'Document not found' }
      }

      // Check if structure already exists
      const existingContent = document.content as any
      if (existingContent?.sections?.length > 0) {
        return {
          success: true,
          structure: {
            sections: existingContent.sections || [],
            tables: existingContent.tables || [],
            images: existingContent.images || []
          }
        }
      }

      // Get extracted text
      let documentText = suppliedText ?? document.extractedText
      if (!documentText || documentText.trim().length === 0) {
        // Try to extract text first
        const textResult = await this.extractTextOnly(documentId)
        if (!textResult.success || !textResult.extractedText) {
          return {
            success: false,
            error: 'No text available for structure parsing'
          }
        }
        documentText = textResult.extractedText
      }

      // Extract document sections
      const sectionsResult = await documentSectionsAnalyzer.analyzeSections(
        documentText,
        document.name,
        document.documentType
      )

      if (!sectionsResult.success || !sectionsResult.sections) {
        return {
          success: false,
          error: 'Section analysis failed'
        }
      }

      // Extract tables and images from file if available
      let tables: any[] = []
      let images: any[] = []

      if (document.filePath) {
        const fileResult = await this.extractTextFromFile(document.filePath, document.mimeType, document.organizationId)

        if (fileResult.success && fileResult.metadata) {
          tables = fileResult.metadata.tables || []
          images = fileResult.metadata.images || []
        }
      }

      // Integrate content into sections
      const enhancedSections = contentIntegrator.integrateContentIntoSections(
        sectionsResult.sections,
        tables,
        images
      )

      const structure = {
        sections: enhancedSections,
        tables,
        images
      }

      return {
        success: true,
        structure
      }

    } catch {
      console.error('Structure parsing failed')
      return { success: false, error: 'Structure parsing failed' }
    }
  }

}

// Export singleton instance
export const documentProcessor = new DocumentProcessor()
