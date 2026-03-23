/**
 * @autodb/db-adapters
 * 
 * Database adapter services for Athena, Snowflake, and SQL Server.
 * Provides connection management, query execution, and credential handling.
 * 
 * Requirements: 7.1-7.9, 11.1-11.5
 */

// Core types and interfaces
export {
  type IDbAdapter,
  type ConnectionConfig,
  type CredentialConfig,
  type LoadedCredentials,
  type QueryResult,
  type ExecutionResult,
} from './types';

// Credential management
export {
  loadCredentials,
  loadCredentialsFromEnv,
  loadCredentialsFromSecretsManager,
} from './credential-loader';

export {
  redactCredentials,
  redactCredentialsFromObject,
  createRedactingLogger,
} from './credential-redactor';

// Database adapters
export { AthenaAdapter } from './athena-adapter';
export { SnowflakeAdapter } from './snowflake-adapter';
export { SqlServerAdapter } from './sqlserver-adapter';

// Adapter factory
export { createAdapter } from './adapter-factory';
