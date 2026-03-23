/**
 * Model Design Types and Schemas
 * 
 * Defines data structures for normalized database models, including tables,
 * columns, constraints, and relationships. Enforces snake_case naming and
 * SQL reserved word avoidance.
 * 
 * Requirements: 4.1-4.12
 */

import { z } from 'zod';
import { TargetEngine, TargetEngineSchema } from './execution-plan';

/**
 * SQL reserved words to avoid in identifiers
 * Common reserved words across Athena, Snowflake, and SQL Server
 */
export const SQL_RESERVED_WORDS = new Set([
  'select', 'from', 'where', 'insert', 'update', 'delete', 'create', 'drop',
  'alter', 'table', 'index', 'view', 'database', 'schema', 'user', 'group',
  'order', 'by', 'group', 'having', 'join', 'inner', 'outer', 'left', 'right',
  'full', 'cross', 'on', 'as', 'and', 'or', 'not', 'null', 'is', 'in', 'exists',
  'between', 'like', 'case', 'when', 'then', 'else', 'end', 'union', 'all',
  'distinct', 'limit', 'offset', 'fetch', 'top', 'primary', 'foreign', 'key',
  'references', 'constraint', 'unique', 'check', 'default', 'cascade', 'set',
  'add', 'column', 'modify', 'rename', 'truncate', 'grant', 'revoke', 'commit',
  'rollback', 'transaction', 'begin', 'end', 'procedure', 'function', 'trigger',
  'declare', 'cursor', 'open', 'close', 'fetch', 'return', 'if', 'while', 'for',
  'loop', 'break', 'continue', 'goto', 'exec', 'execute', 'cast', 'convert',
  'coalesce', 'nullif', 'isnull', 'count', 'sum', 'avg', 'min', 'max', 'varchar',
  'char', 'int', 'integer', 'decimal', 'numeric', 'float', 'real', 'double',
  'date', 'time', 'timestamp', 'datetime', 'boolean', 'bool', 'text', 'blob',
]);

/**
 * Validates that an identifier is in snake_case format
 */
export function isSnakeCase(identifier: string): boolean {
  return /^[a-z][a-z0-9_]*$/.test(identifier);
}

/**
 * Validates that an identifier is not a SQL reserved word
 */
export function isNotReservedWord(identifier: string): boolean {
  return !SQL_RESERVED_WORDS.has(identifier.toLowerCase());
}

/**
 * Validates that an identifier is both snake_case and not a reserved word
 */
export function isValidIdentifier(identifier: string): boolean {
  return isSnakeCase(identifier) && isNotReservedWord(identifier);
}

/**
 * Data type for a column
 * Maps to engine-specific native types during generation
 */
export type ColumnDataType =
  | 'VARCHAR'
  | 'CHAR'
  | 'TEXT'
  | 'INT'
  | 'INTEGER'
  | 'BIGINT'
  | 'SMALLINT'
  | 'DECIMAL'
  | 'NUMERIC'
  | 'FLOAT'
  | 'DOUBLE'
  | 'BOOLEAN'
  | 'DATE'
  | 'TIME'
  | 'TIMESTAMP'
  | 'DATETIME'
  | 'DATETIME2';

/**
 * Constraint type
 */
export type ConstraintType = 'PRIMARY_KEY' | 'FOREIGN_KEY' | 'UNIQUE' | 'CHECK';

/**
 * Column definition within a table
 */
export interface ColumnDefinition {
  columnName: string; // must be snake_case and not a reserved word
  dataType: ColumnDataType;
  length?: number; // for VARCHAR, CHAR
  precision?: number; // for DECIMAL, NUMERIC
  scale?: number; // for DECIMAL, NUMERIC
  nullable: boolean;
  defaultValue?: string | number | boolean | null;
}

/**
 * Constraint definition
 */
export interface Constraint {
  constraintName: string; // must be snake_case and not a reserved word
  constraintType: ConstraintType;
  columns: string[]; // column names involved in the constraint
  enforced: boolean; // true for SQL Server, false for Athena/Snowflake
  referencedTable?: string; // for FOREIGN_KEY constraints
  referencedColumns?: string[]; // for FOREIGN_KEY constraints
  checkExpression?: string; // for CHECK constraints
}

/**
 * Table definition with columns and constraints
 */
export interface TableDefinition {
  tableName: string; // must be snake_case and not a reserved word
  columns: ColumnDefinition[];
  constraints: Constraint[];
  sourceFile?: string; // original file that generated this table
}

/**
 * Complete model design for the database
 * Contains all tables, relationships, and metadata
 */
export interface ModelDesign {
  designId: string;
  targetEngine: TargetEngine;
  tables: TableDefinition[];
  designedAt: string; // ISO 8601 timestamp
  metadata: {
    totalTables: number;
    totalColumns: number;
    totalConstraints: number;
  };
}

/**
 * Zod schema for snake_case identifier validation
 */
const SnakeCaseIdentifierSchema = z.string()
  .min(1)
  .refine(isSnakeCase, {
    message: 'Identifier must be in snake_case format (lowercase letters, numbers, underscores)',
  })
  .refine(isNotReservedWord, {
    message: 'Identifier cannot be a SQL reserved word',
  });

/**
 * Zod schema for ColumnDataType validation
 */
export const ColumnDataTypeSchema = z.enum([
  'VARCHAR',
  'CHAR',
  'TEXT',
  'INT',
  'INTEGER',
  'BIGINT',
  'SMALLINT',
  'DECIMAL',
  'NUMERIC',
  'FLOAT',
  'DOUBLE',
  'BOOLEAN',
  'DATE',
  'TIME',
  'TIMESTAMP',
  'DATETIME',
  'DATETIME2',
]);

/**
 * Zod schema for ConstraintType validation
 */
export const ConstraintTypeSchema = z.enum([
  'PRIMARY_KEY',
  'FOREIGN_KEY',
  'UNIQUE',
  'CHECK',
]);

/**
 * Zod schema for ColumnDefinition validation
 */
export const ColumnDefinitionSchema = z.object({
  columnName: SnakeCaseIdentifierSchema,
  dataType: ColumnDataTypeSchema,
  length: z.number().int().positive().optional(),
  precision: z.number().int().positive().optional(),
  scale: z.number().int().min(0).optional(),
  nullable: z.boolean(),
  defaultValue: z.union([z.string(), z.number(), z.boolean(), z.null()]).optional(),
});

/**
 * Zod schema for Constraint validation
 */
export const ConstraintSchema = z.object({
  constraintName: SnakeCaseIdentifierSchema,
  constraintType: ConstraintTypeSchema,
  columns: z.array(z.string().min(1)).min(1),
  enforced: z.boolean(),
  referencedTable: SnakeCaseIdentifierSchema.optional(),
  referencedColumns: z.array(z.string().min(1)).optional(),
  checkExpression: z.string().optional(),
}).refine(
  (data: z.infer<typeof ConstraintSchema>) => {
    // FOREIGN_KEY constraints must have referencedTable and referencedColumns
    if (data.constraintType === 'FOREIGN_KEY') {
      return data.referencedTable !== undefined && 
             data.referencedColumns !== undefined &&
             data.referencedColumns.length > 0;
    }
    return true;
  },
  {
    message: 'FOREIGN_KEY constraints must specify referencedTable and referencedColumns',
  }
).refine(
  (data: z.infer<typeof ConstraintSchema>) => {
    // CHECK constraints must have checkExpression
    if (data.constraintType === 'CHECK') {
      return data.checkExpression !== undefined && data.checkExpression.length > 0;
    }
    return true;
  },
  {
    message: 'CHECK constraints must specify checkExpression',
  }
);

/**
 * Zod schema for TableDefinition validation
 */
export const TableDefinitionSchema = z.object({
  tableName: SnakeCaseIdentifierSchema,
  columns: z.array(ColumnDefinitionSchema).min(1),
  constraints: z.array(ConstraintSchema),
  sourceFile: z.string().optional(),
});

/**
 * Zod schema for ModelDesign validation
 * Validates complete database model including all tables and relationships
 */
export const ModelDesignSchema = z.object({
  designId: z.string().min(1),
  targetEngine: TargetEngineSchema,
  tables: z.array(TableDefinitionSchema).min(1),
  designedAt: z.string().datetime(),
  metadata: z.object({
    totalTables: z.number().int().min(0),
    totalColumns: z.number().int().min(0),
    totalConstraints: z.number().int().min(0),
  }),
}).refine(
  (data: z.infer<typeof ModelDesignSchema>) => {
    // Verify metadata counts match actual data
    const actualTables = data.tables.length;
    const actualColumns = data.tables.reduce((sum: number, t: TableDefinition) => sum + t.columns.length, 0);
    const actualConstraints = data.tables.reduce((sum: number, t: TableDefinition) => sum + t.constraints.length, 0);
    
    return data.metadata.totalTables === actualTables &&
           data.metadata.totalColumns === actualColumns &&
           data.metadata.totalConstraints === actualConstraints;
  },
  {
    message: 'Metadata counts must match actual table, column, and constraint counts',
  }
);

/**
 * Type guard to check if a value is a valid ModelDesign
 */
export function isModelDesign(value: unknown): value is ModelDesign {
  return ModelDesignSchema.safeParse(value).success;
}

/**
 * Validates and parses a ModelDesign from unknown input
 * Throws ZodError if validation fails
 */
export function parseModelDesign(value: unknown): ModelDesign {
  return ModelDesignSchema.parse(value);
}

/**
 * Safely validates a ModelDesign without throwing
 * Returns parsed design or null if validation fails
 */
export function safeParseModelDesign(value: unknown): ModelDesign | null {
  const result = ModelDesignSchema.safeParse(value);
  return result.success ? result.data : null;
}
