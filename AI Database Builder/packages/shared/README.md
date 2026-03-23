# @autodb/shared

Shared TypeScript types, DTOs, and Zod schemas used across all AutoDB Creator services and applications.

## Overview

This package provides common data structures and validation schemas for:
- Execution plans and workflow configuration
- Profiling summaries and statistics
- Model designs with tables, columns, and relationships
- Verification reports and validation results
- Target engine types and type mapping utilities

## Installation

```bash
pnpm install @autodb/shared
```

## Usage

```typescript
import {
  ExecutionPlan,
  ProfilingSummary,
  ModelDesign,
  VerificationReport,
  TargetEngine,
  executionPlanSchema,
  profilingSummarySchema,
  modelDesignSchema,
} from '@autodb/shared';

// Validate execution plan
const plan: ExecutionPlan = {
  workflowId: 'wf-123',
  targetEngine: 'athena',
  phases: {
    profiling: { enabled: true },
    design: { enabled: true },
    generation: { enabled: true },
    apply: { enabled: false },
    verification: { enabled: true },
  },
};

const validated = executionPlanSchema.parse(plan);
```

## Types

### ExecutionPlan

Describes the workflow configuration and phases:

```typescript
interface ExecutionPlan {
  workflowId: string;
  targetEngine: TargetEngine;
  phases: {
    profiling: ProfilingPhaseConfig;
    design: DesignPhaseConfig;
    generation: GenerationPhaseConfig;
    apply: ApplyPhaseConfig;
    verification: VerificationPhaseConfig;
  };
  createdAt: Date;
}
```

### ProfilingSummary

Contains file analysis results:

```typescript
interface ProfilingSummary {
  workflowId: string;
  files: FileProfile[];
  detectedRelationships: ForeignKeyRelationship[];
  completedAt: Date;
}

interface FileProfile {
  fileName: string;
  rowCount: number;
  columns: ColumnProfile[];
  suggestedTableName: string;
  primaryKeyCandidate?: string;
}

interface ColumnProfile {
  name: string;
  inferredType: string;
  nullCount: number;
  distinctCount: number;
  min?: string | number;
  max?: string | number;
}
```

### ModelDesign

Describes the normalized data model:

```typescript
interface ModelDesign {
  workflowId: string;
  targetEngine: TargetEngine;
  tables: TableDefinition[];
  relationships: Relationship[];
  createdAt: Date;
}

interface TableDefinition {
  name: string;
  columns: ColumnDefinition[];
  primaryKey?: PrimaryKeyConstraint;
  foreignKeys: ForeignKeyConstraint[];
  uniqueConstraints: UniqueConstraint[];
}

interface ColumnDefinition {
  name: string;
  type: string;
  nullable: boolean;
  defaultValue?: string;
}
```

### VerificationReport

Contains validation results after database creation:

```typescript
interface VerificationReport {
  workflowId: string;
  targetEngine: TargetEngine;
  tables: TableVerification[];
  overallStatus: 'passed' | 'failed';
  completedAt: Date;
}

interface TableVerification {
  tableName: string;
  exists: boolean;
  expectedRowCount: number;
  actualRowCount: number;
  rowCountMatch: boolean;
  definitionMatch: boolean;
  issues: string[];
}
```

### TargetEngine

Enum for supported database engines:

```typescript
enum TargetEngine {
  Athena = 'athena',
  Snowflake = 'snowflake',
  SQLServer = 'sqlserver',
}
```

## Type Mapping Utilities

### mapToEngineType

Maps generic data types to engine-specific types:

```typescript
import { mapToEngineType, TargetEngine } from '@autodb/shared';

const athenaType = mapToEngineType('integer', TargetEngine.Athena);
// Returns: 'INT'

const snowflakeType = mapToEngineType('decimal', TargetEngine.Snowflake);
// Returns: 'NUMBER(18,4)'

const sqlServerType = mapToEngineType('timestamp', TargetEngine.SQLServer);
// Returns: 'DATETIME2'
```

### Type Mapping Rules

**Athena**:
- `integer` → `INT`
- `decimal` → `DECIMAL(18,4)`
- `string` → `VARCHAR(128)`
- `timestamp` → `TIMESTAMP`
- `date` → `DATE`
- `boolean` → `BOOLEAN`

**Snowflake**:
- `integer` → `NUMBER(38,0)`
- `decimal` → `NUMBER(18,4)`
- `string` → `VARCHAR(128)`
- `timestamp` → `TIMESTAMP_NTZ`
- `date` → `DATE`
- `boolean` → `BOOLEAN`

**SQL Server**:
- `integer` → `INT`
- `decimal` → `DECIMAL(18,4)`
- `string` → `NVARCHAR(128)`
- `timestamp` → `DATETIME2`
- `date` → `DATE`
- `boolean` → `BIT`

## Validation Schemas

All types have corresponding Zod schemas for runtime validation:

```typescript
import { z } from 'zod';
import {
  executionPlanSchema,
  profilingSummarySchema,
  modelDesignSchema,
  verificationReportSchema,
} from '@autodb/shared';

// Validate and parse data
try {
  const plan = executionPlanSchema.parse(inputData);
  console.log('Valid execution plan:', plan);
} catch (error) {
  if (error instanceof z.ZodError) {
    console.error('Validation errors:', error.errors);
  }
}
```

### Schema Features

- **Type Safety**: Ensures data matches expected structure
- **Validation**: Checks constraints (e.g., snake_case identifiers)
- **Parsing**: Converts and validates input data
- **Error Messages**: Descriptive validation error messages

## Identifier Validation

The package includes utilities for validating database identifiers:

```typescript
import { isValidIdentifier, isReservedWord } from '@autodb/shared';

// Check if identifier is valid (snake_case, no reserved words)
const valid = isValidIdentifier('user_id'); // true
const invalid = isValidIdentifier('SELECT'); // false (reserved word)
const invalid2 = isValidIdentifier('userId'); // false (not snake_case)

// Check if word is SQL reserved
const reserved = isReservedWord('SELECT'); // true
const notReserved = isReservedWord('user_id'); // false
```

## Requirements Mapping

This package implements types and schemas for:
- **Requirement 2.1-2.8**: Execution plan generation and serialization
- **Requirement 3.1-3.9**: Profiling summary structure
- **Requirement 4.1-4.12**: Model design with constraints and identifiers
- **Requirement 8.1-8.7**: Verification report structure
- **Requirement 11.1-11.5**: Target engine types and type mapping

## Building

```bash
pnpm build
```

## Testing

```bash
pnpm test
```

## Dependencies

- **zod**: Runtime type validation and parsing
- **typescript**: Type definitions and compilation
