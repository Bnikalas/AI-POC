/**
 * SQL Parser and Pretty Printer
 * 
 * Provides SQL parsing validation and consistent formatting with
 * uppercase keywords and proper indentation.
 * 
 * Requirements: 6.1-6.5
 */

import { Parser } from 'node-sql-parser';

/**
 * SQL parser instance configured for multiple dialects
 */
const parser = new Parser();

/**
 * Supported SQL dialects for parsing
 */
export type SqlDialect = 'mysql' | 'postgresql' | 'transactsql' | 'bigquery';

/**
 * Parse SQL statement to validate syntax
 * 
 * @param sql - SQL statement to parse
 * @param dialect - SQL dialect (defaults to 'mysql' for broad compatibility)
 * @returns Parsed AST (Abstract Syntax Tree)
 * @throws Error if SQL syntax is invalid
 */
export function parse(sql: string, dialect: SqlDialect = 'mysql'): any {
  try {
    return parser.astify(sql, { database: dialect });
  } catch (error) {
    throw new Error(`SQL parse error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Pretty print SQL with consistent formatting
 * 
 * Features:
 * - Uppercase SQL keywords
 * - Consistent indentation (2 spaces)
 * - Proper line breaks for readability
 * 
 * @param sql - SQL statement to format
 * @param dialect - SQL dialect (defaults to 'mysql')
 * @returns Formatted SQL string
 */
export function prettyPrint(sql: string, dialect: SqlDialect = 'mysql'): string {
  try {
    // Parse to AST
    const ast = parser.astify(sql, { database: dialect });
    
    // Convert back to SQL with formatting
    let formatted = parser.sqlify(ast, { database: dialect });
    
    // Ensure keywords are uppercase
    formatted = uppercaseKeywords(formatted);
    
    // Apply consistent indentation
    formatted = applyIndentation(formatted);
    
    return formatted;
  } catch (error) {
    throw new Error(`SQL format error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/**
 * Convert SQL keywords to uppercase
 * 
 * @param sql - SQL string to process
 * @returns SQL with uppercase keywords
 */
function uppercaseKeywords(sql: string): string {
  const keywords = [
    'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'UPDATE', 'DELETE', 'CREATE', 'DROP',
    'ALTER', 'TABLE', 'INDEX', 'VIEW', 'DATABASE', 'SCHEMA', 'AS', 'ON', 'AND', 'OR',
    'NOT', 'NULL', 'IS', 'IN', 'EXISTS', 'BETWEEN', 'LIKE', 'ORDER', 'BY', 'GROUP',
    'HAVING', 'JOIN', 'INNER', 'OUTER', 'LEFT', 'RIGHT', 'FULL', 'CROSS', 'UNION',
    'ALL', 'DISTINCT', 'LIMIT', 'OFFSET', 'FETCH', 'TOP', 'PRIMARY', 'FOREIGN', 'KEY',
    'REFERENCES', 'CONSTRAINT', 'UNIQUE', 'CHECK', 'DEFAULT', 'CASCADE', 'SET', 'ADD',
    'COLUMN', 'MODIFY', 'RENAME', 'TRUNCATE', 'GRANT', 'REVOKE', 'COMMIT', 'ROLLBACK',
    'TRANSACTION', 'BEGIN', 'END', 'PROCEDURE', 'FUNCTION', 'TRIGGER', 'DECLARE',
    'CURSOR', 'OPEN', 'CLOSE', 'RETURN', 'IF', 'THEN', 'ELSE', 'WHEN', 'CASE',
    'WHILE', 'FOR', 'LOOP', 'BREAK', 'CONTINUE', 'GOTO', 'EXEC', 'EXECUTE', 'CAST',
    'CONVERT', 'COALESCE', 'NULLIF', 'ISNULL', 'COUNT', 'SUM', 'AVG', 'MIN', 'MAX',
    'VARCHAR', 'CHAR', 'INT', 'INTEGER', 'DECIMAL', 'NUMERIC', 'FLOAT', 'REAL',
    'DOUBLE', 'DATE', 'TIME', 'TIMESTAMP', 'DATETIME', 'BOOLEAN', 'BOOL', 'TEXT',
    'BLOB', 'EXTERNAL', 'LOCATION', 'STORED', 'PARTITIONED', 'FORMAT', 'ROW',
    'DELIMITED', 'FIELDS', 'TERMINATED', 'LINES', 'ESCAPED', 'COLLECTION', 'ITEMS',
    'MAP', 'KEYS', 'TBLPROPERTIES', 'SERDEPROPERTIES', 'WITH', 'WITHOUT', 'TIMEZONE',
    'STAGE', 'COPY', 'FILE', 'WAREHOUSE', 'ROLE', 'ACCOUNT', 'BULK', 'OPENROWSET',
    'SINGLE_BLOB', 'SINGLE_CLOB', 'SINGLE_NCLOB', 'FORMATFILE', 'FIELDTERMINATOR',
    'ROWTERMINATOR', 'TABLOCK', 'IDENTITY_INSERT', 'NOCHECK', 'CLUSTERED',
    'NONCLUSTERED', 'FILLFACTOR', 'PAD_INDEX', 'STATISTICS_NORECOMPUTE',
    'ALLOW_ROW_LOCKS', 'ALLOW_PAGE_LOCKS', 'IGNORE_DUP_KEY', 'ONLINE', 'RESUMABLE',
    'MAX_DURATION', 'WAIT_AT_LOW_PRIORITY', 'ABORT_AFTER_WAIT', 'COMPRESSION',
    'DATA_COMPRESSION', 'TEXTIMAGE_ON', 'FILESTREAM_ON'
  ];
  
  let result = sql;
  for (const keyword of keywords) {
    // Use word boundaries to avoid replacing parts of identifiers
    const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
    result = result.replace(regex, keyword.toUpperCase());
  }
  
  return result;
}

/**
 * Apply consistent indentation to SQL
 * 
 * @param sql - SQL string to indent
 * @returns SQL with consistent indentation
 */
function applyIndentation(sql: string): string {
  const lines = sql.split('\n');
  let indentLevel = 0;
  const indentSize = 2;
  const result: string[] = [];
  
  for (let line of lines) {
    line = line.trim();
    if (!line) continue;
    
    // Decrease indent for closing keywords
    if (/^(END|ELSE|\))/i.test(line)) {
      indentLevel = Math.max(0, indentLevel - 1);
    }
    
    // Add indented line
    result.push(' '.repeat(indentLevel * indentSize) + line);
    
    // Increase indent for opening keywords
    if (/^(BEGIN|IF|WHILE|FOR|CASE|CREATE|ALTER|\()/i.test(line) && !/;$/.test(line)) {
      indentLevel++;
    }
    if (/^(ELSE|WHEN)/i.test(line)) {
      indentLevel++;
    }
  }
  
  return result.join('\n');
}

/**
 * Validate SQL syntax without throwing
 * 
 * @param sql - SQL statement to validate
 * @param dialect - SQL dialect
 * @returns true if valid, false otherwise
 */
export function isValidSql(sql: string, dialect: SqlDialect = 'mysql'): boolean {
  try {
    parse(sql, dialect);
    return true;
  } catch {
    return false;
  }
}
