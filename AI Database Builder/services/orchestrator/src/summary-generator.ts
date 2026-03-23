/**
 * Human Summary Generator
 * 
 * Generates human-readable Markdown summaries with "Why this design" and "How to run" sections.
 * 
 * Requirements: 12.1-12.5
 */

import { WorkflowState } from './workflow-state';

/**
 * Summary generator class
 */
export class SummaryGenerator {
  /**
   * Generate human-readable summary from workflow state
   */
  generateSummary(state: WorkflowState): string {
    const { executionPlan, artifacts, phases } = state;
    const { targetEngine } = executionPlan;

    const lines: string[] = [];

    // Header
    lines.push('# AutoDB Workflow Summary\n');
    lines.push(`**Workflow ID:** ${state.workflowId}`);
    lines.push(`**Target Engine:** ${targetEngine}`);
    lines.push(`**Created:** ${new Date(state.createdAt).toLocaleString()}`);
    lines.push(`**Updated:** ${new Date(state.updatedAt).toLocaleString()}\n`);

    // Phase status
    lines.push('## Execution Status\n');
    for (const phase of phases) {
      const icon = this.getStatusIcon(phase.status);
      lines.push(`- ${icon} **${this.capitalize(phase.phase)}**: ${phase.status}`);
      if (phase.error) {
        lines.push(`  - Error: ${phase.error}`);
      }
    }
    lines.push('');

    // Why this design (max 6 bullets)
    lines.push('## Why This Design\n');
    const designReasons = this.generateDesignReasons(state);
    designReasons.slice(0, 6).forEach(reason => {
      lines.push(`- ${reason}`);
    });
    lines.push('');

    // Tables and row counts
    if (artifacts.modelDesign) {
      lines.push('## Database Schema\n');
      for (const table of artifacts.modelDesign.tables) {
        const rowCount = this.getTableRowCount(state, table.tableName);
        lines.push(`- **${table.tableName}**: ${table.columns.length} columns${rowCount ? `, ${rowCount} rows` : ''}`);
      }
      lines.push('');
    }

    // How to run (max 6 bullets)
    lines.push('## How to Run\n');
    const runInstructions = this.generateRunInstructions(state);
    runInstructions.slice(0, 6).forEach(instruction => {
      lines.push(`- ${instruction}`);
    });
    lines.push('');

    // Warnings and recommendations
    const warnings = this.generateWarnings(state);
    if (warnings.length > 0) {
      lines.push('## Warnings & Recommendations\n');
      warnings.forEach(warning => {
        lines.push(`- ⚠️  ${warning}`);
      });
      lines.push('');
    }

    // Artifacts
    lines.push('## Generated Artifacts\n');
    const artifactList = this.listArtifacts(state);
    artifactList.forEach(artifact => {
      lines.push(`- ${artifact}`);
    });

    return lines.join('\n');
  }

  /**
   * Generate design reasoning bullets
   */
  private generateDesignReasons(state: WorkflowState): string[] {
    const reasons: string[] = [];
    const { executionPlan, artifacts } = state;

    // Normalization
    reasons.push('Normalized schema with snake_case identifiers avoids SQL reserved words and ensures cross-engine compatibility');

    // Engine-specific optimizations
    switch (executionPlan.targetEngine) {
      case 'athena':
        reasons.push('External tables in Glue Catalog enable serverless querying without data movement');
        reasons.push('Parquet format with partitioning optimizes query performance and reduces costs');
        break;
      case 'snowflake':
        reasons.push('Separate database and schema organization enables clear data governance');
        reasons.push('COPY INTO with staged files provides efficient bulk loading');
        break;
      case 'sqlserver':
        reasons.push('Enforced constraints ensure referential integrity at the database level');
        reasons.push('Staging schema separates raw data from production tables');
        break;
    }

    // Constraints
    if (artifacts.modelDesign) {
      const pkCount = artifacts.modelDesign.tables.reduce(
        (sum: number, t: any) => sum + t.constraints.filter((c: any) => c.constraintType === 'PRIMARY_KEY').length,
        0
      );
      const fkCount = artifacts.modelDesign.tables.reduce(
        (sum: number, t: any) => sum + t.constraints.filter((c: any) => c.constraintType === 'FOREIGN_KEY').length,
        0
      );

      if (pkCount > 0) {
        reasons.push(`Primary keys (${pkCount}) detected from unique columns ensure data uniqueness`);
      }
      if (fkCount > 0) {
        reasons.push(`Foreign keys (${fkCount}) detected from value overlap maintain relationships`);
      }
    }

    // Type mapping
    reasons.push('Data types mapped to engine-native types (VARCHAR(128) for IDs, DECIMAL(18,4) for monetary values)');

    return reasons;
  }

  /**
   * Generate run instructions
   */
  private generateRunInstructions(state: WorkflowState): string[] {
    const instructions: string[] = [];
    const { executionPlan } = state;

    // Download artifacts
    instructions.push(`Download artifacts from \`/api/artifacts/${state.workflowId}/*\``);

    // Engine-specific connection
    switch (executionPlan.targetEngine) {
      case 'athena':
        instructions.push('Configure AWS credentials with Athena and Glue permissions');
        instructions.push('Execute DDL in Athena console or via AWS CLI to create Glue Catalog tables');
        instructions.push('Run CTAS load scripts to populate tables in Parquet format');
        break;
      case 'snowflake':
        instructions.push('Connect to Snowflake with account credentials (set in environment or Secrets Manager)');
        instructions.push('Execute DDL to create database, schema, and tables');
        instructions.push('Upload source files to Snowflake stage, then run COPY INTO scripts');
        break;
      case 'sqlserver':
        instructions.push('Connect to SQL Server with appropriate credentials');
        instructions.push('Execute DDL to create staging schema and tables with constraints');
        instructions.push('Run BULK INSERT or OPENROWSET scripts to load data');
        break;
    }

    // Verification
    if (executionPlan.verification.enabled) {
      instructions.push('Review verification report to confirm row counts and schema match expectations');
    }

    // Apply phase
    if (!executionPlan.apply.enabled) {
      instructions.push('Apply phase was disabled; manually execute DDL and load scripts against target database');
    }

    return instructions;
  }

  /**
   * Generate warnings and recommendations
   */
  private generateWarnings(state: WorkflowState): string[] {
    const warnings: string[] = [];
    const { executionPlan, artifacts } = state;

    // Failed phases
    const failedPhases = state.phases.filter(p => p.status === 'failed');
    if (failedPhases.length > 0) {
      warnings.push(`${failedPhases.length} phase(s) failed: ${failedPhases.map(p => p.phase).join(', ')}`);
    }

    // Verification failures
    if (artifacts.verificationReport && artifacts.verificationReport.overallStatus === 'failed') {
      const failedTables = artifacts.verificationReport.tables.filter((t: any) => t.status === 'failed');
      warnings.push(`Verification failed for ${failedTables.length} table(s): ${failedTables.map((t: any) => t.tableName).join(', ')}`);
    }

    // Destructive operations
    if (executionPlan.apply.allowDestructive) {
      warnings.push('Destructive operations were allowed; existing data may have been modified or deleted');
    }

    // Parse errors
    if (artifacts.profilingSummary && artifacts.profilingSummary.parseErrors && artifacts.profilingSummary.parseErrors.length > 0) {
      warnings.push(`${artifacts.profilingSummary.parseErrors.length} file(s) had parse errors`);
    }

    // Constraint enforcement
    if (executionPlan.targetEngine !== 'sqlserver' && artifacts.modelDesign) {
      const fkCount = artifacts.modelDesign.tables.reduce(
        (sum: number, t: any) => sum + t.constraints.filter((c: any) => c.constraintType === 'FOREIGN_KEY').length,
        0
      );
      if (fkCount > 0) {
        warnings.push(`Foreign keys are informational only on ${executionPlan.targetEngine}; referential integrity not enforced`);
      }
    }

    return warnings;
  }

  /**
   * List generated artifacts
   */
  private listArtifacts(state: WorkflowState): string[] {
    const artifacts: string[] = [];

    if (state.artifacts.profilingSummary) {
      artifacts.push('`profiling-summary.json` - File analysis with column types and statistics');
    }
    if (state.artifacts.modelDesign) {
      artifacts.push('`model-design.json` - Normalized schema with tables, columns, and constraints');
    }
    if (state.artifacts.ddl) {
      artifacts.push('`ddl.sql` - Data Definition Language statements for table creation');
    }
    if (state.artifacts.loadScripts) {
      artifacts.push('`load-scripts.sql` - Data loading scripts for populating tables');
    }
    if (state.artifacts.procedures) {
      artifacts.push('`procedures.sql` - Stored procedures for data operations');
    }
    if (state.artifacts.views) {
      artifacts.push('`views.sql` - View definitions for common queries');
    }
    if (state.artifacts.erd) {
      artifacts.push('`erd.mmd` - Entity Relationship Diagram in Mermaid format');
    }
    if (state.artifacts.verificationReport) {
      artifacts.push('`verification-report.json` - Database state validation results');
    }

    return artifacts;
  }

  /**
   * Get status icon for phase
   */
  private getStatusIcon(status: string): string {
    switch (status) {
      case 'completed':
        return '✅';
      case 'running':
        return '⏳';
      case 'failed':
        return '❌';
      case 'skipped':
        return '⊘';
      default:
        return '○';
    }
  }

  /**
   * Get row count for table from verification report
   */
  private getTableRowCount(state: WorkflowState, tableName: string): number | null {
    if (!state.artifacts.verificationReport) return null;

    const tableVerification = state.artifacts.verificationReport.tables.find(
      (t: any) => t.tableName === tableName
    );

    return tableVerification?.actualRowCount ?? null;
  }

  /**
   * Capitalize first letter
   */
  private capitalize(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
}
