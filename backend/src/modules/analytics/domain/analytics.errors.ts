export type AnalyticsErrorCode = 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND';

export class AnalyticsDomainError extends Error {
  constructor(
    readonly code: AnalyticsErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AnalyticsDomainError';
  }
}
