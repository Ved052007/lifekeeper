import { analyzeDocument } from './analyze-document';
import { cancelDocumentProcessing } from './cancel-document-processing';
import { processDocumentBasic } from './process-document-basic';
import { processDocumentFull } from './process-document-full';
import { processScheduledReminders } from './process-reminders';
import { scoreDocument } from './score-document';
import { vectorizeDocument } from './vectorize-document';
import { processInbox } from './process-inbox';
import { scanWorkspaceInsights } from './scan-insights';
import { reconcileDocumentCaptures } from './reconcile-captures';

export const inngestFunctions = [
  processDocumentBasic,
  processDocumentFull,
  analyzeDocument,
  cancelDocumentProcessing,
  scoreDocument,
  vectorizeDocument,
  processScheduledReminders,
  processInbox,
  scanWorkspaceInsights,
  reconcileDocumentCaptures,
];
