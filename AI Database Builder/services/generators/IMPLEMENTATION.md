# Generators Service Implementation

## Completed Subtasks

### 5.1 ✅ Set up services/generators structure
- Created `package.json` with node-sql-parser dependency
- Created `tsconfig.json` extending root config
- Set up src/ directory with all generator modules
- Added dependency on @autodb/shared

### 5.2 ✅ Implement SQL parser and pretty printer
- Integrated node-sql-parser library
- Created `parse()` function for SQL syntax validation
- Created `prettyPrint()` function with consistent formatting
- Implemented uppercase keywords and consistent indentation
- Added `isValidSql()` helper for validation without throwing

### 5.4 ✅ Implement Athena DDL generator
- Created `AthenaDdlGenerator` class
- Generates Glue Catalog CREATE EXTERNAL TABLE statements
- Generates CTAS statements with Parquet output format
- Adds partition definitions for date columns
- Includes IF NOT EXISTS clauses for idempotency
- Stores PK/FK as informational TBLPROPERTIES

### 5.5 ✅ Implement Snowflake DDL generator
- Created `SnowflakeDdlGenerator` class
- Generates DATABASE and SCHEMA definitions
- Generates TABLE definitions with informational constraints (NOT ENFORCED)
- Generates FILE FORMAT definitions for CSV parsing
- Generates STAGE definitions for file uploads
- Includes IF NOT EXISTS clauses for idempotency

### 5.6 ✅ Implement SQL Server DDL generator
- Created `SqlServerDdlGenerator` class
- Generates staging schema definitions
- Generates TABLE definitions with enforced constraints
- Includes IF NOT EXISTS logic using sys.objects checks
- Supports PRIMARY KEY, FOREIGN KEY, UNIQUE constraints
- Uses proper SQL Server syntax with brackets and GO statements

### 5.7 ✅ Implement load script generators
- Created `AthenaLoadGenerator` with CTAS statements
- Created `SnowflakeLoadGenerator` with COPY INTO statements
- Created `SqlServerLoadGenerator` with BULK INSERT statements
- Includes TRUNCATE/DROP statements for idempotent reloads
- Alternative OPENROWSET support for SQL Server

### 5.8 ✅ Implement stored procedure generator
- Created `ProcedureGenerator` class with engine-specific templates
- Generates procedures in correct syntax for each engine
- Athena: Limited support with comments (Athena doesn't support stored procedures)
- Snowflake: CREATE OR REPLACE PROCEDURE with SQL language
- SQL Server: CREATE OR ALTER PROCEDURE with proper syntax

### 5.9 ✅ Implement view generator
- Created `ViewGenerator` class with engine-specific templates
- Generates views in correct syntax for each engine
- Athena: CREATE OR REPLACE VIEW
- Snowflake: CREATE OR REPLACE VIEW with full qualification
- SQL Server: DROP IF EXISTS + CREATE VIEW with GO statements

### 5.10 ✅ Implement ERD generator
- Created `ErdGenerator` class for Mermaid diagrams
- Generates entity definitions with columns and types
- Includes constraint annotations (PK, FK, UK, NOT NULL)
- Generates relationship lines for foreign keys
- Outputs valid Mermaid entity-relationship diagram syntax

## Files Created

```
services/generators/
├── package.json
├── tsconfig.json
├── README.md
├── IMPLEMENTATION.md
└── src/
    ├── index.ts
    ├── sql-parser.ts
    ├── athena-ddl-generator.ts
    ├── snowflake-ddl-generator.ts
    ├── sqlserver-ddl-generator.ts
    ├── load-script-generators.ts
    ├── procedure-generator.ts
    ├── view-generator.ts
    └── erd-generator.ts
```

## Key Design Decisions

### Idempotency
All generators include idempotent operations:
- Athena: DROP TABLE IF EXISTS before CTAS
- Snowflake: IF NOT EXISTS clauses, TRUNCATE before COPY INTO
- SQL Server: sys.objects checks, TRUNCATE before BULK INSERT

### Engine-Specific Syntax
Each generator respects engine-specific requirements:
- Athena: Glue Catalog, EXTERNAL TABLES, TBLPROPERTIES
- Snowflake: NOT ENFORCED constraints, FILE FORMAT, STAGE
- SQL Server: Enforced constraints, brackets, GO statements

### Type Mapping
Uses `mapTypeToEngine()` from @autodb/shared for consistent type conversion:
- VARCHAR(128) for IDs
- DECIMAL(18,4) for monetary values
- Engine-native DATE/TIMESTAMP types

### SQL Formatting
Consistent formatting across all generators:
- Uppercase SQL keywords
- 2-space indentation
- Proper line breaks for readability

## Next Steps

To complete task 5, the following optional subtasks remain:

### 5.3 (Optional) Write property test for DDL parse round-trip
- Test that parse → prettyPrint → parse produces equivalent AST
- Validates requirement 6.5

### 5.11 (Optional) Write unit tests for generators
- Test DDL generation for each engine
- Test load script generation
- Test SQL parsing and formatting
- Test ERD Mermaid output validity

## Dependencies Required

Before building, run:
```bash
pnpm install
```

This will install:
- node-sql-parser: ^5.0.0
- @autodb/shared: workspace:*
- typescript: ^5.3.3
- vitest: ^1.2.2

## Build

```bash
pnpm build
```

This compiles TypeScript to JavaScript in the `dist/` directory.
