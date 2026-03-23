# AutoDB Orchestrator Service

Node/Express service that coordinates the entire AutoDB workflow: profiling uploaded files, designing normalized data models, generating engine-specific SQL, applying changes to target databases, and verifying results.

## Features

- **File Upload**: Accept CSV, JSON, and Parquet files up to 500MB
- **Profiler**: Analyze files to infer schema, types, and relationships
- **Designer**: Create normalized data models with snake_case identifiers
- **Applier**: Execute DDL and load scripts against Athena, Snowflake, or SQL Server
- **Verifier**: Validate database state with row count tolerance checking

## Installation

```bash
pnpm install
```

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
# Server
PORT=3001
NODE_ENV=development

# File uploads
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=500

# Database credentials (see .env.example for all options)
```

## Development

```bash
# Start development server with hot reload
pnpm dev

# Build for production
pnpm build

# Start production server
pnpm start
```

## API Endpoints

### Health Check
```
GET /health
```

### File Upload
```
POST /api/upload
Content-Type: multipart/form-data

Body: file (CSV, JSON, or Parquet)
```

## Components

### Profiler
Analyzes uploaded files to extract:
- Column names and inferred types
- Statistics (null count, distinct count, min/max)
- Potential primary keys (unique, non-null columns)
- Potential foreign keys (value overlap > 80%)

### Designer
Creates normalized data models with:
- snake_case identifiers (no SQL reserved words)
- Engine-native type mappings
- Primary and foreign key constraints
- Enforced constraints for SQL Server, informational for Athena/Snowflake

### Applier
Executes SQL statements with:
- Credential loading from env vars or AWS Secrets Manager
- Credential redaction in logs
- Destructive operation detection
- Statement-level error handling

### Verifier
Validates database state by:
- Checking table existence
- Comparing row counts with 1% tolerance
- Verifying table definitions match model design

## Requirements

- Node.js >= 18.0.0
- pnpm >= 8.0.0
- Access to target database (Athena, Snowflake, or SQL Server)

## Architecture

```
orchestrator/
├── src/
│   ├── components/
│   │   ├── profiler.ts      # File analysis
│   │   ├── designer.ts      # Model design
│   │   ├── applier.ts       # SQL execution
│   │   └── verifier.ts      # State validation
│   ├── routes/
│   │   └── upload.ts        # File upload endpoint
│   ├── server.ts            # Express setup
│   └── index.ts             # Main entry point
└── uploads/                 # Temporary file storage
```

## Dependencies

- **@autodb/shared**: Shared types and schemas
- **@autodb/db-adapters**: Database connection adapters
- **@autodb/generators**: SQL generation utilities
- **express**: Web framework
- **multer**: File upload handling
- **papaparse**: CSV parsing
- **parquetjs**: Parquet file reading
