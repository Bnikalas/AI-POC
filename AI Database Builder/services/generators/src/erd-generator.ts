/**
 * ERD Generator
 * 
 * Generates Mermaid entity-relationship diagrams from ModelDesign.
 * 
 * Requirements: 5.15
 */

import { ModelDesign, TableDefinition, ColumnDefinition, Constraint } from '@autodb/shared';

/**
 * ERD Generator
 * Creates Mermaid ERD from model design
 */
export class ErdGenerator {
  /**
   * Generate Mermaid ERD from model design
   */
  generateErd(modelDesign: ModelDesign): string {
    const lines: string[] = [];

    // Mermaid ERD header
    lines.push('erDiagram');
    lines.push('');

    // Generate entity definitions
    for (const table of modelDesign.tables) {
      lines.push(this.generateEntity(table));
      lines.push('');
    }

    // Generate relationships
    for (const table of modelDesign.tables) {
      const relationships = this.generateRelationships(table);
      if (relationships) {
        lines.push(relationships);
      }
    }

    return lines.join('\n');
  }

  /**
   * Generate entity definition for a table
   */
  private generateEntity(table: TableDefinition): string {
    const lines: string[] = [];
    
    lines.push(`  ${table.tableName} {`);
    
    for (const column of table.columns) {
      lines.push(`    ${this.generateColumnLine(column, table)}`);
    }
    
    lines.push('  }');
    
    return lines.join('\n');
  }

  /**
   * Generate column line with type and constraints
   */
  private generateColumnLine(column: ColumnDefinition, table: TableDefinition): string {
    let type = this.getMermaidType(column);
    const constraints: string[] = [];
    
    // Check if column is part of primary key
    const pkConstraint = table.constraints.find(
      (c: Constraint) => c.constraintType === 'PRIMARY_KEY' && c.columns.includes(column.columnName)
    );
    if (pkConstraint) {
      constraints.push('PK');
    }
    
    // Check if column is part of foreign key
    const fkConstraint = table.constraints.find(
      (c: Constraint) => c.constraintType === 'FOREIGN_KEY' && c.columns.includes(column.columnName)
    );
    if (fkConstraint) {
      constraints.push('FK');
    }
    
    // Check if column is unique
    const uniqueConstraint = table.constraints.find(
      (c: Constraint) => c.constraintType === 'UNIQUE' && c.columns.includes(column.columnName)
    );
    if (uniqueConstraint) {
      constraints.push('UK');
    }
    
    // Check if column is not nullable
    if (!column.nullable) {
      constraints.push('NOT NULL');
    }
    
    const constraintStr = constraints.length > 0 ? ` "${constraints.join(',')}"` : '';
    
    return `${type} ${column.columnName}${constraintStr}`;
  }

  /**
   * Map column data type to Mermaid type
   */
  private getMermaidType(column: ColumnDefinition): string {
    const baseType = column.dataType.toLowerCase();
    
    // Map to common Mermaid types
    if (baseType.includes('varchar') || baseType.includes('char') || baseType.includes('text')) {
      return 'string';
    }
    if (baseType.includes('int') || baseType.includes('bigint') || baseType.includes('smallint')) {
      return 'int';
    }
    if (baseType.includes('decimal') || baseType.includes('numeric') || baseType.includes('float') || baseType.includes('double')) {
      return 'decimal';
    }
    if (baseType.includes('bool')) {
      return 'boolean';
    }
    if (baseType.includes('date') || baseType.includes('time')) {
      return 'date';
    }
    
    return 'string'; // default
  }

  /**
   * Generate relationships for a table
   */
  private generateRelationships(table: TableDefinition): string {
    const lines: string[] = [];
    
    const fkConstraints = table.constraints.filter((c: Constraint) => c.constraintType === 'FOREIGN_KEY');
    
    for (const fk of fkConstraints) {
      if (fk.referencedTable) {
        // Many-to-one relationship (default for FK)
        lines.push(`  ${table.tableName} }o--|| ${fk.referencedTable} : "${fk.constraintName}"`);
      }
    }
    
    return lines.join('\n');
  }
}
