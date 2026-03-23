# AutoDB Creator Examples

This directory contains sample data files and example workflows to help you get started with AutoDB Creator.

## Sample Data Files

### 1. customers.csv
Sample customer data with typical e-commerce fields:
- customer_id (unique identifier)
- email, first_name, last_name
- registration_date
- total_orders, lifetime_value

### 2. orders.json
Sample order data in JSON format:
- order_id (unique identifier)
- customer_id (foreign key to customers)
- order_date, total_amount, status

### 3. products.csv
Sample product catalog:
- product_id (unique identifier)
- product_name, category, price
- stock_quantity, is_active

## Example Workflows

### Basic Workflow: Single File Upload

1. **Upload a file**
   ```bash
   curl -X POST http://localhost:3001/api/upload \
     -F "file=@examples/customers.csv"
   ```

2. **Generate execution plan**
   ```bash
   curl -X POST http://localhost:3001/api/plan \
     -H "Content-Type: application/json" \
     -d '{
       "targetEngine": "sqlserver",
       "profiling": { "enabled": true },
       "design": { "enabled": true },
       "generation": { "enabled": true, "generateDdl": true, "generateLoadScripts": true, "generateErd": true },
       "apply": { "enabled": false },
       "verification": { "enabled": false }
     }'
   ```

3. **Execute workflow**
   ```bash
   curl -X POST http://localhost:3001/api/execute \
     -H "Content-Type: application/json" \
     -d '{
       "executionPlan": { ... },
       "uploadedFiles": ["uploads/1234567890-customers.csv"]
     }'
   ```

### Multi-Table Workflow

Upload multiple related files to create a normalized database:

```bash
# Upload customers
curl -X POST http://localhost:3001/api/upload -F "file=@examples/customers.csv"

# Upload orders
curl -X POST http://localhost:3001/api/upload -F "file=@examples/orders.json"

# Upload products
curl -X POST http://localhost:3001/api/upload -F "file=@examples/products.csv"

# Execute workflow with all files
curl -X POST http://localhost:3001/api/execute \
  -H "Content-Type: application/json" \
  -d '{
    "executionPlan": { ... },
    "uploadedFiles": [
      "uploads/1234567890-customers.csv",
      "uploads/1234567891-orders.json",
      "uploads/1234567892-products.csv"
    ]
  }'
```

## Target Engine Examples

### Athena Example

```json
{
  "targetEngine": "athena",
  "profiling": { "enabled": true },
  "design": { "enabled": true },
  "generation": {
    "enabled": true,
    "generateDdl": true,
    "generateLoadScripts": true,
    "generateErd": true,
    "includeIfNotExists": true
  },
  "apply": { "enabled": false },
  "verification": { "enabled": false }
}
```

**Environment variables required:**
```bash
AWS_REGION=us-east-1
AWS_ACCESS_KEY_ID=your_key
AWS_SECRET_ACCESS_KEY=your_secret
ATHENA_DATABASE=autodb_database
ATHENA_OUTPUT_LOCATION=s3://your-bucket/athena-results/
ATHENA_S3_LOCATION=s3://your-bucket/raw-data/
ATHENA_S3_OUTPUT=s3://your-bucket/processed-data/
```

### Snowflake Example

```json
{
  "targetEngine": "snowflake",
  "profiling": { "enabled": true },
  "design": { "enabled": true },
  "generation": {
    "enabled": true,
    "generateDdl": true,
    "generateLoadScripts": true,
    "generateErd": true,
    "includeIfNotExists": true
  },
  "apply": { "enabled": true, "allowDestructive": false },
  "verification": { "enabled": true, "rowCountTolerancePercent": 1 }
}
```

**Environment variables required:**
```bash
SNOWFLAKE_ACCOUNT=your_account.region
SNOWFLAKE_USER=your_username
SNOWFLAKE_PASSWORD=your_password
SNOWFLAKE_DATABASE=AUTODB_DATABASE
SNOWFLAKE_WAREHOUSE=COMPUTE_WH
SNOWFLAKE_SCHEMA=PUBLIC
```

### SQL Server Example

```json
{
  "targetEngine": "sqlserver",
  "profiling": { "enabled": true },
  "design": { "enabled": true },
  "generation": {
    "enabled": true,
    "generateDdl": true,
    "generateLoadScripts": true,
    "generateErd": true,
    "includeIfNotExists": true
  },
  "apply": { "enabled": true, "allowDestructive": false },
  "verification": { "enabled": true, "rowCountTolerancePercent": 1 }
}
```

**Environment variables required:**
```bash
SQLSERVER_HOST=localhost
SQLSERVER_PORT=1433
SQLSERVER_DATABASE=AutoDB
SQLSERVER_USER=sa
SQLSERVER_PASSWORD=your_password
SQLSERVER_SCHEMA=dbo
SQLSERVER_STAGING_SCHEMA=staging
```

## Using the Web Interface

1. Start the services:
   ```bash
   # Terminal 1: Start orchestrator
   cd services/orchestrator && pnpm dev

   # Terminal 2: Start web app
   cd apps/web && pnpm dev
   ```

2. Open browser to http://localhost:3002

3. Follow the workflow:
   - **Upload**: Drag and drop sample files
   - **Configure**: Select target engine and options
   - **Execute**: Run the workflow
   - **View Artifacts**: See generated DDL, ERD, and reports

## Expected Outputs

After running a workflow, you'll receive:

- **profiling-summary.json**: Data analysis with types, statistics, PK/FK detection
- **model-design.json**: Normalized schema with tables, columns, constraints
- **ddl.sql**: Engine-specific CREATE statements
- **load-scripts.sql**: Engine-specific data loading commands
- **procedures.sql**: Sample stored procedures
- **views.sql**: Sample views
- **erd.mmd**: Mermaid entity-relationship diagram
- **verification-report.json**: Validation results (if apply enabled)
- **summary.md**: Human-readable summary

## Troubleshooting

### File Upload Fails
- Check file size (max 500MB)
- Verify file format (CSV, JSON, Parquet only)
- Check orchestrator logs

### Connection Errors
- Verify environment variables are set
- Test database connectivity manually
- Check credentials in AWS Secrets Manager (if used)

### DDL Generation Issues
- Review profiling summary for type inference
- Check for SQL reserved words in column names
- Verify target engine is supported

### Apply Phase Fails
- Enable dry run first to test
- Check database permissions
- Review execution logs for specific errors
- Ensure `allowDestructive: true` if dropping tables

## Next Steps

- Review generated artifacts in `services/orchestrator/artifacts/`
- Customize execution plans for your use case
- Add your own data files
- Integrate with CI/CD pipelines
- Extend with custom generators or adapters
