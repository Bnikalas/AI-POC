# Workflow Endpoints Implementation

## Overview

This document describes the implementation of Task 8: Orchestrator Workflow Endpoints. The implementation provides a complete REST API for executing AutoDB workflows from plan generation through verification.

## Implemented Components

### 1. Execution Plan Endpoint (POST /api/plan)

**File:** `src/routes/plan.ts`

**Purpose:** Generates ExecutionPlan JSON from workflow configuration.

**Request Body:**
```json
{
  "targetEngine": "athena" | "snowflake" | "sqlserver",
  "enableProfiling": true,
  "enableDesign": true,
  "enableGeneration": true,
  "enableApply": false,
  "enableVerification": true,
  "allowDestructive": false,
  "generateProcedures": false,
  "generateViews": false
}
```

**Response:**
```json
{
  "success": true,
  "plan": {
    "workflowId": "uuid",
    "targetEngine": "athena",
    "createdAt": "ISO-8601",
    "profiling": { ... },
    "design": { ... },
    "generation": { ... },
    "apply": { ... },
    "verification": { ... }
  }
}
```

**Features:**
- Validates target engine (athena, snowflake, sqlserver)
- Generates unique workflow ID
- Sets engine-specific defaults (e.g., enforceConstraints for SQL Server)
- Returns complete execution plan with all phase configurations

### 2. Workflow Execution Endpoint (POST /api/execute)

**File:** `src/routes/execute.ts`

**Purpose:** Executes workflow phases sequentially with state management.

**Request Body:**
```json
{
  "plan": { /* ExecutionPlan object */ },
  "uploadedFiles": ["/path/to/file1.csv", "/path/to/file2.json"],
  "retryPhase": "profiling" // optional
}
```

**Response (202 Accepted):**
```json
{
  "success": true,
  "message": "Workflow execution started",
  "workflowId": "uuid",
  "statusUrl": "/api/status/uuid",
  "artifactsUrl": "/api/artifacts/uuid"
}
```

**Features:**
- Validates execution plan using Zod schemas
- Initializes workflow state
- Executes phases asynchronously (non-blocking)
- Supports phase re-execution for retries
- Returns immediately with status/artifact URLs

### 3. Workflow Status Endpoint (GET /api/status/:workflowId)

**File:** `src/routes/execute.ts`

**Purpose:** Retrieves current workflow execution status.

**Response:**
```json
{
  "success": true,
  "workflowId": "uuid",
  "phases": [
    {
      "phase": "profiling",
      "status": "completed",
      "startedAt": "ISO-8601",
      "completedAt": "ISO-8601"
    },
    {
      "phase": "design",
      "status": "running",
      "startedAt": "ISO-8601"
    },
    ...
  ],
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601"
}
```

**Phase Statuses:**
- `pending` - Not yet started
- `running` - Currently executing
- `completed` - Successfully finished
- `failed` - Encountered error
- `skipped` - Disabled in plan

### 4. Artifact Retrieval Endpoints (GET /api/artifacts/:workflowId/*)

**File:** `src/routes/artifacts.ts`

**Purpose:** Provides access to all generated workflow artifacts.

**Supported Artifact Types:**
- `profiling` - profiling-summary.json
- `design` - model-design.json
- `ddl` - ddl.sql
- `load-scripts` - load-scripts.sql
- `procedures` - procedures.sql
- `views` - views.sql
- `erd` - erd.mmd (Mermaid format)
- `verification` - verification-report.json
- `summary` - summary.md (human-readable)

**Example Requests:**
```
GET /api/artifacts/uuid/profiling
GET /api/artifacts/uuid/ddl
GET /api/artifacts/uuid/summary
GET /api/artifacts/uuid  (lists all artifacts)
```

**Response (single artifact):**
Returns artifact content with appropriate Content-Type:
- JSON: `application/json`
- SQL: `text/plain`
- Markdown: `text/markdown`
- Mermaid: `text/plain`

**Response (list all):**
```json
{
  "success": true,
  "workflowId": "uuid",
  "artifacts": {
    "profiling": {
      "available": true,
      "url": "/api/artifacts/uuid/profiling",
      "filename": "profiling-summary.json",
      "size": 1234
    },
    ...
  }
}
```

## Supporting Components

### 5. Workflow State Manager

**File:** `src/workflow-state.ts`

**Purpose:** Manages workflow state persistence and artifact storage.

**Key Features:**
- Initializes workflow state from execution plan
- Tracks phase execution status (pending → running → completed/failed)
- Stores artifacts in workflow-specific directories
- Supports state loading/saving for retries
- Maintains execution timestamps

**State Structure:**
```typescript
interface WorkflowState {
  workflowId: string;
  executionPlan: ExecutionPlan;
  uploadedFiles: string[];
  phases: PhaseState[];
  artifacts: {
    profilingSummary?: ProfilingSummary;
    modelDesign?: ModelDesign;
    ddl?: string;
    loadScripts?: string;
    procedures?: string;
    views?: string;
    erd?: string;
    verificationReport?: VerificationReport;
    humanSummary?: string;
  };
  createdAt: string;
  updatedAt: string;
}
```

### 6. Workflow Executor

**File:** `src/workflow-executor.ts`

**Purpose:** Orchestrates execution of all workflow phases in sequence.

**Phase Execution Order:**
1. **Profiling** - Analyzes uploaded files
2. **Design** - Creates normalized data model
3. **Generation** - Produces DDL, load scripts, procedures, views, ERD
4. **Apply** - Executes SQL against target database
5. **Verification** - Validates database state

**Key Features:**
- Sequential phase execution with dependency management
- Error handling with phase-specific error capture
- Artifact generation and storage
- Engine-specific generator configuration
- Database connection management (connect/disconnect)
- Automatic human summary generation

**Generator Configuration:**
- Reads database/schema names from environment variables
- Provides engine-specific options (S3 paths for Athena, stage names for Snowflake, etc.)
- Supports idempotent operations (IF NOT EXISTS clauses)

### 7. Human Summary Generator

**File:** `src/summary-generator.ts`

**Purpose:** Generates human-readable Markdown summaries.

**Summary Sections:**
1. **Header** - Workflow ID, target engine, timestamps
2. **Execution Status** - Phase completion status with icons
3. **Why This Design** - Up to 6 bullets explaining design decisions
4. **Database Schema** - Tables with column counts and row counts
5. **How to Run** - Up to 6 bullets with execution instructions
6. **Warnings & Recommendations** - Issues and suggestions
7. **Generated Artifacts** - List of available artifacts

**Design Reasoning Examples:**
- Normalized schema with snake_case identifiers
- Engine-specific optimizations (Parquet for Athena, COPY INTO for Snowflake)
- Constraint enforcement strategy
- Type mapping decisions

**Run Instructions Examples:**
- Download artifacts from API
- Configure credentials
- Execute DDL and load scripts
- Review verification report

## Error Handling

**File:** `src/server.ts` (already implemented in Task 7.2)

**Features:**
- Captures error messages and stack traces
- Returns HTTP 500 for internal errors
- Includes phase and component names in errors
- Redacts credentials from error messages and logs
- Handles multer file upload errors (413 for size, 400 for format)

**Error Response Format:**
```json
{
  "error": "Error type",
  "message": "Redacted error message",
  "phase": "profiling",
  "component": "Profiler",
  "stack": "Stack trace (dev only)"
}
```

## Environment Variables

The workflow executor uses these environment variables for generator configuration:

**Athena:**
- `ATHENA_DATABASE` - Database name (default: autodb)
- `ATHENA_S3_LOCATION` - S3 path for raw data (default: s3://autodb-data/raw)
- `ATHENA_S3_OUTPUT` - S3 path for processed data (default: s3://autodb-data/processed)

**Snowflake:**
- `SNOWFLAKE_DATABASE` - Database name (default: AUTODB)
- `SNOWFLAKE_SCHEMA` - Schema name (default: PUBLIC)
- `SNOWFLAKE_STAGE` - Stage name (default: autodb_stage)
- `SNOWFLAKE_FILE_FORMAT` - File format name (default: autodb_csv_format)

**SQL Server:**
- `SQLSERVER_DATABASE` - Database name (default: AutoDB)
- `SQLSERVER_SCHEMA` - Schema name (default: dbo)
- `SQLSERVER_STAGING_SCHEMA` - Staging schema (default: staging)
- `SQLSERVER_DATA_PATH` - Data file path (default: C:\Data\)

**Workflow State:**
- `WORKFLOW_STATE_DIR` - Directory for workflow state (default: ./workflow-state)

## API Usage Example

### Complete Workflow Execution

```bash
# 1. Upload files
curl -X POST http://localhost:3001/api/upload \
  -F "file=@data.csv"

# Response: { "success": true, "file": { "path": "/uploads/123-data.csv" } }

# 2. Generate execution plan
curl -X POST http://localhost:3001/api/plan \
  -H "Content-Type: application/json" \
  -d '{
    "targetEngine": "snowflake",
    "enableApply": true,
    "allowDestructive": false
  }'

# Response: { "success": true, "plan": { "workflowId": "abc-123", ... } }

# 3. Execute workflow
curl -X POST http://localhost:3001/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "plan": { ... },
    "uploadedFiles": ["/uploads/123-data.csv"]
  }'

# Response: { "success": true, "workflowId": "abc-123", "statusUrl": "..." }

# 4. Check status
curl http://localhost:3001/api/status/abc-123

# Response: { "phases": [ { "phase": "profiling", "status": "completed" }, ... ] }

# 5. Download artifacts
curl http://localhost:3001/api/artifacts/abc-123/ddl > ddl.sql
curl http://localhost:3001/api/artifacts/abc-123/summary > summary.md
```

## Requirements Coverage

This implementation satisfies the following requirements:

### Task 8.1 - Execution Plan Endpoint ✅
- POST /api/plan accepts workflow config
- Generates ExecutionPlan JSON with all phase configurations
- Validates target engine
- Returns serialized plan

### Task 8.2 - Workflow Execution Endpoint ✅
- POST /api/execute accepts ExecutionPlan + file refs
- Executes phases sequentially (profiling → design → generation → apply → verification)
- Maintains workflow state across phases
- Supports phase re-execution for retries
- Returns 202 Accepted with status URL

### Task 8.4 - Artifact Retrieval Endpoints ✅
- GET /api/artifacts/:workflowId/:artifactType for all artifact types
- Supports: profiling, design, ddl, load-scripts, procedures, views, erd, verification, summary
- Returns appropriate Content-Type headers
- Provides artifact listing endpoint

### Task 8.5 - Human Summary Generator ✅
- Generates Markdown summary with structured sections
- "Why this design" section (≤6 bullets)
- "How to run" section (≤6 bullets)
- Includes table names and row counts
- Includes warnings and recommendations

### Task 8.6 - Error Handling Middleware ✅
- Already implemented in server.ts (Task 7.2)
- Captures errors with phase/component context
- Redacts credentials from errors
- Returns appropriate HTTP status codes

## Testing

Basic test structure created in `src/__tests__/workflow-endpoints.test.ts`.

For full testing:
1. Install dependencies: `pnpm install`
2. Run tests: `pnpm test`
3. Run integration tests with actual database connections

## Next Steps

To complete the workflow system:
1. Test with actual file uploads and database connections
2. Add optional property-based tests (Task 8.3)
3. Add optional integration tests (Task 8.7)
4. Deploy orchestrator service
5. Connect web UI (Task 10)

## Files Created/Modified

**New Files:**
- `src/routes/plan.ts` - Execution plan endpoint
- `src/routes/execute.ts` - Workflow execution and status endpoints
- `src/routes/artifacts.ts` - Artifact retrieval endpoints
- `src/workflow-state.ts` - Workflow state management
- `src/workflow-executor.ts` - Phase orchestration
- `src/summary-generator.ts` - Human-readable summary generation
- `src/__tests__/workflow-endpoints.test.ts` - Basic tests
- `WORKFLOW_ENDPOINTS.md` - This documentation

**Modified Files:**
- `src/index.ts` - Registered new routes and exported new components
- `src/server.ts` - Updated root endpoint to list new endpoints (already had error handling)
