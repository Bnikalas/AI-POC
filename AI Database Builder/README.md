# AutoDB Creator

Automated Database Creator - Build analytics-ready databases from uploaded files.

## Overview

AutoDB Creator is a monorepo containing a Next.js web application and Node.js microservices that coordinate to create normalized databases from CSV, JSON, and Parquet files. The system profiles data, designs schemas, generates engine-specific SQL, applies changes, and verifies results for Athena, Snowflake, and SQL Server.

## Architecture

```
autodb-creator/
├── apps/
│   └── web/              # Next.js 14 web application
├── services/
│   ├── orchestrator/     # Express API coordinator
│   ├── db_adapters/      # Database connection adapters
│   └── generators/       # SQL and artifact generators
├── packages/
│   └── shared/           # Shared types, DTOs, and schemas
└── Makefile              # Common development commands
```

## Quick Start

```bash
# Install dependencies
make install

# Build all packages
make build

# Configure environment
cp .env.example .env
# Edit .env with your database credentials

# Start orchestrator service
cd services/orchestrator && pnpm dev

# Start web application (in another terminal)
cd apps/web && pnpm dev
```

Visit http://localhost:3002 to access the web interface.

**📚 New to AutoDB?** See [QUICK_START.md](QUICK_START.md) for a 5-minute setup guide.

**🧪 Ready to verify?** See [VERIFICATION_CHECKLIST.md](VERIFICATION_CHECKLIST.md) for comprehensive testing.

**📦 Want examples?** See [examples/README.md](examples/README.md) for sample workflows.

## Services

### Orchestrator
Express service that coordinates the workflow phases:
- File upload handling (CSV, JSON, Parquet up to 500MB)
- Profiling execution (type inference, PK/FK detection)
- Model design generation (normalized schemas with snake_case)
- SQL generation (engine-specific DDL and load scripts)
- Database apply operations (with credential redaction)
- Verification reporting (row count validation with 1% tolerance)

**API**: http://localhost:3001  
**Documentation**: [services/orchestrator/README.md](services/orchestrator/README.md)

### Database Adapters
Connection adapters for target engines:
- **Athena**: AWS Glue Catalog + S3, query result polling
- **Snowflake**: Connection pooling, private key auth support
- **SQL Server**: Transaction support, Windows auth support

**Documentation**: [services/db_adapters/README.md](services/db_adapters/README.md)

### Generators
SQL and artifact generation:
- **DDL**: Engine-specific CREATE statements with idempotency
- **Load Scripts**: CTAS (Athena), COPY INTO (Snowflake), BULK INSERT (SQL Server)
- **Procedures & Views**: Engine-specific syntax
- **ERD**: Mermaid entity-relationship diagrams
- **SQL Parser**: Validation and pretty printing

**Documentation**: [services/generators/README.md](services/generators/README.md)

### Web Application
Next.js 14 interface with:
- File upload with drag-and-drop
- Target engine selection (Athena, Snowflake, SQL Server)
- Real-time workflow execution monitoring
- Artifact viewer (DDL, ERD, verification reports)

**URL**: http://localhost:3002  
**Documentation**: [apps/web/README.md](apps/web/README.md)

## Packages

### Shared
Common types, DTOs, and Zod schemas:
- ExecutionPlan, ProfilingSummary, ModelDesign
- VerificationReport, TargetEngine types
- Type mapping utilities for each engine

**Documentation**: [packages/shared/README.md](packages/shared/README.md)

## Environment Variables

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

### Required Variables

**AWS Athena**:
```bash
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
ATHENA_DATABASE=autodb_database
ATHENA_OUTPUT_LOCATION=s3://your-bucket/athena-results/
```

**Snowflake**:
```bash
SNOWFLAKE_ACCOUNT=your_account.region
SNOWFLAKE_USER=your_username
SNOWFLAKE_PASSWORD=your_password
SNOWFLAKE_DATABASE=AUTODB_DATABASE
SNOWFLAKE_WAREHOUSE=COMPUTE_WH
```

**SQL Server**:
```bash
SQLSERVER_HOST=localhost
SQLSERVER_PORT=1433
SQLSERVER_DATABASE=AutoDB
SQLSERVER_USER=sa
SQLSERVER_PASSWORD=your_password
```

### Optional: AWS Secrets Manager

Instead of environment variables, store credentials in AWS Secrets Manager:

```bash
USE_SECRETS_MANAGER=true
ATHENA_SECRET_NAME=autodb/athena
SNOWFLAKE_SECRET_NAME=autodb/snowflake
SQLSERVER_SECRET_NAME=autodb/sqlserver
```

## Development

### Local Development

```bash
# Install dependencies
make install

# Build all packages (required before first run)
make build

# Run tests
make test

# Lint code
make lint

# Format code
make format

# Clean build artifacts
make clean
```

### Running Services Individually

```bash
# Orchestrator (port 3001)
cd services/orchestrator
pnpm dev

# Web app (port 3002)
cd apps/web
pnpm dev
```

### Docker Development

```bash
# Start all services with Docker Compose
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Include SQL Server for local testing
docker-compose --profile with-sqlserver up -d
```

**Docker Services**:
- **orchestrator**: http://localhost:3001
- **web**: http://localhost:3002
- **sqlserver** (optional): localhost:1433

### Development Workflow

1. Make changes to source files
2. Run `make build` to compile TypeScript
3. Run `make test` to verify changes
4. Run `make lint` to check code style

## Target Engines

### Athena
- **DDL**: Glue Catalog external tables with TBLPROPERTIES for PK/FK
- **Load**: CTAS statements with Parquet output format
- **Partitioning**: Automatic partitioning on date columns
- **Constraints**: Informational only (not enforced)

### Snowflake
- **DDL**: DATABASE, SCHEMA, FILE FORMAT, STAGE, TABLE
- **Load**: COPY INTO from stages with file format
- **Constraints**: NOT ENFORCED (informational)
- **Features**: CLUSTER BY support, private key auth

### SQL Server
- **DDL**: Enforced PRIMARY KEY, FOREIGN KEY, UNIQUE, CHECK constraints
- **Load**: BULK INSERT or OPENROWSET statements
- **Schema**: Staging schema pattern for data loading
- **Types**: DATETIME2 for timestamps, DECIMAL(18,4) for money

## Workflow Phases

1. **Profiling**: Analyze uploaded files for schema, types, statistics
2. **Design**: Create normalized model with snake_case identifiers
3. **Generation**: Produce engine-specific DDL, load scripts, ERD
4. **Apply** (optional): Execute SQL against target database
5. **Verification**: Validate table creation and row counts

## Documentation

- **[QUICK_START.md](QUICK_START.md)** - Get started in 5 minutes
- **[VERIFICATION_CHECKLIST.md](VERIFICATION_CHECKLIST.md)** - Comprehensive testing guide
- **[INTEGRATION_SUMMARY.md](INTEGRATION_SUMMARY.md)** - Integration verification report
- **[examples/README.md](examples/README.md)** - Sample workflows and data
- **[CONTRIBUTING.md](CONTRIBUTING.md)** - Development guidelines

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, coding standards, and PR process.

## License

MIT
