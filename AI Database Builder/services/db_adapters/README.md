# @autodb/db-adapters

Database adapter services for AWS Athena, Snowflake, and SQL Server. Provides unified interface for connecting to and executing queries against different database engines.

## Features

- **Unified Interface**: Single `IDbAdapter` interface for all database engines
- **Credential Management**: Load credentials from environment variables or AWS Secrets Manager
- **Credential Redaction**: Automatic redaction of sensitive data in logs and error messages
- **Connection Pooling**: Built-in connection pooling for Snowflake and SQL Server
- **Transaction Support**: Transaction management for SQL Server
- **Query Polling**: Automatic result polling for Athena queries
- **Glue Catalog Integration**: Support for AWS Glue Catalog operations with Athena

## Installation

```bash
pnpm install
```

## Usage

### Creating an Adapter

```typescript
import { createAdapter } from '@autodb/db-adapters';
import { AthenaConfig } from '@autodb/shared';

// Create Athena adapter
const adapter = createAdapter(
  'athena',
  {
    engine: 'athena',
    credentials: {
      source: 'env',
      envPrefix: 'ATHENA_',
    },
  },
  {
    engine: 'athena',
    region: 'us-east-1',
    database: 'my_database',
    outputLocation: 's3://my-bucket/query-results/',
  } as AthenaConfig
);

// Connect
await adapter.connect();

// Execute DDL
await adapter.execute('CREATE TABLE users (id INT, name VARCHAR(128))');

// Query data
const result = await adapter.query('SELECT * FROM users');
console.log(result.rows);

// Disconnect
await adapter.disconnect();
```

### Credential Sources

#### Environment Variables

```typescript
const connectionConfig = {
  engine: 'snowflake',
  credentials: {
    source: 'env',
    envPrefix: 'SNOWFLAKE_',
  },
};

// Expects environment variables:
// SNOWFLAKE_USERNAME=myuser
// SNOWFLAKE_PASSWORD=mypass
```

#### AWS Secrets Manager

```typescript
const connectionConfig = {
  engine: 'sqlserver',
  credentials: {
    source: 'aws-secrets-manager',
    secretArn: 'arn:aws:secretsmanager:us-east-1:123456789012:secret:db-creds',
    region: 'us-east-1',
  },
};
```

### Engine-Specific Features

#### Athena

- Automatic query result polling
- Glue Catalog integration
- S3 output location management

```typescript
const athenaAdapter = new AthenaAdapter(connectionConfig, {
  engine: 'athena',
  region: 'us-east-1',
  database: 'analytics',
  workgroup: 'primary',
  outputLocation: 's3://my-bucket/results/',
  catalogName: 'AwsDataCatalog',
});
```

#### Snowflake

- Connection pooling
- Private key authentication support
- Stage and file format operations

```typescript
const snowflakeAdapter = new SnowflakeAdapter(connectionConfig, {
  engine: 'snowflake',
  account: 'my-account',
  warehouse: 'COMPUTE_WH',
  database: 'MY_DB',
  schema: 'PUBLIC',
  role: 'ACCOUNTADMIN',
});
```

#### SQL Server

- Connection pooling
- Transaction support
- Windows authentication support

```typescript
const sqlServerAdapter = new SqlServerAdapter(connectionConfig, {
  engine: 'sqlserver',
  host: 'localhost',
  port: 1433,
  database: 'master',
  schema: 'dbo',
  stagingSchema: 'staging',
  trustServerCertificate: true,
  encrypt: true,
});

// Execute transaction
await sqlServerAdapter.executeTransaction([
  'CREATE TABLE temp (id INT)',
  'INSERT INTO temp VALUES (1)',
  'INSERT INTO temp VALUES (2)',
]);
```

### Credential Redaction

All adapters automatically redact credentials from logs and error messages:

```typescript
import { redactCredentials, redactCredentialsFromObject } from '@autodb/db-adapters';

// Redact from strings
const safe = redactCredentials('password=secret123');
// Output: "password=***REDACTED***"

// Redact from objects
const safeObj = redactCredentialsFromObject({
  username: 'admin',
  password: 'secret',
  query: 'SELECT * FROM users',
});
// Output: { username: 'admin', password: '***REDACTED***', query: 'SELECT * FROM users' }
```

## Requirements Mapping

- **Requirement 7.1-7.9**: Apply changes to target database with credential management
- **Requirement 7.3**: Retrieve credentials from environment variables
- **Requirement 7.4**: Retrieve credentials from AWS Secrets Manager
- **Requirement 7.8**: Log statements without credentials
- **Requirement 10.6-10.7**: Redact credentials from error messages and logs
- **Requirement 11.5**: Engine-specific connection logic

## Architecture

```
services/db_adapters/
├── src/
│   ├── types.ts                 # Core interfaces and types
│   ├── credential-loader.ts     # Credential loading utilities
│   ├── credential-redactor.ts   # Credential redaction utilities
│   ├── athena-adapter.ts        # Athena implementation
│   ├── snowflake-adapter.ts     # Snowflake implementation
│   ├── sqlserver-adapter.ts     # SQL Server implementation
│   ├── adapter-factory.ts       # Factory for creating adapters
│   └── index.ts                 # Public API exports
├── package.json
├── tsconfig.json
└── README.md
```

## Testing

```bash
pnpm test
```

## Building

```bash
pnpm build
```
