/**
 * Snowflake Database Adapter
 * 
 * Implements database adapter for Snowflake with connection pooling.
 * Requirements: 5.7-5.10, 7.1-7.9, 11.5
 */

import * as snowflake from 'snowflake-sdk';
import { SnowflakeConfig } from '@autodb/shared';
import { IDbAdapter, ConnectionConfig, QueryResult, ExecutionResult } from './types';
import { loadCredentials } from './credential-loader';
import { redactCredentials } from './credential-redactor';

/**
 * Snowflake adapter implementing IDbAdapter
 * Requirements: 5.7-5.10, 7.1-7.9, 11.5
 */
export class SnowflakeAdapter implements IDbAdapter {
  private connection: snowflake.Connection | null = null;
  private config: SnowflakeConfig;
  private connected: boolean = false;
  private credentials: Record<string, unknown> = {};

  constructor(
    private connectionConfig: ConnectionConfig,
    snowflakeConfig: SnowflakeConfig
  ) {
    this.config = snowflakeConfig;
  }

  /**
   * Connect to Snowflake
   * Requirements: 7.3, 7.4
   */
  async connect(): Promise<void> {
    try {
      // Load credentials
      this.credentials = await loadCredentials(this.connectionConfig.credentials);

      // Build connection options
      const connectionOptions: snowflake.ConnectionOptions = {
        account: this.config.account,
        username: String(this.credentials.username || this.credentials.user || ''),
        password: String(this.credentials.password || ''),
        warehouse: this.config.warehouse,
        database: this.config.database,
        schema: this.config.schema,
        role: this.config.role,
      };

      // Support for private key authentication (if provided)
      if (this.credentials.private_key) {
        connectionOptions.privateKey = String(this.credentials.private_key);
        connectionOptions.privateKeyPass = this.credentials.private_key_pass
          ? String(this.credentials.private_key_pass)
          : undefined;
      }

      // Create connection
      this.connection = snowflake.createConnection(connectionOptions);

      // Connect with promise wrapper
      await new Promise<void>((resolve, reject) => {
        this.connection!.connect((err: Error | undefined, conn: snowflake.Connection) => {
          if (err) {
            reject(new Error(`Failed to connect: ${err.message}`));
          } else {
            resolve();
          }
        });
      });

      this.connected = true;
      this.log(`Connected to Snowflake database: ${this.config.database}.${this.config.schema}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to connect to Snowflake: ${redactCredentials(message)}`);
    }
  }

  /**
   * Execute a SQL statement (DDL/DML)
   * Requirements: 7.5, 7.6, 7.8
   */
  async execute(sql: string): Promise<ExecutionResult> {
    if (!this.connected || !this.connection) {
      throw new Error('Not connected to Snowflake');
    }

    try {
      // Log statement without credentials
      this.log(`Executing SQL: ${redactCredentials(sql)}`);

      // Execute statement
      const result = await this.executeStatement(sql);

      return {
        success: true,
        rowsAffected: result.rowCount,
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
  async query(sql: string): Promise<QueryResult> {
    if (!this.connected || !this.connection) {
      throw new Error('Not connected to Snowflake');
    }

    try {
      // Log statement without credentials
      this.log(`Executing query: ${redactCredentials(sql)}`);

      // Execute query
      const result = await this.executeStatement(sql);

      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to execute query: ${redactCredentials(message)}`);
    }
  }

  /**
   * Execute a statement and return results
   * Handles both queries (with result sets) and statements (DDL/DML)
   */
  private async executeStatement(sql: string): Promise<QueryResult> {
    if (!this.connection) {
      throw new Error('Connection not initialized');
    }

    return new Promise<QueryResult>((resolve, reject) => {
      this.connection!.execute({
        sqlText: sql,
        complete: (err: Error | undefined, stmt: snowflake.Statement, rows: any[] | undefined) => {
          if (err) {
            reject(new Error(`Snowflake execution error: ${err.message}`));
            return;
          }

          // Get column metadata
          const columns = stmt.getColumns();
          const fields = columns.map((col: any) => ({
            name: col.getName(),
            type: col.getType(),
          }));

          // Convert rows to records
          const resultRows: Record<string, unknown>[] = [];
          if (rows && Array.isArray(rows)) {
            for (const row of rows) {
              const record: Record<string, unknown> = {};
              for (let i = 0; i < fields.length; i++) {
                const field = fields[i];
                record[field.name] = row[field.name];
              }
              resultRows.push(record);
            }
          }

          resolve({
            rows: resultRows,
            rowCount: resultRows.length,
            fields,
          });
        },
      });
    });
  }

  /**
   * Disconnect from Snowflake
   */
  async disconnect(): Promise<void> {
    if (this.connection) {
      await new Promise<void>((resolve, reject) => {
        this.connection!.destroy((err: Error | undefined) => {
          if (err) {
            reject(new Error(`Failed to disconnect: ${err.message}`));
          } else {
            resolve();
          }
        });
      });
    }

    this.connection = null;
    this.connected = false;
    this.credentials = {};
    this.log('Disconnected from Snowflake');
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected && this.connection !== null;
  }

  /**
   * Get engine type
   */
  getEngine(): 'snowflake' {
    return 'snowflake';
  }

  /**
   * Log message with credential redaction
   * Requirements: 7.8, 10.6, 10.7
   */
  private log(message: string): void {
    console.log(`[SnowflakeAdapter] ${redactCredentials(message)}`);
  }
}
