# Orchestrator Service Implementation

## Overview

The orchestrator service is the core Node/Express service that coordinates the entire AutoDB workflow. It implements profiling, design, apply, and verification phases as modular components.

## Implemented Components

### 1. Express Server Setup (`src/server.ts`)
- JSON body parser with 10MB limit
- CORS middleware with configurable origins
- Multer file upload with 500MB limit
- File type validation (CSV, JSON, Parquet only)
- Health check endpoint at `/health`
- Error handling middleware with credential redaction
- Request logging

**Requirements**: 1.1-1.6, 10.1-10.7

### 2. File Upload Endpoint (`src/routes/upload.ts`)
- POST `/api/upload` endpoint
- Accepts single file with key "file"
- Validates file format (.csv, .json, .parquet)
- Returns 413 for files > 500MB
- Returns 400 for unsupported formats
- Stores files with timestamp prefix to avoid collisions

**Requirements**: 1.1-1.6

### 3. Profiler Component (`src/components/profiler.ts`)
Analyzes uploaded files to generate ProfilingSummary:

**Features**:
- CSV parsing with papaparse
- JSON parsing (array or single object)
- Parquet parsing with parquetjs
- Column type inference (string, integer, decimal, boolean, date, timestamp)
- Statistics calculation (null count, distinct count, min, max)
- Primary key detection (unique + non-null)
- Foreign key detection (>80% value overlap)
- Sample value extraction (up to 5 per column)
- Error handling with descriptive messages

**Type Inference Logic**:
- Boolean: matches true/false/yes/no/0/1
- Integer: matches -?\d+
- Decimal: matches -?\d+\.?\d*
- Date: matches YYYY-MM-DD
- Timestamp: matches ISO 8601 or parseable dates
- String: default fallback

**Requirements**: 3.1-3.9

### 4. Designer Component (`src/components/designer.ts`)
Creates normalized ModelDesign from ProfilingSummary:

**Features**:
- Table name sanitization (snake_case, no reserved words)
- Column name sanitization (snake_case, no reserved words)
- Type mapping to ColumnDataType
- VARCHAR(128) for string/ID columns
- DECIMAL(18,4) for decimal columns
- DATETIME2 for SQL Server timestamps, TIMESTAMP for others
- Primary key constraint generation
- Foreign key constraint generation
- Enforced constraints for SQL Server, informational for Athena/Snowflake
- Multi-table model support with cross-table FK relationships

**Identifier Sanitization**:
1. Convert to lowercase
2. Replace non-alphanumeric with underscore
3. Collapse multiple underscores
4. Remove leading/trailing underscores
5. Ensure starts with letter (prefix "col_" if needed)
6. Avoid SQL reserved words (suffix "_col" if needed)

**Requirements**: 4.1-4.12

### 5. Applier Component (`src/components/applier.ts`)
Executes DDL and load scripts against target databases:

**Features**:
- Credential loading via db_adapters
- Database connection management
- DDL execution with statement splitting
- Load script execution
- Destructive operation detection (DROP, TRUNCATE, DELETE)
- allowDestructive flag enforcement
- Dry run mode support
- Statement-level error handling (halt on first error)
- Execution logging with credential redaction
- Statement truncation for logs (100 chars)

**Destructive Operations**:
- DROP TABLE/DATABASE/SCHEMA/INDEX/VIEW
- TRUNCATE TABLE
- DELETE FROM

**Requirements**: 7.1-7.9

### 6. Verifier Component (`src/components/verifier.ts`)
Validates database state after apply operations:

**Features**:
- Table existence checking (engine-specific queries)
- Row count validation with configurable tolerance (default 1%)
- Table definition comparison (basic implementation)
- Per-table verification results
- Overall status calculation (passed/failed/skipped)
- Summary statistics (total, passed, failed, skipped)
- Error collection and reporting

**Engine-Specific Queries**:
- Athena: `SHOW TABLES LIKE 'table_name'`
- Snowflake: `SHOW TABLES LIKE 'TABLE_NAME'`
- SQL Server: `SELECT COUNT(*) FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'table_name'`

**Requirements**: 8.1-8.7

## Configuration

### Environment Variables
```bash
PORT=3001                    # Server port
NODE_ENV=development         # Environment
UPLOAD_DIR=./uploads         # File upload directory
MAX_FILE_SIZE_MB=500         # Max file size
CORS_ORIGIN=*                # CORS origin

# Database credentials (see .env.example)
```

### File Upload Limits
- Max file size: 500MB (configurable via MAX_FILE_SIZE_MB)
- Allowed formats: .csv, .json, .parquet
- Storage: Local filesystem with timestamp prefix

## Error Handling

### File Upload Errors
- 413: File too large (> 500MB)
- 400: Unsupported file format
- 400: No file provided

### Profiling Errors
- Parse errors captured in ProfilingSummary.parseErrors
- Empty files rejected with error message
- Invalid formats handled gracefully

### Apply Errors
- Connection failures with redacted credentials
- Statement execution failures halt workflow
- Destructive operations blocked unless allowed

### Verification Errors
- Table not found errors
- Row count query failures
- Connection errors

## Logging

All components log to console with:
- Timestamps in ISO 8601 format
- Emoji indicators (✅ success, ❌ error, 📊 info)
- Credential redaction in all log messages
- Statement truncation for readability

## Testing

Unit tests are marked as optional in the task list for faster MVP delivery. The implementation focuses on core functionality with comprehensive error handling.

## Future Enhancements

1. **Workflow Orchestration**: Implement full workflow execution endpoint
2. **Artifact Storage**: Persist generated artifacts (DDL, load scripts, ERD)
3. **Execution Plan**: Generate and execute multi-phase plans
4. **Human Summary**: Generate markdown summaries
5. **Advanced Verification**: Full schema comparison beyond row counts
6. **Streaming**: Support large file streaming for >500MB files
7. **Batch Processing**: Process multiple files in parallel
8. **Retry Logic**: Automatic retry with exponential backoff
9. **Progress Tracking**: Real-time progress updates via WebSocket

## Dependencies

### Production
- express: Web framework
- cors: CORS middleware
- multer: File upload handling
- papaparse: CSV parsing
- parquetjs: Parquet file reading
- uuid: Unique ID generation
- dotenv: Environment variable loading

### Workspace
- @autodb/shared: Shared types and schemas
- @autodb/db-adapters: Database adapters
- @autodb/generators: SQL generators

## Architecture Decisions

### Modular Components
Each workflow phase (profiler, designer, applier, verifier) is implemented as a separate class for:
- Testability
- Reusability
- Clear separation of concerns

### Credential Security
- Never log credentials
- Redact credentials in error messages
- Load from env vars or AWS Secrets Manager
- Use db_adapters for secure connection management

### Idempotency
- IF NOT EXISTS clauses in DDL (handled by generators)
- TRUNCATE before load (handled by generators)
- Destructive operation detection and blocking

### Error Handling
- Fail fast: halt on first error
- Descriptive error messages
- Error collection for reporting
- Graceful degradation where possible

## Compliance with Requirements

✅ **Requirement 1**: File uploads (CSV, JSON, Parquet, 500MB limit)
✅ **Requirement 3**: File profiling (types, stats, PK/FK detection)
✅ **Requirement 4**: Model design (snake_case, type mapping, constraints)
✅ **Requirement 7**: Apply changes (DDL/load execution, credential handling)
✅ **Requirement 8**: Verification (row counts, tolerance checking)
✅ **Requirement 10**: Error handling (messages, redaction, status codes)
✅ **Requirement 11**: Multi-engine support (Athena, Snowflake, SQL Server)

## Status

**Completed Tasks**:
- ✅ 7.1: Set up services/orchestrator structure
- ✅ 7.2: Implement Express server setup
- ✅ 7.3: Implement file upload endpoint
- ✅ 7.5: Implement profiler component
- ✅ 7.7: Implement designer component
- ✅ 7.9: Implement applier component
- ✅ 7.11: Implement verifier component

**Skipped Tasks** (optional for MVP):
- ⊘ 7.4: Write unit tests for file upload endpoint
- ⊘ 7.6: Write unit tests for profiler
- ⊘ 7.8: Write unit tests for designer
- ⊘ 7.10: Write unit tests for applier
- ⊘ 7.12: Write unit tests for verifier

The orchestrator service core is now complete and ready for integration with workflow endpoints (Task 8).
