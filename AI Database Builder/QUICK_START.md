# AutoDB Creator - Quick Start Guide

Get AutoDB Creator running in 5 minutes.

## Prerequisites

- Node.js >= 18.0.0
- pnpm >= 8.0.0
- Database credentials (Athena, Snowflake, or SQL Server)

## Installation

```bash
# Clone and navigate to project
cd autodb-creator

# Install dependencies
make install

# Build all packages
make build
```

## Configuration

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your database credentials
# Minimum: configure ONE target engine
nano .env
```

**Example for SQL Server**:
```bash
SQLSERVER_HOST=localhost
SQLSERVER_PORT=1433
SQLSERVER_DATABASE=AutoDB
SQLSERVER_USER=sa
SQLSERVER_PASSWORD=YourPassword123
```

## Start Services

**Terminal 1 - Orchestrator**:
```bash
cd services/orchestrator
pnpm dev
```

**Terminal 2 - Web App**:
```bash
cd apps/web
pnpm dev
```

## Verify Installation

```bash
# Check orchestrator health
curl http://localhost:3001/health

# Expected: {"status":"healthy","service":"orchestrator",...}
```

## Run Your First Workflow

### Option 1: Web Interface (Easiest)

1. Open browser to http://localhost:3002
2. Upload `examples/customers.csv`
3. Select target engine (e.g., SQL Server)
4. Configure options:
   - Enable: Profiling, Design, Generation
   - Disable: Apply (for first test)
5. Click "Execute Workflow"
6. View generated artifacts

### Option 2: API (Advanced)

```bash
# 1. Upload file
UPLOAD_RESPONSE=$(curl -s -X POST http://localhost:3001/api/upload \
  -F "file=@examples/customers.csv")

echo $UPLOAD_RESPONSE
# Note the filePath from response

# 2. Create execution plan
curl -X POST http://localhost:3001/api/plan \
  -H "Content-Type: application/json" \
  -d '{
    "targetEngine": "sqlserver",
    "profiling": { "enabled": true },
    "design": { "enabled": true },
    "generation": {
      "enabled": true,
      "generateDdl": true,
      "generateLoadScripts": true,
      "generateErd": true
    },
    "apply": { "enabled": false },
    "verification": { "enabled": false }
  }'

# Note the workflowId from response

# 3. Execute workflow
curl -X POST http://localhost:3001/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "executionPlan": { ... },
    "uploadedFiles": ["uploads/1234567890-customers.csv"]
  }'

# 4. Get artifacts
WORKFLOW_ID="your-workflow-id"
curl http://localhost:3001/api/artifacts/$WORKFLOW_ID/ddl
curl http://localhost:3001/api/artifacts/$WORKFLOW_ID/erd
curl http://localhost:3001/api/artifacts/$WORKFLOW_ID/summary
```

## What You'll Get

After running a workflow, you'll receive:

- **profiling-summary.json** - Data analysis with types, statistics, PK/FK detection
- **model-design.json** - Normalized schema with tables, columns, constraints
- **ddl.sql** - Engine-specific CREATE statements
- **load-scripts.sql** - Engine-specific data loading commands
- **erd.mmd** - Mermaid entity-relationship diagram
- **summary.md** - Human-readable summary

## Next Steps

### Test with Your Own Data

```bash
# Upload your CSV/JSON/Parquet file
curl -X POST http://localhost:3001/api/upload \
  -F "file=@/path/to/your/data.csv"

# Follow the same workflow steps
```

### Enable Database Apply

Once you're confident with the generated SQL:

1. Review the DDL artifact
2. Update execution plan: `"apply": { "enabled": true }`
3. Execute workflow
4. Tables will be created in your database

### Try Multi-Table Workflows

```bash
# Upload related files
curl -X POST http://localhost:3001/api/upload -F "file=@examples/customers.csv"
curl -X POST http://localhost:3001/api/upload -F "file=@examples/orders.json"
curl -X POST http://localhost:3001/api/upload -F "file=@examples/products.csv"

# Execute with all files
# AutoDB will detect relationships and create foreign keys
```

## Common Issues

### Port Already in Use

```bash
# Check what's using the port
lsof -i :3001
lsof -i :3002

# Kill the process or change port in .env
PORT=3003 pnpm dev
```

### Build Errors

```bash
# Clean and rebuild
make clean
make install
make build
```

### Database Connection Fails

```bash
# Test connection manually
# For SQL Server:
sqlcmd -S localhost -U sa -P YourPassword123

# Check environment variables
cat .env | grep SQLSERVER
```

### File Upload Fails

- Check file size (max 500MB)
- Verify file format (CSV, JSON, Parquet only)
- Check orchestrator logs for details

## Getting Help

- **Examples**: See `examples/README.md` for detailed workflows
- **Verification**: See `VERIFICATION_CHECKLIST.md` for comprehensive testing
- **Integration**: See `INTEGRATION_SUMMARY.md` for architecture details
- **Contributing**: See `CONTRIBUTING.md` for development guidelines
- **Service Docs**: Check each service's README.md

## Development Commands

```bash
make install    # Install dependencies
make build      # Build all packages
make test       # Run tests
make lint       # Check code style
make format     # Format code
make clean      # Clean build artifacts
```

## Docker Deployment

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

Services will be available at:
- Orchestrator: http://localhost:3001
- Web App: http://localhost:3002

## Architecture Overview

```
┌─────────────────┐
│   Web App       │  Next.js 14 (Port 3002)
│   (apps/web)    │
└────────┬────────┘
         │ HTTP API
         ▼
┌─────────────────┐
│  Orchestrator   │  Express (Port 3001)
│  (services/     │  Coordinates workflow phases
│   orchestrator) │
└────────┬────────┘
         │
    ┌────┴────┬──────────┐
    ▼         ▼          ▼
┌────────┐ ┌──────┐ ┌────────┐
│DB      │ │Gener-│ │Shared  │
│Adapters│ │ators │ │Types   │
└────────┘ └──────┘ └────────┘
    │
    ▼
┌─────────────────────────────┐
│  Target Databases           │
│  Athena / Snowflake / SQL   │
└─────────────────────────────┘
```

## Success Criteria

You've successfully set up AutoDB Creator when:

✅ Both services start without errors  
✅ Health check returns "healthy"  
✅ File upload works  
✅ Workflow executes and generates artifacts  
✅ Generated SQL is valid for your target engine  
✅ (Optional) Apply phase creates tables in your database  

## Ready to Go!

You're now ready to use AutoDB Creator. Start with the example files, then try your own data.

For detailed workflows and advanced features, see `examples/README.md`.
