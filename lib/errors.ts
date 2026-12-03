export type SourceErrorKind = 'not_found' | 'rate_limited' | 'unavailable';

export class SourceError extends Error {
  constructor(
    public readonly kind: SourceErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'SourceError';
  }
}
