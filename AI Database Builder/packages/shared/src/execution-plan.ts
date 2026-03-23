/**
 * Execution Plan Types and Schemas
 * 
 * Defines the workflow configuration for database creation, including
 * phase configurations for profiling, design, generation, apply, and verification.
 * 
 * Requirements: 2.1-2.8
 */

import { z } from 'zod';

/**
 * Target database engine types
 */
export type TargetEngine = 'athena' | 'snowflake' | 'sqlserver';

/**
 * Profiling phase configuration
 * Analyzes uploaded files to extract schema information and statistics
 */
export interface ProfilingPhaseConfig {
  enabled: boolean;
  detectPrimaryKeys: boolean;
  detectForeignKeys: boolean;
  calculateStatistics: boolean;
}

/**
 * Design phase configuration
 * Creates normalized data model from profiling results
 */
export interface DesignPhaseConfig {
  enabled: boolean;
  targetEngine: TargetEngine;
  normalizeIdentifiers: boolean;
  avoidReservedWords: boolean;
  enforceConstraints: boolean; // true for SQL Server, false for Athena/Snowflake
}

/**
 * Generation phase configuration
 * Produces engine-specific DDL and load scripts
 */
export interface GenerationPhaseConfig {
  enabled: boolean;
  generateDdl: boolean;
  generateLoadScripts: boolean;
  generateProcedures: boolean;
  generateViews: boolean;
  generateErd: boolean;
  includeIfNotExists: boolean; // for idempotency
}

/**
 * Apply phase configuration
 * Executes DDL and load scripts against target database
 */
export interface ApplyPhaseConfig {
  enabled: boolean;
  executeDdl: boolean;
  executeLoadScripts: boolean;
  allowDestructive: boolean;
  haltOnError: boolean;
}

/**
 * Verification phase configuration
 * Validates database state after apply operations
 */
export interface VerificationPhaseConfig {
  enabled: boolean;
  verifyTableDefinitions: boolean;
  verifyRowCounts: boolean;
  rowCountTolerancePercent: number; // default 1.0
}

/**
 * Complete execution plan for database creation workflow
 */
export interface ExecutionPlan {
  workflowId: string;
  targetEngine: TargetEngine;
  createdAt: string; // ISO 8601 timestamp
  profiling: ProfilingPhaseConfig;
  design: DesignPhaseConfig;
  generation: GenerationPhaseConfig;
  apply: ApplyPhaseConfig;
  verification: VerificationPhaseConfig;
}

/**
 * Zod schema for TargetEngine validation
 */
export const TargetEngineSchema = z.enum(['athena', 'snowflake', 'sqlserver']);

/**
 * Zod schema for ProfilingPhaseConfig validation
 */
export const ProfilingPhaseConfigSchema = z.object({
  enabled: z.boolean(),
  detectPrimaryKeys: z.boolean(),
  detectForeignKeys: z.boolean(),
  calculateStatistics: z.boolean(),
});

/**
 * Zod schema for DesignPhaseConfig validation
 */
export const DesignPhaseConfigSchema = z.object({
  enabled: z.boolean(),
  targetEngine: TargetEngineSchema,
  normalizeIdentifiers: z.boolean(),
  avoidReservedWords: z.boolean(),
  enforceConstraints: z.boolean(),
});

/**
 * Zod schema for GenerationPhaseConfig validation
 */
export const GenerationPhaseConfigSchema = z.object({
  enabled: z.boolean(),
  generateDdl: z.boolean(),
  generateLoadScripts: z.boolean(),
  generateProcedures: z.boolean(),
  generateViews: z.boolean(),
  generateErd: z.boolean(),
  includeIfNotExists: z.boolean(),
});

/**
 * Zod schema for ApplyPhaseConfig validation
 */
export const ApplyPhaseConfigSchema = z.object({
  enabled: z.boolean(),
  executeDdl: z.boolean(),
  executeLoadScripts: z.boolean(),
  allowDestructive: z.boolean(),
  haltOnError: z.boolean(),
});

/**
 * Zod schema for VerificationPhaseConfig validation
 */
export const VerificationPhaseConfigSchema = z.object({
  enabled: z.boolean(),
  verifyTableDefinitions: z.boolean(),
  verifyRowCounts: z.boolean(),
  rowCountTolerancePercent: z.number().min(0).max(100),
});

/**
 * Zod schema for ExecutionPlan validation
 * Validates complete workflow configuration including all phases
 */
export const ExecutionPlanSchema = z.object({
  workflowId: z.string().min(1),
  targetEngine: TargetEngineSchema,
  createdAt: z.string().datetime(),
  profiling: ProfilingPhaseConfigSchema,
  design: DesignPhaseConfigSchema,
  generation: GenerationPhaseConfigSchema,
  apply: ApplyPhaseConfigSchema,
  verification: VerificationPhaseConfigSchema,
});

/**
 * Type guard to check if a value is a valid ExecutionPlan
 */
export function isExecutionPlan(value: unknown): value is ExecutionPlan {
  return ExecutionPlanSchema.safeParse(value).success;
}

/**
 * Validates and parses an ExecutionPlan from unknown input
 * Throws ZodError if validation fails
 */
export function parseExecutionPlan(value: unknown): ExecutionPlan {
  return ExecutionPlanSchema.parse(value);
}

/**
 * Safely validates an ExecutionPlan without throwing
 * Returns parsed plan or null if validation fails
 */
export function safeParseExecutionPlan(value: unknown): ExecutionPlan | null {
  const result = ExecutionPlanSchema.safeParse(value);
  return result.success ? result.data : null;
}
