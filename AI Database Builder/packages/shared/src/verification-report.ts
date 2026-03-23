/**
 * Verification Report Types and Schemas
 * 
 * Defines data structures for database state validation after apply operations,
 * including table verification with row count comparisons and tolerance checking.
 * 
 * Requirements: 8.1-8.7
 */

import { z } from 'zod';

/**
 * Verification status for a single validation check
 */
export type VerificationStatus = 'passed' | 'failed' | 'skipped';

/**
 * Table verification result with row count comparison
 * Compares actual database state against expected values
 */
export interface TableVerification {
  tableName: string;
  status: VerificationStatus;
  expectedRowCount: number;
  actualRowCount: number;
  rowCountDifference: number;
  rowCountDifferencePercent: number;
  definitionMatches: boolean;
  errors: string[];
}

/**
 * Complete verification report for database state validation
 * Generated after apply operations to confirm database creation succeeded
 */
export interface VerificationReport {
  workflowId: string;
  verifiedAt: string; // ISO 8601 timestamp
  overallStatus: VerificationStatus;
  tableVerifications: TableVerification[];
  rowCountTolerancePercent: number;
  summary: {
    totalTables: number;
    tablesVerified: number;
    tablesPassed: number;
    tablesFailed: number;
    tablesSkipped: number;
  };
  errors: string[];
}

/**
 * Zod schema for VerificationStatus validation
 */
export const VerificationStatusSchema = z.enum(['passed', 'failed', 'skipped']);

/**
 * Zod schema for TableVerification validation
 */
export const TableVerificationSchema = z.object({
  tableName: z.string().min(1),
  status: VerificationStatusSchema,
  expectedRowCount: z.number().int().min(0),
  actualRowCount: z.number().int().min(0),
  rowCountDifference: z.number().int(),
  rowCountDifferencePercent: z.number(),
  definitionMatches: z.boolean(),
  errors: z.array(z.string()),
}).refine(
  (data: TableVerification) => {
    // Verify rowCountDifference calculation is correct
    const expectedDiff = data.actualRowCount - data.expectedRowCount;
    return data.rowCountDifference === expectedDiff;
  },
  {
    message: 'rowCountDifference must equal actualRowCount - expectedRowCount',
  }
).refine(
  (data: TableVerification) => {
    // Verify rowCountDifferencePercent calculation is correct
    if (data.expectedRowCount === 0) {
      return data.rowCountDifferencePercent === 0;
    }
    const expectedPercent = Math.abs(data.rowCountDifference) / data.expectedRowCount * 100;
    return Math.abs(data.rowCountDifferencePercent - expectedPercent) < 0.01; // allow small floating point error
  },
  {
    message: 'rowCountDifferencePercent must be calculated correctly from difference and expected count',
  }
);

/**
 * Zod schema for VerificationReport validation
 * Validates complete verification results including all table checks
 */
export const VerificationReportSchema = z.object({
  workflowId: z.string().min(1),
  verifiedAt: z.string().datetime(),
  overallStatus: VerificationStatusSchema,
  tableVerifications: z.array(TableVerificationSchema),
  rowCountTolerancePercent: z.number().min(0).max(100),
  summary: z.object({
    totalTables: z.number().int().min(0),
    tablesVerified: z.number().int().min(0),
    tablesPassed: z.number().int().min(0),
    tablesFailed: z.number().int().min(0),
    tablesSkipped: z.number().int().min(0),
  }),
  errors: z.array(z.string()),
}).refine(
  (data: VerificationReport) => {
    // Verify summary counts match actual data
    const actualTotal = data.tableVerifications.length;
    const actualPassed = data.tableVerifications.filter((t: TableVerification) => t.status === 'passed').length;
    const actualFailed = data.tableVerifications.filter((t: TableVerification) => t.status === 'failed').length;
    const actualSkipped = data.tableVerifications.filter((t: TableVerification) => t.status === 'skipped').length;
    const actualVerified = actualPassed + actualFailed;
    
    return data.summary.totalTables === actualTotal &&
           data.summary.tablesVerified === actualVerified &&
           data.summary.tablesPassed === actualPassed &&
           data.summary.tablesFailed === actualFailed &&
           data.summary.tablesSkipped === actualSkipped;
  },
  {
    message: 'Summary counts must match actual verification results',
  }
).refine(
  (data: VerificationReport) => {
    // Overall status should be 'failed' if any table failed
    const hasFailures = data.tableVerifications.some((t: TableVerification) => t.status === 'failed');
    if (hasFailures) {
      return data.overallStatus === 'failed';
    }
    // Overall status should be 'passed' if all verified tables passed
    const allPassed = data.tableVerifications.every((t: TableVerification) => t.status === 'passed' || t.status === 'skipped');
    if (allPassed && data.tableVerifications.some((t: TableVerification) => t.status === 'passed')) {
      return data.overallStatus === 'passed';
    }
    return true;
  },
  {
    message: 'Overall status must reflect table verification results',
  }
);

/**
 * Type guard to check if a value is a valid VerificationReport
 */
export function isVerificationReport(value: unknown): value is VerificationReport {
  return VerificationReportSchema.safeParse(value).success;
}

/**
 * Validates and parses a VerificationReport from unknown input
 * Throws ZodError if validation fails
 */
export function parseVerificationReport(value: unknown): VerificationReport {
  return VerificationReportSchema.parse(value);
}

/**
 * Safely validates a VerificationReport without throwing
 * Returns parsed report or null if validation fails
 */
export function safeParseVerificationReport(value: unknown): VerificationReport | null {
  const result = VerificationReportSchema.safeParse(value);
  return result.success ? result.data : null;
}
