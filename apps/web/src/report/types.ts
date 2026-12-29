/** Anything that survives a round trip through JSON unchanged. */
export type JsonValue =
  string | number | boolean | null | readonly JsonValue[] | { readonly [key: string]: JsonValue };

/** What one Studio screen found. */
export interface ReportSection {
  readonly status: 'pass' | 'warn' | 'fail' | 'unknown';
  /** One plain-English sentence that makes sense without the data. */
  readonly summary: string;
  /** The evidence behind the status, in whatever shape suits the screen. */
  readonly data: JsonValue;
}

/** Sections keyed by the id of the screen that wrote them. */
export type ReportSections = Readonly<Record<string, ReportSection>>;

/**
 * The file a tester exports and sends back.
 *
 * Raise `reportVersion` whenever a change would break something that reads older reports.
 */
export interface DiagnosticReport {
  readonly reportVersion: 1;
  /** ISO 8601, in UTC. */
  readonly createdAt: string;
  readonly appVersion: string;
  readonly sections: ReportSections;
}
