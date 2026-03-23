/**
 * Stored Procedure Generator
 * 
 * Generates engine-specific stored procedure templates with correct syntax
 * for Athena, Snowflake, and SQL Server.
 * 
 * Requirements: 5.13
 */

import { TargetEngine } from '@autodb/shared';
import { parse } from './sql-parser';

export interface ProcedureDefinition {
  name: string;
  parameters: ProcedureParameter[];
  body: string;
  description?: string;
}

export interface ProcedureParameter {
  name: string;
  type: string;
  direction?: 'IN' | 'OUT' | 'INOUT';
}

/**
 * Stored Procedure Generator
 * Creates engine-specific procedure definitions
 */
export class ProcedureGenerator {
  private engine: TargetEngine;
  private database?: string;
  private schema?: string;

  constructor(engine: TargetEngine, database?: string, schema?: string) {
    this.engine = engine;
    this.database = database;
    this.schema = schema;
  }

  /**
   * Generate stored procedure for target engine
   */
  generateProcedure(definition: ProcedureDefinition): string {
    switch (this.engine) {
      case 'athena':
        return this.generateAthenaProcedure(definition);
      case 'snowflake':
        return this.generateSnowflakeProcedure(definition);
      case 'sqlserver':
        return this.generateSqlServerProcedure(definition);
      default:
        throw new Error(`Unsupported engine: ${this.engine}`);
    }
  }

  /**
   * Generate Athena procedure (Note: Athena has limited stored procedure support)
   */
  private generateAthenaProcedure(definition: ProcedureDefinition): string {
    const lines: string[] = [];
    
    lines.push(`-- Athena Procedure: ${definition.name}`);
    if (definition.description) {
      lines.push(`-- ${definition.description}`);
    }
    lines.push('-- Note: Athena does not support traditional stored procedures.');
    lines.push('-- Consider using prepared statements or parameterized queries instead.');
    lines.push('');
    lines.push(`-- Procedure body for ${definition.name}:`);
    lines.push(definition.body);
    
    return lines.join('\n');
  }

  /**
   * Generate Snowflake procedure
   */
  private generateSnowflakeProcedure(definition: ProcedureDefinition): string {
    const lines: string[] = [];
    const fullName = this.schema 
      ? `${this.database}.${this.schema}.${definition.name}`
      : definition.name;
    
    const params = definition.parameters
      .map(p => `${p.name} ${p.type}`)
      .join(', ');
    
    lines.push(`CREATE OR REPLACE PROCEDURE ${fullName}(${params})`);
    lines.push('RETURNS VARCHAR');
    lines.push('LANGUAGE SQL');
    lines.push('AS');
    lines.push('$$');
    lines.push('BEGIN');
    lines.push(this.indentBody(definition.body));
    lines.push('  RETURN \'Success\';');
    lines.push('END;');
    lines.push('$$;');
    
    return lines.join('\n');
  }

  /**
   * Generate SQL Server procedure
   */
  private generateSqlServerProcedure(definition: ProcedureDefinition): string {
    const lines: string[] = [];
    const fullName = this.schema 
      ? `[${this.schema}].[${definition.name}]`
      : `[${definition.name}]`;
    
    const params = definition.parameters
      .map(p => `@${p.name} ${p.type}${p.direction === 'OUT' ? ' OUTPUT' : ''}`)
      .join(',\n  ');
    
    lines.push(`CREATE OR ALTER PROCEDURE ${fullName}`);
    if (params) {
      lines.push(`  ${params}`);
    }
    lines.push('AS');
    lines.push('BEGIN');
    lines.push('  SET NOCOUNT ON;');
    lines.push('');
    lines.push(this.indentBody(definition.body));
    lines.push('END;');
    lines.push('GO');
    
    return lines.join('\n');
  }

  /**
   * Indent procedure body
   */
  private indentBody(body: string): string {
    return body.split('\n').map(line => `  ${line}`).join('\n');
  }
}
