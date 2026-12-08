export const crudAuditLogger = {
  async logCRUDOperation(..._args: any[]): Promise<void> {},
  async logDocumentOperation(..._args: any[]): Promise<void> {},
  async logAIOperation(..._args: any[]): Promise<void> {},
  async logAPIKeyOperation(..._args: any[]): Promise<void> {},
  async logSecurityViolation(..._args: any[]): Promise<void> {},
  async logBillingOperation(..._args: any[]): Promise<void> {},
  async logProfileOperation(..._args: any[]): Promise<void> {},
}
