# AutoDB Creator - Final Verification Checklist

This checklist verifies the complete AutoDB Creator system is properly integrated and ready for use. Since Node.js/pnpm are not available in the current environment, this document provides step-by-step verification instructions for when the environment is ready.

## Prerequisites

Before starting verification, ensure:

- [ ] Node.js >= 18.0.0 installed
- [ ] pnpm >= 8.0.0 installed
- [ ] Git installed
- [ ] At least one target database available (Athena, Snowflake, or SQL Server)
- [ ] Database credentials configured

## Phase 1: Build Verification

### 1.1 Install Dependencies

```bash
cd /path/to/autodb-creator
make install
```

**Expected outcome**: All dependencies installed without errors

**Verification**:
- [ ] No error messages during installation
- [ ] `node_modules/` directories created in root and all workspaces
- [ ] `pnpm-lock.yaml` generated

### 1.2 Build All Packages

```bash
make build
```

**Expected outcome**: All TypeScript packages compile successfully

**Verification**:
- [ ] `packages/shared/dist/` contains compiled JavaScript and type definitions
- [ ] `services/db_adapters/dist/` contains compiled code
- [ ] `services/generators/dist/` contains compiled code
- [ ] `services/orchestrator/dist/` contains compiled code
- [ ] No TypeScript compilation errors
- [ ] Build completes in dependency order (shared → adapters/generators → orchestrator)

### 1.3 Run Linting

```bash
make lint
```

**Expected outcome**: No linting errors

**Verification**:
- [ ] ESLint runs on all TypeScript files
- [ ] No errors reported
- [ ] Warnings (if any) are acceptable

### 1.4 Format Check

```bash
make format:check
```

**Expected outcome**: All files properly formatted

**Verification**:
- [ ] Prettier validates all files
- [ ] No formatting issues reported

## Phase 2: Integration Verification

### 2.1 Verify Package Imports

Check that orchestrator can import from other packages:

```bash
cd services/orchestrator
node -e "const shared = require('@autodb/shared'); console.log('Shared:', Object.keys(shared).slice(0, 5));"
node -e "const adapters = require('@autodb/db-adapters'); console.log('Adapters:', Object.keys(adapters).slice(0, 5));"
node -e "const generators = require('@autodb/generators'); console.log('Generators:', Object.keys(generators).slice(0, 5));"
```

**Expected outcome**: All imports resolve successfully

**Verification**:
- [ ] Shared package exports visible (ExecutionPlan, ModelDesign, etc.)
- [ ] Adapters package exports visible (createAdapter, IDbAdapter, etc.)
- [ ] Generators package exports visible (AthenaDdlGenerator, etc.)
- [ ] No module resolution errors

### 2.2 Verify Web App Imports

```bash
cd apps/web
node -e "const shared = require('@autodb/shared'); console.log('Web can import shared:', !!shared);"
```

**Expected outcome**: Web app can import shared package

**Verification**:
- [ ] Shared package accessible from web app
- [ ] No module resolution errors

### 2.3 Check TypeScript Declarations

```bash
cd services/orchestrator
npx tsc --noEmit
```

**Expected outcome**: No type errors

**Verification**:
- [ ] TypeScript compilation succeeds
- [ ] All imports have proper type definitions
- [ ] No "Cannot find module" errors

## Phase 3: Service Startup Verification

### 3.1 Start Orchestrator Service

```bash
cd services/orchestrator
pnpm dev
```

**Expected outcome**: Service starts on port 3001

**Verification**:
- [ ] Server starts without errors
- [ ] Console shows: "🚀 AutoDB Orchestrator running on port 3001"
- [ ] Health check endpoint responds: `curl http://localhost:3001/health`
- [ ] Response includes: `{"status":"healthy","service":"orchestrator"}`

### 3.2 Test File Upload Endpoint

```bash
curl -X POST http://localhost:3001/api/upload \
  -F "file=@examples/customers.csv"
```

**Expected outcome**: File uploaded successfully

**Verification**:
- [ ] HTTP 200 response
- [ ] Response includes uploaded file path
- [ ] File appears in `services/orchestrator/uploads/` directory
- [ ] File size validation works (try uploading >500MB file, should return 413)

### 3.3 Test Unsupported Format Rejection

```bash
echo "test" > /tmp/test.txt
curl -X POST http://localhost:3001/api/upload \
  -F "file=@/tmp/test.txt"
```

**Expected outcome**: HTTP 400 error for unsupported format

**Verification**:
- [ ] HTTP 400 response
- [ ] Error message mentions unsupported format

### 3.4 Start Web Application

In a new terminal:

```bash
cd apps/web
pnpm dev
```

**Expected outcome**: Next.js app starts on port 3002

**Verification**:
- [ ] Server starts without errors
- [ ] Console shows: "ready - started server on 0.0.0.0:3002"
- [ ] Browser opens to http://localhost:3002
- [ ] Home page loads with file upload interface

### 3.5 Test Web App Communication

**Verification**:
- [ ] Web app can reach orchestrator health endpoint
- [ ] File upload form works
- [ ] Target engine selection displays (Athena, Snowflake, SQL Server)
- [ ] No CORS errors in browser console

## Phase 4: Workflow Execution Verification

### 4.1 Execute Profiling Phase

```bash
# Upload sample file
UPLOAD_RESPONSE=$(curl -s -X POST http://localhost:3001/api/upload \
  -F "file=@examples/customers.csv")

# Extract file path from response
FILE_PATH=$(echo $UPLOAD_RESPONSE | jq -r '.filePath')

# Create execution plan
PLAN=$(cat examples/execution-plan-sqlserver.json)

# Execute workflow (profiling only)
curl -X POST http://localhost:3001/api/execute \
  -H "Content-Type: application/json" \
  -d "{
    \"executionPlan\": $PLAN,
    \"uploadedFiles\": [\"$FILE_PATH\"]
  }"
```

**Expected outcome**: Profiling completes successfully

**Verification**:
- [ ] HTTP 200 response
- [ ] Workflow ID returned
- [ ] Profiling phase status: "completed"
- [ ] Profiling summary artifact generated
- [ ] Column types inferred correctly (customer_id as integer, email as string, etc.)
- [ ] Primary key detected (customer_id)
- [ ] Statistics calculated (null_count, distinct_count, min, max)

### 4.2 Verify Design Phase

**Expected outcome**: Model design generated

**Verification**:
- [ ] Design phase status: "completed"
- [ ] Model design artifact generated
- [ ] Table name is snake_case (e.g., "customers")
- [ ] Column names are snake_case
- [ ] No SQL reserved words in identifiers
- [ ] Primary key constraint defined
- [ ] Constraints marked as enforced (SQL Server) or informational (Athena/Snowflake)

### 4.3 Verify Generation Phase

**Expected outcome**: All artifacts generated

**Verification**:
- [ ] Generation phase status: "completed"
- [ ] DDL artifact generated (ddl.sql)
- [ ] Load scripts artifact generated (load-scripts.sql)
- [ ] ERD artifact generated (erd.mmd)
- [ ] Views artifact generated (views.sql)
- [ ] Procedures artifact generated (procedures.sql)
- [ ] DDL includes IF NOT EXISTS clauses (if enabled)
- [ ] SQL is properly formatted (uppercase keywords, consistent indentation)

### 4.4 Retrieve Artifacts

```bash
WORKFLOW_ID="<workflow-id-from-previous-step>"

# Get profiling summary
curl http://localhost:3001/api/artifacts/$WORKFLOW_ID/profiling

# Get model design
curl http://localhost:3001/api/artifacts/$WORKFLOW_ID/design

# Get DDL
curl http://localhost:3001/api/artifacts/$WORKFLOW_ID/ddl

# Get ERD
curl http://localhost:3001/api/artifacts/$WORKFLOW_ID/erd

# Get summary
curl http://localhost:3001/api/artifacts/$WORKFLOW_ID/summary
```

**Expected outcome**: All artifacts retrievable

**Verification**:
- [ ] All artifact endpoints return HTTP 200
- [ ] JSON artifacts are valid JSON
- [ ] SQL artifacts are valid SQL
- [ ] Mermaid ERD is valid Mermaid syntax
- [ ] Human summary is readable Markdown

## Phase 5: Database Integration Verification

**Note**: This phase requires actual database credentials

### 5.1 Configure Database Credentials

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your database credentials
# Choose ONE target engine to test
```

**Verification**:
- [ ] Environment variables set for chosen engine
- [ ] Credentials are valid
- [ ] Database is accessible from orchestrator service

### 5.2 Test Database Connection

For SQL Server:
```bash
cd services/db_adapters
node -e "
const { createAdapter, loadCredentials } = require('./dist/index.js');
(async () => {
  const creds = await loadCredentials('sqlserver');
  const adapter = createAdapter('sqlserver', creds);
  await adapter.connect();
  console.log('✅ Connected successfully');
  await adapter.disconnect();
})();
"
```

**Expected outcome**: Connection succeeds

**Verification**:
- [ ] Connection established without errors
- [ ] Credentials loaded correctly
- [ ] Adapter created for target engine
- [ ] Disconnect completes cleanly

### 5.3 Execute Apply Phase

Update execution plan to enable apply:

```json
{
  "apply": {
    "enabled": true,
    "executeDdl": true,
    "executeLoadScripts": false,
    "allowDestructive": false,
    "haltOnError": true
  }
}
```

Execute workflow with apply enabled.

**Expected outcome**: DDL executed against database

**Verification**:
- [ ] Apply phase status: "completed"
- [ ] Tables created in target database
- [ ] No SQL execution errors
- [ ] Execution log shows all statements
- [ ] Credentials redacted in logs

### 5.4 Execute Verification Phase

Enable verification in execution plan:

```json
{
  "verification": {
    "enabled": true,
    "verifyTableDefinitions": true,
    "verifyRowCounts": true,
    "rowCountTolerancePercent": 1
  }
}
```

**Expected outcome**: Verification completes

**Verification**:
- [ ] Verification phase status: "completed"
- [ ] Verification report generated
- [ ] Tables verified successfully
- [ ] Row counts within tolerance
- [ ] Overall status: "passed"

## Phase 6: Multi-File Workflow Verification

### 6.1 Upload Multiple Files

```bash
curl -X POST http://localhost:3001/api/upload -F "file=@examples/customers.csv"
curl -X POST http://localhost:3001/api/upload -F "file=@examples/orders.json"
curl -X POST http://localhost:3001/api/upload -F "file=@examples/products.csv"
```

**Expected outcome**: All files uploaded

**Verification**:
- [ ] All three files uploaded successfully
- [ ] Different file formats handled (CSV, JSON)

### 6.2 Execute Multi-Table Workflow

Execute workflow with all three files.

**Expected outcome**: Multi-table database created

**Verification**:
- [ ] All files profiled
- [ ] Multiple tables in model design
- [ ] Foreign key relationships detected (orders.customer_id → customers.customer_id)
- [ ] DDL includes all tables
- [ ] ERD shows relationships between tables

## Phase 7: Error Handling Verification

### 7.1 Test Invalid File Format

```bash
echo "invalid data" > /tmp/invalid.csv
curl -X POST http://localhost:3001/api/upload -F "file=@/tmp/invalid.csv"
```

**Expected outcome**: Graceful error handling

**Verification**:
- [ ] HTTP 400 or 500 response
- [ ] Error message is descriptive
- [ ] No stack traces exposed in production
- [ ] Credentials not leaked in error messages

### 7.2 Test Invalid Target Engine

```bash
curl -X POST http://localhost:3001/api/plan \
  -H "Content-Type: application/json" \
  -d '{"targetEngine": "invalid_engine"}'
```

**Expected outcome**: HTTP 400 error

**Verification**:
- [ ] HTTP 400 response
- [ ] Error message mentions invalid target engine

### 7.3 Test Destructive Operation Protection

Create DDL with DROP statement, set `allowDestructive: false`.

**Expected outcome**: Execution blocked

**Verification**:
- [ ] Apply phase fails
- [ ] Error message mentions destructive operations
- [ ] No tables dropped

## Phase 8: Docker Verification (Optional)

### 8.1 Build Docker Images

```bash
docker-compose build
```

**Expected outcome**: Images build successfully

**Verification**:
- [ ] Orchestrator image builds
- [ ] Web app image builds
- [ ] No build errors

### 8.2 Start Services with Docker

```bash
docker-compose up -d
```

**Expected outcome**: Services start in containers

**Verification**:
- [ ] Orchestrator container running
- [ ] Web container running
- [ ] Services accessible on expected ports
- [ ] Health checks pass

### 8.3 Test Containerized Workflow

Repeat Phase 4 tests against containerized services.

**Verification**:
- [ ] File upload works
- [ ] Workflow execution works
- [ ] Artifacts retrievable
- [ ] Services communicate correctly

## Phase 9: Documentation Verification

### 9.1 Verify README Files

**Verification**:
- [ ] Root README.md is complete and accurate
- [ ] CONTRIBUTING.md has clear development instructions
- [ ] Each service has its own README.md
- [ ] Examples README.md has working examples
- [ ] All links in documentation work

### 9.2 Verify Example Files

**Verification**:
- [ ] Sample CSV file is valid
- [ ] Sample JSON file is valid
- [ ] Execution plan examples are valid JSON
- [ ] Examples work as documented

### 9.3 Verify Environment Configuration

**Verification**:
- [ ] .env.example includes all required variables
- [ ] Variable descriptions are clear
- [ ] Example values are helpful

## Phase 10: Performance Verification

### 10.1 Test Large File Handling

Upload a file close to 500MB limit.

**Expected outcome**: File processed successfully

**Verification**:
- [ ] Large file uploads without timeout
- [ ] Profiling completes in reasonable time
- [ ] Memory usage stays within limits

### 10.2 Test Concurrent Workflows

Execute multiple workflows simultaneously.

**Expected outcome**: All workflows complete

**Verification**:
- [ ] Multiple workflows can run concurrently
- [ ] No race conditions
- [ ] Artifacts stored correctly for each workflow

## Summary Checklist

### Critical Items (Must Pass)
- [ ] All packages build successfully
- [ ] Orchestrator service starts
- [ ] Web app starts
- [ ] File upload works
- [ ] Profiling phase completes
- [ ] Design phase completes
- [ ] Generation phase completes
- [ ] Artifacts retrievable
- [ ] Database connection works (at least one engine)
- [ ] Error handling works

### Important Items (Should Pass)
- [ ] Apply phase works
- [ ] Verification phase works
- [ ] Multi-file workflows work
- [ ] Foreign key detection works
- [ ] Credential redaction works
- [ ] Docker deployment works

### Nice-to-Have Items (Optional)
- [ ] All three database engines tested
- [ ] Performance tests pass
- [ ] Concurrent workflows tested
- [ ] All documentation verified

## Troubleshooting Guide

### Build Failures
- Clear node_modules: `make clean && make install`
- Check Node.js version: `node --version` (should be >= 18)
- Check pnpm version: `pnpm --version` (should be >= 8)

### Service Startup Failures
- Check port availability: `lsof -i :3001` and `lsof -i :3002`
- Check environment variables: `cat .env`
- Review service logs for specific errors

### Database Connection Failures
- Verify credentials are correct
- Test connection manually using database client
- Check network connectivity
- Review firewall rules

### Workflow Execution Failures
- Check orchestrator logs
- Verify uploaded files are valid
- Ensure execution plan is valid JSON
- Check phase dependencies (design requires profiling, etc.)

## Sign-Off

Once all critical and important items pass, the system is verified and ready for use.

**Verified by**: _______________  
**Date**: _______________  
**Environment**: _______________  
**Notes**: _______________
