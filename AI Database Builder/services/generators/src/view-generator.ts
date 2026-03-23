/**
 * View Generator
 * 
 * Generates engine-specific view definitions with correct syntax
 * for Athena, Snowflake, and SQL Server.
 * 
 * Requirements: 5.14
 */

import { TargetEngine } from '@autodb/shared';
import { parse } from './sql-parser';

export interface ViewDefinition {
  name: string;
  selectStatement: string;
  description?: string;
  materialized?: boolean;
}

/**
 * View Generator
 * Creates engine-specific view definitions
 */
export class ViewGenerator {
  private engine: TargetEngine;
  private database?: string;
  private schema?: string;

  constructor(engine: TargetEngine, database?: string, schema?: string) {
    this.engine = engine;
    this.database = database;
    this.schema = schema;
  }

  /**
   * Generate view for target engine
   */
  generateView(definition: ViewDefinition): string {
    switch (this.engine) {
      case 'athena':
        return this.generateAthenaView(definition);
      case 'snowflake':
        return this.generateSnowflakeView(definition);
      case 'sqlserver':
        return this.generateSqlServerView(definition);
      default:
        throw new Error(`Unsupported engine: ${this.engine}`);
    }
  }

  /**
   * Generate Athena view
   */
  private generateAthenaView(definition: ViewDefinition): string {
    const lines: string[] = [];
    const fullName = this.database 
      ? `${this.database}.${definition.name}`
      : definition.name;
    
    if (definition.description) {
      lines.push(`-- ${definition.description}`);
    }
    
    lines.push(`CREATE OR REPLACE VIEW ${fullName} AS`);
    lines.push(definition.selectStatement);
    lines.push(';');
    
    return lines.join('\n');
  }

  /**
   * Generate Snowflake view
   */
  private generateSnowflakeView(definition: ViewDefinition): string {
    const lines: string[] = [];
    const fullName = this.schema 
      ? `${this.database}.${this.schema}.${definition.name}`
      : definition.name;
    
    if (definition.description) {
      lines.push(`-- ${definition.description}`);
    }
    
    lines.push(`CREATE OR REPLACE VIEW ${fullName} AS`);
    lines.push(definition.selectStatement);
    lines.push(';');
    
    return lines.join('\n');
  }

  /**
   * Generate SQL Server view
   */
  private generateSqlServerView(definition: ViewDefinition): string {
    const lines: string[] = [];
    const fullName = this.schema 
      ? `[${this.schema}].[${definition.name}]`
      : `[${definition.name}]`;
    
    if (definition.description) {
      lines.push(`-- ${definition.description}`);
    }
    
    // SQL Server requires DROP before CREATE for views
    lines.push(`IF OBJECT_ID('${fullName}', 'V') IS NOT NULL`);
    lines.push(`  DROP VIEW ${fullName};`);
    lines.push('GO');
    lines.push('');
    lines.push(`CREATE VIEW ${fullName} AS`);
    lines.push(definition.selectStatement);
    lines.push(';');
    lines.push('GO');
    
    return lines.join('\n');
  }
}
