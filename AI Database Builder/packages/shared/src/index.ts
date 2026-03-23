/**
 * @autodb/shared
 * 
 * Shared types, DTOs, and Zod schemas for the AutoDB Creator system.
 * This package provides common data structures used across all services.
 */

// Execution Plan types and schemas (Task 2.2)
export {
  type TargetEngine,
  type ProfilingPhaseConfig,
  type DesignPhaseConfig,
  type GenerationPhaseConfig,
  type ApplyPhaseConfig,
  type VerificationPhaseConfig,
  type ExecutionPlan,
  TargetEngineSchema,
  ProfilingPhaseConfigSchema,
  DesignPhaseConfigSchema,
  GenerationPhaseConfigSchema,
  ApplyPhaseConfigSchema,
  VerificationPhaseConfigSchema,
  ExecutionPlanSchema,
  isExecutionPlan,
  parseExecutionPlan,
  safeParseExecutionPlan,
} from './execution-plan';

// Profiling Summary types and schemas (Task 2.4)
export {
  type InferredDataType,
  type ColumnProfile,
  type DetectedForeignKey,
  type ProfilingSummary,
  InferredDataTypeSchema,
  ColumnProfileSchema,
  DetectedForeignKeySchema,
  ProfilingSummarySchema,
  isProfilingSummary,
  parseProfilingSummary,
  safeParseProfilingSummary,
} from './profiling-summary';

// Model Design types and schemas (Task 2.6)
export {
  type ColumnDataType,
  type ConstraintType,
  type ColumnDefinition,
  type Constraint,
  type TableDefinition,
  type ModelDesign,
  SQL_RESERVED_WORDS,
  isSnakeCase,
  isNotReservedWord,
  isValidIdentifier,
  ColumnDataTypeSchema,
  ConstraintTypeSchema,
  ColumnDefinitionSchema,
  ConstraintSchema,
  TableDefinitionSchema,
  ModelDesignSchema,
  isModelDesign,
  parseModelDesign,
  safeParseModelDesign,
} from './model-design';

// Verification Report types and schemas (Task 2.9)
export {
  type VerificationStatus,
  type TableVerification,
  type VerificationReport,
  VerificationStatusSchema,
  TableVerificationSchema,
  VerificationReportSchema,
  isVerificationReport,
  parseVerificationReport,
  safeParseVerificationReport,
} from './verification-report';

// Target Engine types and utilities (Task 2.11)
export {
  type AthenaConfig,
  type SnowflakeConfig,
  type SqlServerConfig,
  type EngineConfig,
  type EngineNativeType,
  type TypeMapping,
  ATHENA_TYPE_MAPPING,
  SNOWFLAKE_TYPE_MAPPING,
  SQLSERVER_TYPE_MAPPING,
  getTypeMappingForEngine,
  mapTypeToEngine,
  inferGenericType,
  AthenaConfigSchema,
  SnowflakeConfigSchema,
  SqlServerConfigSchema,
  EngineConfigSchema,
  isEngineConfig,
  parseEngineConfig,
  safeParseEngineConfig,
  isValidTargetEngine,
  getDefaultConfigTemplate,
} from './target-engine';
