/**
 * Profiling Summary Types and Schemas
 * 
 * Defines data structures for file analysis results, including column profiles
 * with statistics, type inference, and key detection.
 * 
 * Requirements: 3.1-3.9
 */

import { z } from 'zod';

/**
 * Inferred data type for a column
 */
export type InferredDataType = 
  | 'string'
  | 'integer'
  | 'decimal'
  | 'boolean'
  | 'date'
  | 'timestamp'
  | 'unknown';

/**
 * Column profile with statistics and type information
 * Contains analysis results for a single column in a file
 */
export interface ColumnProfile {
  columnName: string;
  inferredType: InferredDataType;
  nullCount: number;
  distinctCount: number;
  min: string | number | null;
  max: string | number | null;
  isPotentialPrimaryKey: boolean;
  sampleValues: Array<string | number | boolean | null>;
}

/**
 * Foreign key relationship detected between columns
 */
export interface DetectedForeignKey {
  sourceColumn: string;
  targetTable: string;
  targetColumn: string;
  overlapPercent: number;
}

/**
 * Profiling summary for a single uploaded file
 * Contains complete analysis results including columns and relationships
 */
export interface ProfilingSummary {
  fileName: string;
  fileFormat: 'csv' | 'json' | 'parquet';
  fileSizeBytes: number;
  rowCount: number;
  columnCount: number;
  columns: ColumnProfile[];
  detectedForeignKeys: DetectedForeignKey[];
  profiledAt: string; // ISO 8601 timestamp
  parseErrors: string[];
}

/**
 * Zod schema for InferredDataType validation
 */
export const InferredDataTypeSchema = z.enum([
  'string',
  'integer',
  'decimal',
  'boolean',
  'date',
  'timestamp',
  'unknown',
]);

/**
 * Zod schema for ColumnProfile validation
 */
export const ColumnProfileSchema = z.object({
  columnName: z.string().min(1),
  inferredType: InferredDataTypeSchema,
  nullCount: z.number().int().min(0),
  distinctCount: z.number().int().min(0),
  min: z.union([z.string(), z.number(), z.null()]),
  max: z.union([z.string(), z.number(), z.null()]),
  isPotentialPrimaryKey: z.boolean(),
  sampleValues: z.array(z.union([z.string(), z.number(), z.boolean(), z.null()])),
});

/**
 * Zod schema for DetectedForeignKey validation
 */
export const DetectedForeignKeySchema = z.object({
  sourceColumn: z.string().min(1),
  targetTable: z.string().min(1),
  targetColumn: z.string().min(1),
  overlapPercent: z.number().min(0).max(100),
});

/**
 * Zod schema for ProfilingSummary validation
 * Validates complete file analysis results
 */
export const ProfilingSummarySchema = z.object({
  fileName: z.string().min(1),
  fileFormat: z.enum(['csv', 'json', 'parquet']),
  fileSizeBytes: z.number().int().min(0),
  rowCount: z.number().int().min(0),
  columnCount: z.number().int().min(0),
  columns: z.array(ColumnProfileSchema),
  detectedForeignKeys: z.array(DetectedForeignKeySchema),
  profiledAt: z.string().datetime(),
  parseErrors: z.array(z.string()),
});

/**
 * Type guard to check if a value is a valid ProfilingSummary
 */
export function isProfilingSummary(value: unknown): value is ProfilingSummary {
  return ProfilingSummarySchema.safeParse(value).success;
}

/**
 * Validates and parses a ProfilingSummary from unknown input
 * Throws ZodError if validation fails
 */
export function parseProfilingSummary(value: unknown): ProfilingSummary {
  return ProfilingSummarySchema.parse(value);
}

/**
 * Safely validates a ProfilingSummary without throwing
 * Returns parsed summary or null if validation fails
 */
export function safeParseProfilingSummary(value: unknown): ProfilingSummary | null {
  const result = ProfilingSummarySchema.safeParse(value);
  return result.success ? result.data : null;
}
