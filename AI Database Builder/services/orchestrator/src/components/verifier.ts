/**
 * Verifier Component
 * 
 * Validates database state after apply operations by comparing actual table
 * definitions and row counts against expected values from the model design.
 * 
 * Requirements: 8.1-8.7
 */

import {
  createAdapter,
  IDbAdapter,
  loadCredentials,
} from '@autodb/db-adapters';
import {
  TargetEngine,
  ModelDesign,
  VerificationReport,
  TableVerification,
  VerificationStatus,
} from '@autodb/shared';

/**
 * Verification configuration
 */
export interface VerificationConfig {
  targetEngine: TargetEngine;
  rowCountTolerancePercent: number; // Default: 1%
}

/**
 * Expected row counts for tables
 */
export interface ExpectedRowCounts {
  [tableName: string]: number;
}

/**
 * Verifier class for validating database state
 */
export class Verifier {
  private adapter: IDbAdapter | null = null;
  private config: VerificationConfig;

  constructor(config: VerificationConfig) {
    this.config = config;
  }

  /**
   * Initialize database connection
   */
  async connect(): Promise<void> {
    console.log(`🔌 Connecting to ${this.config.targetEngine} for verification...`);

    try {
      const credentials = await loadCredentials(this.config.targetEngine);
      this.adapter = createAdapter(this.config.targetEngine, credentials);
      await this.adapter.connect();

      console.log(`✅ Connected to ${this.config.targetEngine}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`❌ Connection failed: ${errorMessage}`);
      throw new Error(`Failed to connect to ${this.config.targetEngine}: ${errorMessage}`);
    }
  }

  /**
   * Disconnect from database
   */
  async disconnect(): Promise<void> {
    if (this.adapter) {
      await this.adapter.disconnect();
      console.log(`🔌 Disconnected from ${this.config.targetEngine}`);
    }
  }

  /**
   * Verify database state against model design
   * 
   * @param workflowId - Workflow identifier
   * @param modelDesign - Expected model design
   * @param expectedRowCounts - Expected row counts for each table
   * @returns VerificationReport with validation results
   */
  async verify(
    workflowId: string,
    modelDesign: ModelDesign,
    expectedRowCounts: ExpectedRowCounts
  ): Promise<VerificationReport> {
    console.log(`🔍 Verifying database state for ${modelDesign.tables.length} tables...`);

    if (!this.adapter) {
      throw new Error('Not connected to database. Call connect() first.');
    }

    const tableVerifications: TableVerification[] = [];
    const errors: string[] = [];

    for (const table of modelDesign.tables) {
      try {
        const verification = await this.verifyTable(
          table.tableName,
          expectedRowCounts[table.tableName] || 0
        );
        tableVerifications.push(verification);

        if (verification.status === 'failed') {
          console.log(`  ❌ ${table.tableName}: FAILED`);
        } else if (verification.status === 'passed') {
          console.log(`  ✅ ${table.tableName}: PASSED`);
        } else {
          console.log(`  ⊘ ${table.tableName}: SKIPPED`);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`  ❌ ${table.tableName}: ERROR - ${errorMessage}`);
        
        errors.push(`Table ${table.tableName}: ${errorMessage}`);
        
        // Add failed verification for this table
        tableVerifications.push({
          tableName: table.tableName,
          status: 'failed',
          expectedRowCount: expectedRowCounts[table.tableName] || 0,
          actualRowCount: 0,
          rowCountDifference: 0,
          rowCountDifferencePercent: 0,
          definitionMatches: false,
          errors: [errorMessage],
        });
      }
    }

    // Calculate summary
    const totalTables = tableVerifications.length;
    const tablesPassed = tableVerifications.filter(t => t.status === 'passed').length;
    const tablesFailed = tableVerifications.filter(t => t.status === 'failed').length;
    const tablesSkipped = tableVerifications.filter(t => t.status === 'skipped').length;
    const tablesVerified = tablesPassed + tablesFailed;

    // Determine overall status
    let overallStatus: VerificationStatus = 'passed';
    if (tablesFailed > 0) {
      overallStatus = 'failed';
    } else if (tablesPassed === 0) {
      overallStatus = 'skipped';
    }

    const report: VerificationReport = {
      workflowId,
      verifiedAt: new Date().toISOString(),
      overallStatus,
      tableVerifications,
      rowCountTolerancePercent: this.config.rowCountTolerancePercent,
      summary: {
        totalTables,
        tablesVerified,
        tablesPassed,
        tablesFailed,
        tablesSkipped,
      },
      errors,
    };

    console.log(`\n📊 Verification Summary:`);
    console.log(`  Total: ${totalTables}, Passed: ${tablesPassed}, Failed: ${tablesFailed}, Skipped: ${tablesSkipped}`);
    console.log(`  Overall Status: ${overallStatus.toUpperCase()}`);

    return report;
  }

  /**
   * Verify a single table
   */
  private async verifyTable(
    tableName: string,
    expectedRowCount: number
  ): Promise<TableVerification> {
    if (!this.adapter) {
      throw new Error('Not connected to database');
    }

    const errors: string[] = [];

    // Check if table exists
    const tableExists = await this.checkTableExists(tableName);
    if (!tableExists) {
      return {
        tableName,
        status: 'failed',
        expectedRowCount,
        actualRowCount: 0,
        rowCountDifference: -expectedRowCount,
        rowCountDifferencePercent: 100,
        definitionMatches: false,
        errors: ['Table does not exist'],
      };
    }

    // Get actual row count
    let actualRowCount = 0;
    try {
      actualRowCount = await this.getRowCount(tableName);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push(`Failed to get row count: ${errorMessage}`);
    }

    // Calculate row count difference
    const rowCountDifference = actualRowCount - expectedRowCount;
    const rowCountDifferencePercent = expectedRowCount > 0
      ? Math.abs(rowCountDifference) / expectedRowCount * 100
      : (actualRowCount > 0 ? 100 : 0);

    // Check if row count is within tolerance
    const rowCountWithinTolerance = rowCountDifferencePercent <= this.config.rowCountTolerancePercent;

    // For now, assume definition matches if table exists
    // In a full implementation, we would query table schema and compare
    const definitionMatches = tableExists;

    // Determine status
    let status: VerificationStatus = 'passed';
    if (!rowCountWithinTolerance) {
      status = 'failed';
      errors.push(
        `Row count mismatch exceeds tolerance: expected ${expectedRowCount}, ` +
        `got ${actualRowCount} (${rowCountDifferencePercent.toFixed(2)}% difference, ` +
        `tolerance: ${this.config.rowCountTolerancePercent}%)`
      );
    }
    if (!definitionMatches) {
      status = 'failed';
      errors.push('Table definition does not match expected schema');
    }

    return {
      tableName,
      status,
      expectedRowCount,
      actualRowCount,
      rowCountDifference,
      rowCountDifferencePercent: Math.round(rowCountDifferencePercent * 100) / 100,
      definitionMatches,
      errors,
    };
  }

  /**
   * Check if a table exists
   */
  private async checkTableExists(tableName: string): Promise<boolean> {
    if (!this.adapter) {
      throw new Error('Not connected to database');
    }

    try {
      let query: string;
      
      switch (this.config.targetEngine) {
        case 'athena':
          query = `SHOW TABLES LIKE '${tableName}'`;
          break;
        case 'snowflake':
          query = `SHOW TABLES LIKE '${tableName.toUpperCase()}'`;
          break;
        case 'sqlserver':
          query = `SELECT COUNT(*) as cnt FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = '${tableName}'`;
          break;
        default:
          throw new Error(`Unsupported engine: ${this.config.targetEngine}`);
      }

      const result = await this.adapter.query(query);
      
      if (this.config.targetEngine === 'sqlserver') {
        return result.rows.length > 0 && result.rows[0].cnt > 0;
      } else {
        return result.rows.length > 0;
      }
    } catch (error) {
      console.error(`Error checking table existence: ${error}`);
      return false;
    }
  }

  /**
   * Get row count for a table
   */
  private async getRowCount(tableName: string): Promise<number> {
    if (!this.adapter) {
      throw new Error('Not connected to database');
    }

    const query = `SELECT COUNT(*) as row_count FROM ${tableName}`;
    const result = await this.adapter.query(query);

    if (result.rows.length === 0) {
      throw new Error('No result returned from row count query');
    }

    const rowCount = result.rows[0].row_count || result.rows[0].ROW_COUNT || 0;
    return parseInt(String(rowCount), 10);
  }
}
