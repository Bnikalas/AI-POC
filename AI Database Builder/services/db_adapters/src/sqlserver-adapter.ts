/**
 * SQL Server Database Adapter
 * 
 * Implements database adapter for SQL Server with connection pooling and transaction support.
 * Requirements: 5.11-5.12, 7.1-7.9, 11.5
 */

import * as sql from 'mssql';
import { SqlServerConfig } from '@autodb/shared';
import { IDbAdapter, ConnectionConfig, QueryResult, ExecutionResult } from './types';
import { loadCredentials } from './credential-loader';
import { redactCredentials } from './credential-redactor';

/**
 * SQL Server adapter implementing IDbAdapter
 * Requirements: 5.11-5.12, 7.1-7.9, 11.5
 */
export class SqlServerAdapter implements IDbAdapter {
  private pool: sql.ConnectionPool | null = null;
  private config: SqlServerConfig;
  private connected: boolean = false;
  private credentials: Record<string, unknown> = {};

  constructor(
    private connectionConfig: ConnectionConfig,
    sqlServerConfig: SqlServerConfig
  ) {
    this.config = sqlServerConfig;
  }

  /**
   * Connect to SQL Server
   * Requirements: 7.3, 7.4
   */
  async connect(): Promise<void> {
    try {
      // Load credentials
      this.credentials = await loadCredentials(this.connectionConfig.credentials);

      // Build connection configuration
      const poolConfig: sql.config = {
        server: this.config.host,
        port: this.config.port || 1433,
        database: this.config.database,
        user: String(this.credentials.username || this.credentials.user || ''),
        password: String(this.credentials.password || ''),
        options: {
          encrypt: this.config.encrypt !== false, // Default to true
          trustServerCertificate: this.config.trustServerCertificate || false,
          enableArithAbort: true,
        },
        pool: {
          max: 10,
          min: 0,
          idleTimeoutMillis: 30000,
        },
      };

      // Support for Windows authentication
      if (this.credentials.domain) {
        poolConfig.domain = String(this.credentials.domain);
      }

      // Create connection pool
      this.pool = new sql.ConnectionPool(poolConfig);

      // Connect to pool
      await this.pool.connect();

      this.connected = true;
      this.log(`Connected to SQL Server database: ${this.config.database}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to connect to SQL Server: ${redactCredentials(message)}`);
    }
  }

  /**
   * Execute a SQL statement (DDL/DML)
   * Requirements: 7.5, 7.6, 7.8
   */
  async execute(sql: string): Promise<ExecutionResult> {
    if (!this.connected || !this.pool) {
      throw new Error('Not connected to SQL Server');
    }

    try {
      // Log statement without credentials
      this.log(`Executing SQL: ${redactCredentials(sql)}`);

      // Execute statement
      const result = await this.pool.request().query(sql);

      return {
        success: true,
        rowsAffected: result.rowsAffected.reduce((sum: number, count: number) => sum + count, 0),
        message: 'Statement executed successfully',
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to execute SQL: ${redactCredentials(message)}`);
    }
  }

  /**
   * Execute a query and return results
   * Requirements: 7.5, 7.6, 7.8
   */
  async query(sqlText: string): Promise<QueryResult> {
    if (!this.connected || !this.pool) {
      throw new Error('Not connected to SQL Server');
    }

    try {
      // Log statement without credentials
      this.log(`Executing query: ${redactCredentials(sqlText)}`);

      // Execute query
      const result = await this.pool.request().query(sqlText);

      // Extract field metadata
      const fields = result.recordset && result.recordset.columns
        ? Object.entries(result.recordset.columns).map(([name, col]) => ({
            name,
            type: (col as any).type?.name || 'unknown',
          }))
        : [];

      // Convert recordset to array of records
      const rows: Record<string, unknown>[] = result.recordset || [];

      return {
        rows,
        rowCount: rows.length,
        fields,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to execute query: ${redactCredentials(message)}`);
    }
  }

  /**
   * Execute a statement within a transaction
   * Requirements: 5.11-5.12
   * 
   * @param statements - Array of SQL statements to execute in transaction
   * @returns Execution result
   */
  async executeTransaction(statements: string[]): Promise<ExecutionResult> {
    if (!this.connected || !this.pool) {
      throw new Error('Not connected to SQL Server');
    }

    const transaction = new sql.Transaction(this.pool);

    try {
      // Begin transaction
      await transaction.begin();
      this.log('Transaction started');

      let totalRowsAffected = 0;

      // Execute each statement
      for (const stmt of statements) {
        this.log(`Executing in transaction: ${redactCredentials(stmt)}`);
        const request = new sql.Request(transaction);
        const result = await request.query(stmt);
        totalRowsAffected += result.rowsAffected.reduce((sum: number, count: number) => sum + count, 0);
      }

      // Commit transaction
      await transaction.commit();
      this.log('Transaction committed');

      return {
        success: true,
        rowsAffected: totalRowsAffected,
        message: `Transaction completed successfully (${statements.length} statements)`,
      };
    } catch (error) {
      // Rollback on error
      try {
        await transaction.rollback();
        this.log('Transaction rolled back');
      } catch (rollbackError) {
        this.log(`Failed to rollback transaction: ${rollbackError}`);
      }

      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Transaction failed: ${redactCredentials(message)}`);
    }
  }

  /**
   * Disconnect from SQL Server
   */
  async disconnect(): Promise<void> {
    if (this.pool) {
      await this.pool.close();
    }

    this.pool = null;
    this.connected = false;
    this.credentials = {};
    this.log('Disconnected from SQL Server');
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected && this.pool !== null && this.pool.connected;
  }

  /**
   * Get engine type
   */
  getEngine(): 'sqlserver' {
    return 'sqlserver';
  }

  /**
   * Log message with credential redaction
   * Requirements: 7.8, 10.6, 10.7
   */
  private log(message: string): void {
    console.log(`[SqlServerAdapter] ${redactCredentials(message)}`);
  }
}
