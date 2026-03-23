/**
 * Designer Component
 * 
 * Creates normalized data models from profiling results, generating table
 * definitions with snake_case identifiers, engine-native types, and constraints.
 * 
 * Requirements: 4.1-4.12
 */

import { v4 as uuidv4 } from 'uuid';
import {
  ProfilingSummary,
  ModelDesign,
  TableDefinition,
  ColumnDefinition,
  Constraint,
  TargetEngine,
  InferredDataType,
  ColumnDataType,
  SQL_RESERVED_WORDS,
  getTypeMappingForEngine,
} from '@autodb/shared';

/**
 * Designer class for creating normalized data models
 */
export class Designer {
  private targetEngine: TargetEngine;

  constructor(targetEngine: TargetEngine) {
    this.targetEngine = targetEngine;
  }

  /**
   * Design a data model from profiling summary
   * 
   * @param summary - Profiling summary from file analysis
   * @returns ModelDesign with normalized schema
   */
  designModel(summary: ProfilingSummary): ModelDesign {
    console.log(`🎨 Designing model for ${summary.fileName} (${this.targetEngine})`);

    // Create table name from file name
    const tableName = this.sanitizeIdentifier(
      summary.fileName.replace(/\.(csv|json|parquet)$/i, '')
    );

    // Create column definitions
    const columns = summary.columns.map(col => 
      this.createColumnDefinition(col.columnName, col.inferredType, col.nullCount === 0)
    );

    // Create constraints
    const constraints = this.createConstraints(summary, tableName);

    const table: TableDefinition = {
      tableName,
      columns,
      constraints,
      sourceFile: summary.fileName,
    };

    const design: ModelDesign = {
      designId: uuidv4(),
      targetEngine: this.targetEngine,
      tables: [table],
      designedAt: new Date().toISOString(),
      metadata: {
        totalTables: 1,
        totalColumns: columns.length,
        totalConstraints: constraints.length,
      },
    };

    console.log(`✅ Model designed: ${table.tableName} with ${columns.length} columns, ${constraints.length} constraints`);

    return design;
  }

  /**
   * Design a model from multiple profiling summaries
   * Creates separate tables for each file and establishes relationships
   */
  designMultiTableModel(summaries: ProfilingSummary[]): ModelDesign {
    console.log(`🎨 Designing multi-table model for ${summaries.length} files (${this.targetEngine})`);

    const tables: TableDefinition[] = [];
    let totalConstraints = 0;

    for (const summary of summaries) {
      const tableName = this.sanitizeIdentifier(
        summary.fileName.replace(/\.(csv|json|parquet)$/i, '')
      );

      const columns = summary.columns.map(col => 
        this.createColumnDefinition(col.columnName, col.inferredType, col.nullCount === 0)
      );

      const constraints = this.createConstraints(summary, tableName);

      tables.push({
        tableName,
        columns,
        constraints,
        sourceFile: summary.fileName,
      });

      totalConstraints += constraints.length;
    }

    // Establish cross-table foreign key relationships
    const crossTableFKs = this.establishCrossTableRelationships(summaries, tables);
    totalConstraints += crossTableFKs.length;

    const totalColumns = tables.reduce((sum, t) => sum + t.columns.length, 0);

    const design: ModelDesign = {
      designId: uuidv4(),
      targetEngine: this.targetEngine,
      tables,
      designedAt: new Date().toISOString(),
      metadata: {
        totalTables: tables.length,
        totalColumns,
        totalConstraints,
      },
    };

    console.log(`✅ Multi-table model designed: ${tables.length} tables, ${totalColumns} columns, ${totalConstraints} constraints`);

    return design;
  }

  /**
   * Create column definition from profiled column
   */
  private createColumnDefinition(
    columnName: string,
    inferredType: InferredDataType,
    notNull: boolean
  ): ColumnDefinition {
    const sanitizedName = this.sanitizeIdentifier(columnName);
    const dataType = this.mapInferredTypeToColumnType(inferredType);

    const column: ColumnDefinition = {
      columnName: sanitizedName,
      dataType,
      nullable: !notNull,
    };

    // Add length for VARCHAR/CHAR types
    if (dataType === 'VARCHAR') {
      column.length = 128; // Default for IDs and general strings
    } else if (dataType === 'CHAR') {
      column.length = 10;
    }

    // Add precision/scale for DECIMAL types
    if (dataType === 'DECIMAL' || dataType === 'NUMERIC') {
      column.precision = 18;
      column.scale = 4; // For monetary columns
    }

    return column;
  }

  /**
   * Map inferred data type to column data type
   */
  private mapInferredTypeToColumnType(inferredType: InferredDataType): ColumnDataType {
    switch (inferredType) {
      case 'string':
        return 'VARCHAR';
      case 'integer':
        return 'INTEGER';
      case 'decimal':
        return 'DECIMAL';
      case 'boolean':
        return 'BOOLEAN';
      case 'date':
        return 'DATE';
      case 'timestamp':
        // Use DATETIME2 for SQL Server, TIMESTAMP for others
        return this.targetEngine === 'sqlserver' ? 'DATETIME2' : 'TIMESTAMP';
      case 'unknown':
      default:
        return 'VARCHAR';
    }
  }

  /**
   * Create constraints for a table
   */
  private createConstraints(summary: ProfilingSummary, tableName: string): Constraint[] {
    const constraints: Constraint[] = [];

    // Determine if constraints should be enforced
    const enforced = this.targetEngine === 'sqlserver';

    // Create primary key constraints
    const pkColumns = summary.columns.filter(c => c.isPotentialPrimaryKey);
    if (pkColumns.length > 0) {
      // Use the first PK column (or composite if multiple)
      const pkColumnNames = pkColumns.slice(0, 1).map(c => this.sanitizeIdentifier(c.columnName));
      
      constraints.push({
        constraintName: this.sanitizeIdentifier(`pk_${tableName}`),
        constraintType: 'PRIMARY_KEY',
        columns: pkColumnNames,
        enforced,
      });
    }

    // Create foreign key constraints (within same table - self-referential)
    for (const fk of summary.detectedForeignKeys) {
      const sourceCol = this.sanitizeIdentifier(fk.sourceColumn);
      const targetCol = this.sanitizeIdentifier(fk.targetColumn);
      
      // For single-table design, FK references same table
      constraints.push({
        constraintName: this.sanitizeIdentifier(`fk_${tableName}_${sourceCol}`),
        constraintType: 'FOREIGN_KEY',
        columns: [sourceCol],
        enforced,
        referencedTable: tableName,
        referencedColumns: [targetCol],
      });
    }

    return constraints;
  }

  /**
   * Establish cross-table foreign key relationships
   */
  private establishCrossTableRelationships(
    summaries: ProfilingSummary[],
    tables: TableDefinition[]
  ): Constraint[] {
    const crossTableFKs: Constraint[] = [];
    const enforced = this.targetEngine === 'sqlserver';

    // Build a map of table names to their PK columns
    const tablePKMap = new Map<string, string[]>();
    for (const table of tables) {
      const pkConstraint = table.constraints.find(c => c.constraintType === 'PRIMARY_KEY');
      if (pkConstraint) {
        tablePKMap.set(table.tableName, pkConstraint.columns);
      }
    }

    // For each table, check if any columns match PK columns in other tables
    for (let i = 0; i < tables.length; i++) {
      const sourceTable = tables[i];
      const sourceSummary = summaries[i];

      for (const column of sourceTable.columns) {
        // Skip if this column is already a PK in its own table
        const isPK = sourceTable.constraints.some(
          c => c.constraintType === 'PRIMARY_KEY' && c.columns.includes(column.columnName)
        );
        if (isPK) continue;

        // Check if this column name matches a PK in another table
        for (const [targetTableName, pkColumns] of tablePKMap.entries()) {
          if (targetTableName === sourceTable.tableName) continue;

          if (pkColumns.includes(column.columnName)) {
            // Found a potential FK relationship
            const fkConstraint: Constraint = {
              constraintName: this.sanitizeIdentifier(`fk_${sourceTable.tableName}_${column.columnName}`),
              constraintType: 'FOREIGN_KEY',
              columns: [column.columnName],
              enforced,
              referencedTable: targetTableName,
              referencedColumns: [column.columnName],
            };

            sourceTable.constraints.push(fkConstraint);
            crossTableFKs.push(fkConstraint);
          }
        }
      }
    }

    return crossTableFKs;
  }

  /**
   * Sanitize identifier to snake_case and avoid reserved words
   */
  private sanitizeIdentifier(name: string): string {
    // Convert to lowercase and replace non-alphanumeric with underscore
    let sanitized = name
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_') // Replace multiple underscores with single
      .replace(/^_+|_+$/g, ''); // Remove leading/trailing underscores

    // Ensure it starts with a letter
    if (!/^[a-z]/.test(sanitized)) {
      sanitized = 'col_' + sanitized;
    }

    // Avoid SQL reserved words
    if (SQL_RESERVED_WORDS.has(sanitized)) {
      sanitized = sanitized + '_col';
    }

    return sanitized;
  }
}
