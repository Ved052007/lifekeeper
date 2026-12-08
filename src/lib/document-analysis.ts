export interface TriggerDocumentAnalysisOptions {
  includeSecurityAnalysis?: boolean;
  includeEntityExtraction?: boolean;
  includeQualityScoring?: boolean;
  priority?: 'low' | 'normal' | 'high';
}

export interface DocumentAnalysisActionResult {
  success: boolean;
  message?: string;
  jobId?: string;
  status?: string;
}

export function canAnalyzeDocument(doc: any): boolean {
  if (!doc) return false;
  const status = (doc.processing?.currentStatus || doc.status || 'PENDING').toUpperCase();
  if (status === 'PROCESSING' || status === 'QUEUED') return false;
  return Boolean(doc.extractedText?.trim() || doc.filePath || doc.content?.sections?.length);
}

export function canCancelProcessing(doc: any): boolean {
  if (!doc) return false;
  const status = (doc.processing?.currentStatus || doc.status || '').toUpperCase();
  return status === 'PROCESSING' || status === 'QUEUED';
}

export async function triggerDocumentAnalysis(
  documentId: string,
  options: TriggerDocumentAnalysisOptions = {}
): Promise<DocumentAnalysisActionResult> {
  try {
    const response = await fetch(`/api/v1/documents/${documentId}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ options }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        message: data.error || data.message || `Failed to start analysis (${response.status})`,
      };
    }

    return {
      success: true,
      message: data.message || 'Analysis started',
      jobId: data.analysisJobId || data.jobId,
      status: data.status || 'QUEUED',
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Failed to start analysis',
    };
  }
}

export async function cancelDocumentProcessing(
  documentId: string
): Promise<DocumentAnalysisActionResult> {
  try {
    const response = await fetch(`/api/v1/documents/${documentId}/cancel`, {
      method: 'POST',
      credentials: 'include',
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        success: false,
        message: data.error || data.message || `Failed to cancel processing (${response.status})`,
      };
    }

    return {
      success: true,
      message: data.message || 'Processing cancelled',
      status: data.newStatus || 'CANCELLED',
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Failed to cancel processing',
    };
  }
}
