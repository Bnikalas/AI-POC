/**
 * Target Engine Types and Utilities
 * 
 * Defines engine-specific type mappings, configurations, and utilities
 * for Athena, Snowflake, and SQL Server target databases.
 * 
 * Requirements: 11.1-11.5
 */

import { z } from 'zod';
import { TargetEngine, TargetEngineSchema } from './execution-plan';
import { ColumnDataType } from './model-design';

/**
 * Engine-specific configuration for Athena
 */
export interface AthenaConfig {
  engine: 'athena';
  region: string;
  database: string;
  workgroup?: string;
  outputLocation: string; // S3 path for query results
  catalogName?: string; // Glue Catalog name, defaults to 'AwsDataCatalog'
}

/**
 * Engine-specific configuration for Snowflake
 */
export interface SnowflakeConfig {
  engine: 'snowflake';
  account: string;
  warehouse: string;
  database: string;
  schema: string;
  role?: string;
  stageName?: string; // for COPY INTO operations
  fileFormatName?: string;
}

/**
 * Engine-specific configuration for SQL Server
 */
export interface SqlServerConfig {
  engine: 'sqlserver';
  host: string;
  port?: number; // defaults to 1433
  database: string;
  schema?: string; // defaults to 'dbo'
  stagingSchema?: string; // defaults to 'staging'
  trustServerCertificate?: boolean;
  encrypt?: boolean;
}

/**
 * Union type for all engine configurations
 */
export type EngineConfig = AthenaConfig | SnowflakeConfig | SqlServerConfig;

/**
 * Engine-specific native type for a generic column data type
 */
export interface EngineNativeType {
  typeName: string;
  requiresLength?: boolean;
  requiresPrecisionScale?: boolean;
  defaultLength?: number;
  defaultPrecision?: number;
  defaultScale?: number;
}

/**
 * Type mapping from generic ColumnDataType to engine-specific native types
 */
export type TypeMapping = Record<ColumnDataType, EngineNativeType>;

/**
 * Athena type mappings
 * Uses Hive/Presto types for Glue Catalog
 */
export const ATHENA_TYPE_MAPPING: TypeMapping = {
  VARCHAR: { typeName: 'string' }, // Athena uses 'string' for variable-length text
  CHAR: { typeName: 'char', requiresLength: true, defaultLength: 1 },
  TEXT: { typeName: 'string' },
  INT: { typeName: 'int' },
  INTEGER: { typeName: 'int' },
  BIGINT: { typeName: 'bigint' },
  SMALLINT: { typeName: 'smallint' },
  DECIMAL: { typeName: 'decimal', requiresPrecisionScale: true, defaultPrecision: 18, defaultScale: 4 },
  NUMERIC: { typeName: 'decimal', requiresPrecisionScale: true, defaultPrecision: 18, defaultScale: 4 },
  FLOAT: { typeName: 'float' },
  DOUBLE: { typeName: 'double' },
  BOOLEAN: { typeName: 'boolean' },
  DATE: { typeName: 'date' },
  TIME: { typeName: 'string' }, // Athena doesn't have native TIME type
  TIMESTAMP: { typeName: 'timestamp' },
  DATETIME: { typeName: 'timestamp' },
  DATETIME2: { typeName: 'timestamp' },
};

/**
 * Snowflake type mappings
 */
export const SNOWFLAKE_TYPE_MAPPING: TypeMapping = {
  VARCHAR: { typeName: 'VARCHAR', requiresLength: true, defaultLength: 128 },
  CHAR: { typeName: 'CHAR', requiresLength: true, defaultLength: 1 },
  TEXT: { typeName: 'TEXT' },
  INT: { typeName: 'INTEGER' },
  INTEGER: { typeName: 'INTEGER' },
  BIGINT: { typeName: 'BIGINT' },
  SMALLINT: { typeName: 'SMALLINT' },
  DECIMAL: { typeName: 'DECIMAL', requiresPrecisionScale: true, defaultPrecision: 18, defaultScale: 4 },
  NUMERIC: { typeName: 'NUMERIC', requiresPrecisionScale: true, defaultPrecision: 18, defaultScale: 4 },
  FLOAT: { typeName: 'FLOAT' },
  DOUBLE: { typeName: 'DOUBLE' },
  BOOLEAN: { typeName: 'BOOLEAN' },
  DATE: { typeName: 'DATE' },
  TIME: { typeName: 'TIME' },
  TIMESTAMP: { typeName: 'TIMESTAMP_NTZ' }, // No timezone by default
  DATETIME: { typeName: 'TIMESTAMP_NTZ' },
  DATETIME2: { typeName: 'TIMESTAMP_NTZ' },
};

/**
 * SQL Server type mappings
 */
export const SQLSERVER_TYPE_MAPPING: TypeMapping = {
  VARCHAR: { typeName: 'VARCHAR', requiresLength: true, defaultLength: 128 },
  CHAR: { typeName: 'CHAR', requiresLength: true, defaultLength: 1 },
  TEXT: { typeName: 'NVARCHAR', requiresLength: true, defaultLength: -1 }, // NVARCHAR(MAX)
  INT: { typeName: 'INT' },
  INTEGER: { typeName: 'INT' },
  BIGINT: { typeName: 'BIGINT' },
  SMALLINT: { typeName: 'SMALLINT' },
  DECIMAL: { typeName: 'DECIMAL', requiresPrecisionScale: true, defaultPrecision: 18, defaultScale: 4 },
  NUMERIC: { typeName: 'NUMERIC', requiresPrecisionScale: true, defaultPrecision: 18, defaultScale: 4 },
  FLOAT: { typeName: 'FLOAT' },
  DOUBLE: { typeName: 'FLOAT' }, // SQL Server uses FLOAT for double precision
  BOOLEAN: { typeName: 'BIT' },
  DATE: { typeName: 'DATE' },
  TIME: { typeName: 'TIME' },
  TIMESTAMP: { typeName: 'DATETIME2' },
  DATETIME: { typeName: 'DATETIME2' },
  DATETIME2: { typeName: 'DATETIME2' },
};

/**
 * Get type mapping for a specific target engine
 */
export function getTypeMappingForEngine(engine: TargetEngine): TypeMapping {
  switch (engine) {
    case 'athena':
      return ATHENA_TYPE_MAPPING;
    case 'snowflake':
      return SNOWFLAKE_TYPE_MAPPING;
    case 'sqlserver':
      return SQLSERVER_TYPE_MAPPING;
    default:
      throw new Error(`Unknown target engine: ${engine}`);
  }
}

/**
 * Map a generic column data type to an engine-specific native type
 */
export function mapTypeToEngine(
  dataType: ColumnDataType,
  engine: TargetEngine,
  length?: number,
  precision?: number,
  scale?: number
): string {
  const mapping = getTypeMappingForEngine(engine);
  const nativeType = mapping[dataType];

  if (!nativeType) {
    throw new Error(`No type mapping found for ${dataType} on ${engine}`);
  }

  let result = nativeType.typeName;

  // Handle length for VARCHAR, CHAR, etc.
  if (nativeType.requiresLength) {
    const actualLength = length ?? nativeType.defaultLength ?? 128;
    // SQL Server uses -1 for MAX
    result += actualLength === -1 ? '(MAX)' : `(${actualLength})`;
  }

  // Handle precision and scale for DECIMAL, NUMERIC
  if (nativeType.requiresPrecisionScale) {
    const actualPrecision = precision ?? nativeType.defaultPrecision ?? 18;
    const actualScale = scale ?? nativeType.defaultScale ?? 4;
    result += `(${actualPrecision},${actualScale})`;
  }

  return result;
}

/**
 * Reverse map: attempt to infer generic type from engine-specific type string
 * Used for Property 5: Type Mapping Consistency validation
 */
export function inferGenericType(engineType: string, engine: TargetEngine): ColumnDataType | null {
  const mapping = getTypeMappingForEngine(engine);
  
  // Normalize the engine type (remove length/precision/scale)
  const normalizedType = engineType.replace(/\(.*?\)/g, '').trim().toUpperCase();
  
  // Find matching generic type
  for (const [genericType, nativeType] of Object.entries(mapping)) {
    if (nativeType.typeName.toUpperCase() === normalizedType) {
      return genericType as ColumnDataType;
    }
  }
  
  return null;
}

/**
 * Zod schema for AthenaConfig validation
 */
export const AthenaConfigSchema = z.object({
  engine: z.literal('athena'),
  region: z.string().min(1),
  database: z.string().min(1),
  workgroup: z.string().optional(),
  outputLocation: z.string().min(1).startsWith('s3://'),
  catalogName: z.string().optional(),
});

/**
 * Zod schema for SnowflakeConfig validation
 */
export const SnowflakeConfigSchema = z.object({
  engine: z.literal('snowflake'),
  account: z.string().min(1),
  warehouse: z.string().min(1),
  database: z.string().min(1),
  schema: z.string().min(1),
  role: z.string().optional(),
  stageName: z.string().optional(),
  fileFormatName: z.string().optional(),
});

/**
 * Zod schema for SqlServerConfig validation
 */
export const SqlServerConfigSchema = z.object({
  engine: z.literal('sqlserver'),
  host: z.string().min(1),
  port: z.number().int().positive().optional(),
  database: z.string().min(1),
  schema: z.string().optional(),
  stagingSchema: z.string().optional(),
  trustServerCertificate: z.boolean().optional(),
  encrypt: z.boolean().optional(),
});

/**
 * Zod schema for EngineConfig validation (discriminated union)
 */
export const EngineConfigSchema = z.discriminatedUnion('engine', [
  AthenaConfigSchema,
  SnowflakeConfigSchema,
  SqlServerConfigSchema,
]);

/**
 * Type guard to check if a value is a valid EngineConfig
 */
export function isEngineConfig(value: unknown): value is EngineConfig {
  return EngineConfigSchema.safeParse(value).success;
}

/**
 * Validates and parses an EngineConfig from unknown input
 * Throws ZodError if validation fails
 */
export function parseEngineConfig(value: unknown): EngineConfig {
  return EngineConfigSchema.parse(value);
}

/**
 * Safely validates an EngineConfig without throwing
 * Returns parsed config or null if validation fails
 */
export function safeParseEngineConfig(value: unknown): EngineConfig | null {
  const result = EngineConfigSchema.safeParse(value);
  return result.success ? result.data : null;
}

/**
 * Validate that a target engine is supported
 */
export function isValidTargetEngine(engine: string): engine is TargetEngine {
  return TargetEngineSchema.safeParse(engine).success;
}

/**
 * Get default configuration template for an engine
 * Useful for generating example configurations
 */
export function getDefaultConfigTemplate(engine: TargetEngine): Partial<EngineConfig> {
  switch (engine) {
    case 'athena':
      return {
        engine: 'athena',
        region: 'us-east-1',
        database: 'default',
        workgroup: 'primary',
        outputLocation: 's3://my-bucket/query-results/',
        catalogName: 'AwsDataCatalog',
      };
    case 'snowflake':
      return {
        engine: 'snowflake',
        account: 'my-account',
        warehouse: 'COMPUTE_WH',
        database: 'MY_DATABASE',
        schema: 'PUBLIC',
        role: 'ACCOUNTADMIN',
      };
    case 'sqlserver':
      return {
        engine: 'sqlserver',
        host: 'localhost',
        port: 1433,
        database: 'master',
        schema: 'dbo',
        stagingSchema: 'staging',
        trustServerCertificate: true,
        encrypt: true,
      };
    default:
      throw new Error(`Unknown target engine: ${engine}`);
  }
}
