/**
 * Applier Component
 * 
 * Executes DDL and load scripts against target databases using db_adapters.
 * Handles credential loading, statement execution, error handling, and logging
 * with credential redaction.
 * 
 * Requirements: 7.1-7.9
 */

import {
  createAdapter,
  IDbAdapter,
  redactCredentials,
  loadCredentials,
} from '@autodb/db-adapters';
import { TargetEngine } from '@autodb/shared';

/**
 * Apply configuration
 */
export interface ApplyConfig {
  targetEngine: TargetEngine;
  allowDestructive: boolean;
  dryRun?: boolean;
}

/**
 * Apply result
 */
export interface ApplyResult {
  success: boolean;
  statementsExecuted: number;
  errors: string[];
  executionLog: string[];
}

/**
 * Applier class for executing SQL against target databases
 */
export class Applier {
  private adapter: IDbAdapter | null = null;
  private config: ApplyConfig;
  private executionLog: string[] = [];

  constructor(config: ApplyConfig) {
    this.config = config;
  }

  /**
   * Initialize database connection
   */
  async connect(): Promise<void> {
    console.log(`🔌 Connecting to ${this.config.targetEngine}...`);

    try {
      // Load credentials from environment or Secrets Manager
      const credentials = await loadCredentials(this.config.targetEngine);

      // Create adapter for target engine
      this.adapter = createAdapter(this.config.targetEngine, credentials);

      // Connect to database
      await this.adapter.connect();

      this.log(`Connected to ${this.config.targetEngine}`);
      console.log(`✅ Connected to ${this.config.targetEngine}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      const redactedError = redactCredentials(errorMessage);
      console.error(`❌ Connection failed: ${redactedError}`);
      throw new Error(`Failed to connect to ${this.config.targetEngine}: ${redactedError}`);
    }
  }

  /**
   * Disconnect from database
   */
  async disconnect(): Promise<void> {
    if (this.adapter) {
      await this.adapter.disconnect();
      this.log(`Disconnected from ${this.config.targetEngine}`);
      console.log(`🔌 Disconnected from ${this.config.targetEngine}`);
    }
  }

  /**
   * Apply DDL statements
   * 
   * @param ddl - DDL SQL statements (can be multiple statements separated by semicolons)
   * @returns ApplyResult with execution details
   */
  async applyDdl(ddl: string): Promise<ApplyResult> {
    console.log(`📝 Applying DDL statements...`);

    if (!this.adapter) {
      throw new Error('Not connected to database. Call connect() first.');
    }

    // Check for destructive operations
    if (!this.config.allowDestructive && this.containsDestructiveOperations(ddl)) {
      const error = 'DDL contains destructive operations (DROP, TRUNCATE) but allowDestructive is false';
      console.error(`❌ ${error}`);
      return {
        success: false,
        statementsExecuted: 0,
        errors: [error],
        executionLog: this.executionLog,
      };
    }

    // Split DDL into individual statements
    const statements = this.splitStatements(ddl);
    const errors: string[] = [];
    let statementsExecuted = 0;

    for (const statement of statements) {
      const trimmed = statement.trim();
      if (!trimmed) continue;

      try {
        if (this.config.dryRun) {
          this.log(`[DRY RUN] Would execute: ${this.truncateForLog(trimmed)}`);
          console.log(`  [DRY RUN] ${this.truncateForLog(trimmed)}`);
        } else {
          this.log(`Executing DDL: ${this.truncateForLog(trimmed)}`);
          console.log(`  Executing: ${this.truncateForLog(trimmed)}`);
          
          await this.adapter.execute(trimmed);
          statementsExecuted++;
          
          this.log(`✓ Statement executed successfully`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const redactedError = redactCredentials(errorMessage);
        
        this.log(`✗ Statement failed: ${redactedError}`);
        console.error(`  ❌ Failed: ${redactedError}`);
        
        errors.push(`Statement failed: ${this.truncateForLog(trimmed)}\nError: ${redactedError}`);
        
        // Halt execution on first error
        break;
      }
    }

    const success = errors.length === 0;
    console.log(success 
      ? `✅ DDL applied: ${statementsExecuted} statements executed`
      : `❌ DDL failed: ${errors.length} errors`
    );

    return {
      success,
      statementsExecuted,
      errors,
      executionLog: this.executionLog,
    };
  }

  /**
   * Apply load scripts
   * 
   * @param loadScript - Load script SQL statements
   * @returns ApplyResult with execution details
   */
  async applyLoadScript(loadScript: string): Promise<ApplyResult> {
    console.log(`📦 Applying load scripts...`);

    if (!this.adapter) {
      throw new Error('Not connected to database. Call connect() first.');
    }

    const statements = this.splitStatements(loadScript);
    const errors: string[] = [];
    let statementsExecuted = 0;

    for (const statement of statements) {
      const trimmed = statement.trim();
      if (!trimmed) continue;

      try {
        if (this.config.dryRun) {
          this.log(`[DRY RUN] Would execute: ${this.truncateForLog(trimmed)}`);
          console.log(`  [DRY RUN] ${this.truncateForLog(trimmed)}`);
        } else {
          this.log(`Executing load script: ${this.truncateForLog(trimmed)}`);
          console.log(`  Executing: ${this.truncateForLog(trimmed)}`);
          
          await this.adapter.execute(trimmed);
          statementsExecuted++;
          
          this.log(`✓ Statement executed successfully`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        const redactedError = redactCredentials(errorMessage);
        
        this.log(`✗ Statement failed: ${redactedError}`);
        console.error(`  ❌ Failed: ${redactedError}`);
        
        errors.push(`Statement failed: ${this.truncateForLog(trimmed)}\nError: ${redactedError}`);
        
        // Halt execution on first error
        break;
      }
    }

    const success = errors.length === 0;
    console.log(success 
      ? `✅ Load script applied: ${statementsExecuted} statements executed`
      : `❌ Load script failed: ${errors.length} errors`
    );

    return {
      success,
      statementsExecuted,
      errors,
      executionLog: this.executionLog,
    };
  }

  /**
   * Get execution log
   */
  getExecutionLog(): string[] {
    return [...this.executionLog];
  }

  /**
   * Clear execution log
   */
  clearExecutionLog(): void {
    this.executionLog = [];
  }

  /**
   * Log a message (with credential redaction)
   */
  private log(message: string): void {
    const redacted = redactCredentials(message);
    this.executionLog.push(`[${new Date().toISOString()}] ${redacted}`);
  }

  /**
   * Check if SQL contains destructive operations
   */
  private containsDestructiveOperations(sql: string): boolean {
    const destructiveKeywords = [
      /\bDROP\s+(TABLE|DATABASE|SCHEMA|INDEX|VIEW)\b/i,
      /\bTRUNCATE\s+TABLE\b/i,
      /\bDELETE\s+FROM\b/i,
    ];

    return destructiveKeywords.some(pattern => pattern.test(sql));
  }

  /**
   * Split SQL into individual statements
   * Handles semicolon-separated statements
   */
  private splitStatements(sql: string): string[] {
    // Simple split by semicolon (doesn't handle strings with semicolons)
    // For production, consider using a proper SQL parser
    return sql
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0);
  }

  /**
   * Truncate statement for logging (first 100 chars)
   */
  private truncateForLog(statement: string): string {
    const maxLength = 100;
    if (statement.length <= maxLength) {
      return statement;
    }
    return statement.substring(0, maxLength) + '...';
  }
}
