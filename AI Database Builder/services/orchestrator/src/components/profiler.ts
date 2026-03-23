/**
 * Profiler Component
 * 
 * Analyzes uploaded files to extract schema information, infer data types,
 * calculate statistics, and detect primary/foreign key relationships.
 * 
 * Requirements: 3.1-3.9
 */

import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import { ParquetReader } from 'parquetjs';
import {
  ProfilingSummary,
  ColumnProfile,
  DetectedForeignKey,
  InferredDataType,
} from '@autodb/shared';

/**
 * Profiler class for analyzing uploaded data files
 */
export class Profiler {
  /**
   * Profile a single uploaded file
   * 
   * @param filePath - Path to the uploaded file
   * @returns ProfilingSummary with analysis results
   */
  async profileFile(filePath: string): Promise<ProfilingSummary> {
    const fileName = path.basename(filePath);
    const fileFormat = this.detectFileFormat(fileName);
    const fileSizeBytes = fs.statSync(filePath).size;

    console.log(`📊 Profiling file: ${fileName} (${fileFormat})`);

    try {
      let data: any[];
      
      switch (fileFormat) {
        case 'csv':
          data = await this.parseCsv(filePath);
          break;
        case 'json':
          data = await this.parseJson(filePath);
          break;
        case 'parquet':
          data = await this.parseParquet(filePath);
          break;
        default:
          throw new Error(`Unsupported file format: ${fileFormat}`);
      }

      if (data.length === 0) {
        throw new Error('File contains no data rows');
      }

      const rowCount = data.length;
      const columnNames = Object.keys(data[0]);
      const columnCount = columnNames.length;

      console.log(`  Rows: ${rowCount}, Columns: ${columnCount}`);

      // Profile each column
      const columns = columnNames.map(colName => 
        this.profileColumn(colName, data)
      );

      // Detect foreign key relationships
      const detectedForeignKeys = this.detectForeignKeys(columns, data);

      const summary: ProfilingSummary = {
        fileName,
        fileFormat,
        fileSizeBytes,
        rowCount,
        columnCount,
        columns,
        detectedForeignKeys,
        profiledAt: new Date().toISOString(),
        parseErrors: [],
      };

      console.log(`✅ Profiling complete: ${columns.filter(c => c.isPotentialPrimaryKey).length} potential PKs, ${detectedForeignKeys.length} potential FKs`);

      return summary;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error(`❌ Profiling failed: ${errorMessage}`);
      
      // Return partial summary with error
      return {
        fileName,
        fileFormat,
        fileSizeBytes,
        rowCount: 0,
        columnCount: 0,
        columns: [],
        detectedForeignKeys: [],
        profiledAt: new Date().toISOString(),
        parseErrors: [errorMessage],
      };
    }
  }

  /**
   * Detect file format from extension
   */
  private detectFileFormat(fileName: string): 'csv' | 'json' | 'parquet' {
    const ext = path.extname(fileName).toLowerCase();
    switch (ext) {
      case '.csv':
        return 'csv';
      case '.json':
        return 'json';
      case '.parquet':
        return 'parquet';
      default:
        throw new Error(`Cannot detect format for file: ${fileName}`);
    }
  }

  /**
   * Parse CSV file
   */
  private async parseCsv(filePath: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      
      Papa.parse(fileContent, {
        header: true,
        dynamicTyping: false, // Keep as strings for type inference
        skipEmptyLines: true,
        complete: (results) => {
          if (results.errors.length > 0) {
            reject(new Error(`CSV parse errors: ${results.errors.map(e => e.message).join(', ')}`));
          } else {
            resolve(results.data as any[]);
          }
        },
        error: (error) => {
          reject(error);
        },
      });
    });
  }

  /**
   * Parse JSON file
   */
  private async parseJson(filePath: string): Promise<any[]> {
    const fileContent = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(fileContent);
    
    // Handle both array of objects and single object
    if (Array.isArray(parsed)) {
      return parsed;
    } else if (typeof parsed === 'object' && parsed !== null) {
      return [parsed];
    } else {
      throw new Error('JSON file must contain an object or array of objects');
    }
  }

  /**
   * Parse Parquet file
   */
  private async parseParquet(filePath: string): Promise<any[]> {
    const reader = await ParquetReader.openFile(filePath);
    const cursor = reader.getCursor();
    const data: any[] = [];
    
    let record = null;
    while (record = await cursor.next()) {
      data.push(record);
    }
    
    await reader.close();
    return data;
  }

  /**
   * Profile a single column
   */
  private profileColumn(columnName: string, data: any[]): ColumnProfile {
    const values = data.map(row => row[columnName]);
    const nonNullValues = values.filter(v => v !== null && v !== undefined && v !== '');
    
    const nullCount = values.length - nonNullValues.length;
    const distinctValues = new Set(nonNullValues.map(v => String(v)));
    const distinctCount = distinctValues.size;
    
    // Infer data type
    const inferredType = this.inferDataType(nonNullValues);
    
    // Calculate min/max
    let min: string | number | null = null;
    let max: string | number | null = null;
    
    if (nonNullValues.length > 0) {
      if (inferredType === 'integer' || inferredType === 'decimal') {
        const numericValues = nonNullValues.map(v => parseFloat(String(v))).filter(n => !isNaN(n));
        if (numericValues.length > 0) {
          min = Math.min(...numericValues);
          max = Math.max(...numericValues);
        }
      } else if (inferredType === 'date' || inferredType === 'timestamp') {
        const dateValues = nonNullValues.map(v => new Date(String(v))).filter(d => !isNaN(d.getTime()));
        if (dateValues.length > 0) {
          min = new Date(Math.min(...dateValues.map(d => d.getTime()))).toISOString();
          max = new Date(Math.max(...dateValues.map(d => d.getTime()))).toISOString();
        }
      } else {
        const stringValues = nonNullValues.map(v => String(v)).sort();
        min = stringValues[0];
        max = stringValues[stringValues.length - 1];
      }
    }
    
    // Detect potential primary key (unique and no nulls)
    const isPotentialPrimaryKey = distinctCount === values.length && nullCount === 0 && values.length > 0;
    
    // Sample values (up to 5)
    const sampleValues = Array.from(distinctValues).slice(0, 5).map(v => {
      if (inferredType === 'integer') return parseInt(v, 10);
      if (inferredType === 'decimal') return parseFloat(v);
      if (inferredType === 'boolean') return v.toLowerCase() === 'true';
      return v;
    });
    
    return {
      columnName,
      inferredType,
      nullCount,
      distinctCount,
      min,
      max,
      isPotentialPrimaryKey,
      sampleValues,
    };
  }

  /**
   * Infer data type from values
   */
  private inferDataType(values: any[]): InferredDataType {
    if (values.length === 0) return 'unknown';
    
    const sample = values.slice(0, Math.min(100, values.length));
    
    // Check for boolean
    const booleanPattern = /^(true|false|yes|no|0|1)$/i;
    if (sample.every(v => booleanPattern.test(String(v)))) {
      return 'boolean';
    }
    
    // Check for integer
    const integerPattern = /^-?\d+$/;
    if (sample.every(v => integerPattern.test(String(v)))) {
      return 'integer';
    }
    
    // Check for decimal
    const decimalPattern = /^-?\d+\.?\d*$/;
    if (sample.every(v => decimalPattern.test(String(v)))) {
      return 'decimal';
    }
    
    // Check for date (YYYY-MM-DD)
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    if (sample.every(v => datePattern.test(String(v)))) {
      return 'date';
    }
    
    // Check for timestamp (ISO 8601)
    const timestampPattern = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/;
    if (sample.every(v => timestampPattern.test(String(v)))) {
      return 'timestamp';
    }
    
    // Check if values can be parsed as dates
    const dateParseSuccess = sample.filter(v => {
      const d = new Date(String(v));
      return !isNaN(d.getTime());
    });
    if (dateParseSuccess.length / sample.length > 0.8) {
      return 'timestamp';
    }
    
    return 'string';
  }

  /**
   * Detect foreign key relationships based on value overlap
   * 
   * A column is considered a potential FK if:
   * - It has high overlap (>80%) with another column's distinct values
   * - The other column is a potential PK
   */
  private detectForeignKeys(columns: ColumnProfile[], data: any[]): DetectedForeignKey[] {
    const foreignKeys: DetectedForeignKey[] = [];
    const potentialPKs = columns.filter(c => c.isPotentialPrimaryKey);
    
    if (potentialPKs.length === 0) return foreignKeys;
    
    // For each non-PK column, check overlap with PK columns
    const nonPKColumns = columns.filter(c => !c.isPotentialPrimaryKey);
    
    for (const sourceCol of nonPKColumns) {
      const sourceValues = new Set(
        data.map(row => row[sourceCol.columnName])
          .filter(v => v !== null && v !== undefined && v !== '')
          .map(v => String(v))
      );
      
      if (sourceValues.size === 0) continue;
      
      for (const targetCol of potentialPKs) {
        // Skip if same column
        if (sourceCol.columnName === targetCol.columnName) continue;
        
        const targetValues = new Set(
          data.map(row => row[targetCol.columnName])
            .filter(v => v !== null && v !== undefined && v !== '')
            .map(v => String(v))
        );
        
        // Calculate overlap: how many source values exist in target
        let overlapCount = 0;
        for (const val of sourceValues) {
          if (targetValues.has(val)) {
            overlapCount++;
          }
        }
        
        const overlapPercent = (overlapCount / sourceValues.size) * 100;
        
        // Consider it a FK if overlap is > 80%
        if (overlapPercent > 80) {
          foreignKeys.push({
            sourceColumn: sourceCol.columnName,
            targetTable: 'unknown', // Will be determined during design phase
            targetColumn: targetCol.columnName,
            overlapPercent: Math.round(overlapPercent * 100) / 100,
          });
        }
      }
    }
    
    return foreignKeys;
  }
}
