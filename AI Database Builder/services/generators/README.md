# AutoDB Generators Service

SQL DDL, load script, procedure, view, and ERD generators for Athena, Snowflake, and SQL Server.

## Overview

This service provides engine-specific code generation for:
- **DDL (Data Definition Language)**: CREATE TABLE, DATABASE, SCHEMA statements
- **Load Scripts**: CTAS, COPY INTO, BULK INSERT statements
- **Stored Procedures**: Engine-specific procedure syntax
- **Views**: CREATE VIEW statements
- **ERD**: Mermaid entity-relationship diagrams

## Features

### SQL Parser and Pretty Printer
- Validates SQL syntax using node-sql-parser
- Formats SQL with uppercase keywords and consistent indentation
- Supports round-trip parsing (parse → format → parse)

### DDL Generators

#### Athena DDL Generator
- Generates Glue Catalog CREATE EXTERNAL TABLE statements
- Creates CTAS statements with Parquet output format
- Adds partition definitions for date columns
- Includes IF NOT EXISTS clauses for idempotency
- Stores PK/FK as informational TBLPROPERTIES

#### Snowflake DDL Generator
- Generates DATABASE and SCHEMA definitions
- Creates FILE FORMAT and STAGE definitions
- Generates TABLE definitions with informational constraints (NOT ENFORCED)
- Includes IF NOT EXISTS clauses for idempotency

#### SQL Server DDL Generator
- Generates staging schema definitions
- Creates TABLE definitions with enforced constraints
- Uses sys.objects checks for IF NOT EXISTS logic
- Supports PRIMARY KEY, FOREIGN KEY, UNIQUE, and CHECK constraints

### Load Script Generators

#### Athena Load Generator
- Generates CTAS statements for Parquet conversion
- Uses DROP TABLE IF EXISTS for idempotent reloads

#### Snowflake Load Generator
- Generates COPY INTO statements from stages
- Includes TRUNCATE TABLE for idempotent reloads
- Configurable file format and stage names

#### SQL Server Load Generator
- Generates BULK INSERT statements
- Includes TRUNCATE TABLE for idempotent reloads
- Alternative OPENROWSET support

## Usage

```typescript
import {
  AthenaDdlGenerator,
  SnowflakeDdlGenerator,
  SqlServerDdlGenerator,
  AthenaLoadGenerator,
  SnowflakeLoadGenerator,
  SqlServerLoadGenerator,
  ErdGenerator,
  parse,
  prettyPrint
} from '@autodb/generators';
import { ModelDesign } from '@autodb/shared';

// Generate Athena DDL
const athenaGen = new AthenaDdlGenerator({
  database: 'my_database',
  s3Location: 's3://my-bucket/data/',
  s3OutputLocation: 's3://my-bucket/output/',
  includeIfNotExists: true
});
const athenaDdl = athenaGen.generateDdl(modelDesign);

// Generate Snowflake DDL
const snowflakeGen = new SnowflakeDdlGenerator({
  database: 'MY_DATABASE',
  schema: 'PUBLIC',
  includeIfNotExists: true
});
const snowflakeDdl = snowflakeGen.generateDdl(modelDesign);

// Generate SQL Server DDL
const sqlServerGen = new SqlServerDdlGenerator({
  database: 'MyDatabase',
  schema: 'dbo',
  stagingSchema: 'staging',
  includeIfNotExists: true
});
const sqlServerDdl = sqlServerGen.generateDdl(modelDesign);

// Generate ERD
const erdGen = new ErdGenerator();
const mermaidErd = erdGen.generateErd(modelDesign);

// Parse and format SQL
const ast = parse('SELECT * FROM users WHERE id = 1');
const formatted = prettyPrint('select * from users where id=1');
```

## Requirements

Implements requirements 5.1-5.16 and 6.1-6.5 from the AutoDB Creator specification.

## Dependencies

- `@autodb/shared`: Shared types and schemas
- `node-sql-parser`: SQL parsing and validation
