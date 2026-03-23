/**
 * Athena Database Adapter
 * 
 * Implements database adapter for AWS Athena with Glue Catalog integration.
 * Requirements: 5.4-5.6, 7.1-7.9, 11.5
 */

import {
  AthenaClient,
  StartQueryExecutionCommand,
  GetQueryExecutionCommand,
  GetQueryResultsCommand,
  QueryExecutionState,
} from '@aws-sdk/client-athena';
import { GlueClient, GetDatabaseCommand, GetTableCommand } from '@aws-sdk/client-glue';
import { AthenaConfig } from '@autodb/shared';
import { IDbAdapter, ConnectionConfig, QueryResult, ExecutionResult } from './types';
import { loadCredentials } from './credential-loader';
import { redactCredentials } from './credential-redactor';

/**
 * Athena adapter implementing IDbAdapter
 * Requirements: 5.4-5.6, 7.1-7.9, 11.5
 */
export class AthenaAdapter implements IDbAdapter {
  private athenaClient: AthenaClient | null = null;
  private glueClient: GlueClient | null = null;
  private config: AthenaConfig;
  private connected: boolean = false;
  private credentials: Record<string, unknown> = {};

  constructor(
    private connectionConfig: ConnectionConfig,
    athenaConfig: AthenaConfig
  ) {
    this.config = athenaConfig;
  }

  /**
   * Connect to Athena
   * Requirements: 7.3, 7.4
   */
  async connect(): Promise<void> {
    try {
      // Load credentials
      this.credentials = await loadCredentials(this.connectionConfig.credentials);

      // Initialize Athena client
      this.athenaClient = new AthenaClient({
        region: this.config.region,
        credentials: this.credentials.access_key_id && this.credentials.secret_access_key
          ? {
              accessKeyId: String(this.credentials.access_key_id),
              secretAccessKey: String(this.credentials.secret_access_key),
              sessionToken: this.credentials.session_token
                ? String(this.credentials.session_token)
                : undefined,
            }
          : undefined, // Use default credential chain if not provided
      });

      // Initialize Glue client for catalog operations
      this.glueClient = new GlueClient({
        region: this.config.region,
        credentials: this.credentials.access_key_id && this.credentials.secret_access_key
          ? {
              accessKeyId: String(this.credentials.access_key_id),
              secretAccessKey: String(this.credentials.secret_access_key),
              sessionToken: this.credentials.session_token
                ? String(this.credentials.session_token)
                : undefined,
            }
          : undefined,
      });

      // Verify connection by checking if database exists
      await this.verifyDatabase();

      this.connected = true;
      this.log(`Connected to Athena database: ${this.config.database}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to connect to Athena: ${redactCredentials(message)}`);
    }
  }

  /**
   * Verify that the configured database exists in Glue Catalog
   */
  private async verifyDatabase(): Promise<void> {
    if (!this.glueClient) {
      throw new Error('Glue client not initialized');
    }

    try {
      const command = new GetDatabaseCommand({
        CatalogId: this.config.catalogName,
        Name: this.config.database,
      });
      await this.glueClient.send(command);
    } catch (error) {
      throw new Error(
        `Database '${this.config.database}' not found in Glue Catalog: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * Execute a SQL statement (DDL/DML)
   * Requirements: 7.5, 7.6, 7.8
   */
  async execute(sql: string): Promise<ExecutionResult> {
    if (!this.connected || !this.athenaClient) {
      throw new Error('Not connected to Athena');
    }

    try {
      // Log statement without credentials
      this.log(`Executing SQL: ${redactCredentials(sql)}`);

      // Start query execution
      const queryExecutionId = await this.startQueryExecution(sql);

      // Wait for query to complete
      await this.waitForQueryCompletion(queryExecutionId);

      return {
        success: true,
        message: `Query executed successfully: ${queryExecutionId}`,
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
    if (!this.connected || !this.athenaClient) {
      throw new Error('Not connected to Athena');
    }

    try {
      // Log statement without credentials
      this.log(`Executing query: ${redactCredentials(sql)}`);

      // Start query execution
      const queryExecutionId = await this.startQueryExecution(sql);

      // Wait for query to complete
      await this.waitForQueryCompletion(queryExecutionId);

      // Get query results
      const results = await this.getQueryResults(queryExecutionId);

      return results;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Failed to execute query: ${redactCredentials(message)}`);
    }
  }

  /**
   * Start query execution and return execution ID
   */
  private async startQueryExecution(sql: string): Promise<string> {
    if (!this.athenaClient) {
      throw new Error('Athena client not initialized');
    }

    const command = new StartQueryExecutionCommand({
      QueryString: sql,
      QueryExecutionContext: {
        Database: this.config.database,
        Catalog: this.config.catalogName || 'AwsDataCatalog',
      },
      ResultConfiguration: {
        OutputLocation: this.config.outputLocation,
      },
      WorkGroup: this.config.workgroup,
    });

    const response = await this.athenaClient.send(command);

    if (!response.QueryExecutionId) {
      throw new Error('Failed to start query execution: No execution ID returned');
    }

    return response.QueryExecutionId;
  }

  /**
   * Wait for query execution to complete with polling
   * Requirements: 5.4-5.6
   */
  private async waitForQueryCompletion(queryExecutionId: string): Promise<void> {
    if (!this.athenaClient) {
      throw new Error('Athena client not initialized');
    }

    const maxAttempts = 60; // 5 minutes with 5-second intervals
    const pollInterval = 5000; // 5 seconds

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const command = new GetQueryExecutionCommand({ QueryExecutionId: queryExecutionId });
      const response = await this.athenaClient.send(command);

      const state = response.QueryExecution?.Status?.State;

      if (state === QueryExecutionState.SUCCEEDED) {
        return;
      }

      if (state === QueryExecutionState.FAILED || state === QueryExecutionState.CANCELLED) {
        const reason = response.QueryExecution?.Status?.StateChangeReason || 'Unknown error';
        throw new Error(`Query ${state.toLowerCase()}: ${reason}`);
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, pollInterval));
    }

    throw new Error(`Query execution timed out after ${maxAttempts * pollInterval / 1000} seconds`);
  }

  /**
   * Get query results
   */
  private async getQueryResults(queryExecutionId: string): Promise<QueryResult> {
    if (!this.athenaClient) {
      throw new Error('Athena client not initialized');
    }

    const command = new GetQueryResultsCommand({ QueryExecutionId: queryExecutionId });
    const response = await this.athenaClient.send(command);

    const resultSet = response.ResultSet;
    if (!resultSet || !resultSet.Rows) {
      return { rows: [], rowCount: 0 };
    }

    // Extract column names from first row (header)
    const columnInfo = resultSet.ColumnInfos || [];
    const fields = columnInfo.map(col => ({
      name: col.Name || '',
      type: col.Type || 'string',
    }));

    // Parse data rows (skip header row)
    const rows: Record<string, unknown>[] = [];
    const dataRows = resultSet.Rows.slice(1); // Skip header

    for (const row of dataRows) {
      const rowData: Record<string, unknown> = {};
      const values = row.Data || [];

      for (let i = 0; i < fields.length; i++) {
        const field = fields[i];
        const value = values[i]?.VarCharValue;
        rowData[field.name] = value !== undefined ? value : null;
      }

      rows.push(rowData);
    }

    return {
      rows,
      rowCount: rows.length,
      fields,
    };
  }

  /**
   * Disconnect from Athena
   */
  async disconnect(): Promise<void> {
    this.athenaClient = null;
    this.glueClient = null;
    this.connected = false;
    this.credentials = {};
    this.log('Disconnected from Athena');
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected;
  }

  /**
   * Get engine type
   */
  getEngine(): 'athena' {
    return 'athena';
  }

  /**
   * Log message with credential redaction
   * Requirements: 7.8, 10.6, 10.7
   */
  private log(message: string): void {
    console.log(`[AthenaAdapter] ${redactCredentials(message)}`);
  }
}
