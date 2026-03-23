/**
 * Database Adapter Types
 * 
 * Core interfaces and types for database adapters.
 * Requirements: 7.1-7.9, 11.1-11.5
 */

import { TargetEngine } from '@autodb/shared';

/**
 * Connection configuration for database adapters
 */
export interface ConnectionConfig {
  engine: TargetEngine;
  credentials: CredentialConfig;
  options?: Record<string, unknown>;
}

/**
 * Credential configuration supporting multiple sources
 */
export interface CredentialConfig {
  source: 'env' | 'aws-secrets-manager';
  // For env source
  envPrefix?: string;
  // For AWS Secrets Manager source
  secretArn?: string;
  region?: string;
}

/**
 * Credentials loaded from source (structure varies by engine)
 */
export interface LoadedCredentials {
  [key: string]: string | number | boolean | undefined;
}

/**
 * Query execution result
 */
export interface QueryResult {
  rows: Record<string, unknown>[];
  rowCount: number;
  fields?: Array<{ name: string; type: string }>;
}

/**
 * Statement execution result (for DDL/DML without result sets)
 */
export interface ExecutionResult {
  success: boolean;
  rowsAffected?: number;
  message?: string;
}

/**
 * Base interface for all database adapters
 * Requirements: 7.1-7.9, 11.5
 */
export interface IDbAdapter {
  /**
   * Connect to the target database
   * Loads credentials and establishes connection
   */
  connect(): Promise<void>;

  /**
   * Execute a SQL statement
   * @param sql - SQL statement to execute
   * @returns Execution result
   */
  execute(sql: string): Promise<ExecutionResult>;

  /**
   * Execute a query and return results
   * @param sql - SQL query to execute
   * @returns Query results
   */
  query(sql: string): Promise<QueryResult>;

  /**
   * Disconnect from the target database
   * Cleans up connection resources
   */
  disconnect(): Promise<void>;

  /**
   * Check if adapter is currently connected
   */
  isConnected(): boolean;

  /**
   * Get the target engine type
   */
  getEngine(): TargetEngine;
}
