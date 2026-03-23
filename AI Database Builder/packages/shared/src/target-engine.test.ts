/**
 * Unit tests for target engine types and utilities
 * 
 * Tests type mapping, configuration validation, and utility functions
 * for Athena, Snowflake, and SQL Server engines.
 */

import { describe, it, expect } from '@jest/globals';
import {
  ATHENA_TYPE_MAPPING,
  SNOWFLAKE_TYPE_MAPPING,
  SQLSERVER_TYPE_MAPPING,
  getTypeMappingForEngine,
  mapTypeToEngine,
  inferGenericType,
  isValidTargetEngine,
  getDefaultConfigTemplate,
  parseEngineConfig,
  safeParseEngineConfig,
  isEngineConfig,
} from './target-engine';

describe('Target Engine Type Mappings', () => {
  describe('getTypeMappingForEngine', () => {
    it('should return Athena type mapping', () => {
      const mapping = getTypeMappingForEngine('athena');
      expect(mapping).toBe(ATHENA_TYPE_MAPPING);
      expect(mapping.VARCHAR.typeName).toBe('string');
    });

    it('should return Snowflake type mapping', () => {
      const mapping = getTypeMappingForEngine('snowflake');
      expect(mapping).toBe(SNOWFLAKE_TYPE_MAPPING);
      expect(mapping.VARCHAR.typeName).toBe('VARCHAR');
    });

    it('should return SQL Server type mapping', () => {
      const mapping = getTypeMappingForEngine('sqlserver');
      expect(mapping).toBe(SQLSERVER_TYPE_MAPPING);
      expect(mapping.VARCHAR.typeName).toBe('VARCHAR');
    });

    it('should throw error for unknown engine', () => {
      expect(() => getTypeMappingForEngine('unknown' as any)).toThrow('Unknown target engine');
    });
  });

  describe('mapTypeToEngine', () => {
    it('should map VARCHAR with length for Snowflake', () => {
      const result = mapTypeToEngine('VARCHAR', 'snowflake', 255);
      expect(result).toBe('VARCHAR(255)');
    });

    it('should map VARCHAR with default length for SQL Server', () => {
      const result = mapTypeToEngine('VARCHAR', 'sqlserver');
      expect(result).toBe('VARCHAR(128)');
    });

    it('should map VARCHAR to string for Athena (no length)', () => {
      const result = mapTypeToEngine('VARCHAR', 'athena');
      expect(result).toBe('string');
    });

    it('should map DECIMAL with precision and scale', () => {
      const result = mapTypeToEngine('DECIMAL', 'snowflake', undefined, 18, 4);
      expect(result).toBe('DECIMAL(18,4)');
    });

    it('should map DECIMAL with default precision and scale', () => {
      const result = mapTypeToEngine('DECIMAL', 'sqlserver');
      expect(result).toBe('DECIMAL(18,4)');
    });

    it('should map INT without parameters', () => {
      expect(mapTypeToEngine('INT', 'athena')).toBe('int');
      expect(mapTypeToEngine('INT', 'snowflake')).toBe('INTEGER');
      expect(mapTypeToEngine('INT', 'sqlserver')).toBe('INT');
    });

    it('should map BOOLEAN to engine-specific types', () => {
      expect(mapTypeToEngine('BOOLEAN', 'athena')).toBe('boolean');
      expect(mapTypeToEngine('BOOLEAN', 'snowflake')).toBe('BOOLEAN');
      expect(mapTypeToEngine('BOOLEAN', 'sqlserver')).toBe('BIT');
    });

    it('should map DATETIME2 to engine-specific types', () => {
      expect(mapTypeToEngine('DATETIME2', 'athena')).toBe('timestamp');
      expect(mapTypeToEngine('DATETIME2', 'snowflake')).toBe('TIMESTAMP_NTZ');
      expect(mapTypeToEngine('DATETIME2', 'sqlserver')).toBe('DATETIME2');
    });

    it('should handle TEXT with MAX for SQL Server', () => {
      const result = mapTypeToEngine('TEXT', 'sqlserver', -1);
      expect(result).toBe('NVARCHAR(MAX)');
    });
  });

  describe('inferGenericType', () => {
    it('should infer VARCHAR from Snowflake VARCHAR(255)', () => {
      const result = inferGenericType('VARCHAR(255)', 'snowflake');
      expect(result).toBe('VARCHAR');
    });

    it('should infer DECIMAL from SQL Server DECIMAL(18,4)', () => {
      const result = inferGenericType('DECIMAL(18,4)', 'sqlserver');
      expect(result).toBe('DECIMAL');
    });

    it('should infer VARCHAR from Athena string', () => {
      const result = inferGenericType('string', 'athena');
      expect(result).toBe('VARCHAR');
    });

    it('should infer INT from Snowflake INTEGER', () => {
      const result = inferGenericType('INTEGER', 'snowflake');
      expect(result).toBe('INT');
    });

    it('should return null for unknown type', () => {
      const result = inferGenericType('UNKNOWN_TYPE', 'snowflake');
      expect(result).toBeNull();
    });
  });
});

describe('Target Engine Validation', () => {
  describe('isValidTargetEngine', () => {
    it('should validate athena', () => {
      expect(isValidTargetEngine('athena')).toBe(true);
    });

    it('should validate snowflake', () => {
      expect(isValidTargetEngine('snowflake')).toBe(true);
    });

    it('should validate sqlserver', () => {
      expect(isValidTargetEngine('sqlserver')).toBe(true);
    });

    it('should reject invalid engine', () => {
      expect(isValidTargetEngine('postgres')).toBe(false);
      expect(isValidTargetEngine('')).toBe(false);
    });
  });
});

describe('Engine Configuration', () => {
  describe('Athena Configuration', () => {
    it('should validate valid Athena config', () => {
      const config = {
        engine: 'athena' as const,
        region: 'us-east-1',
        database: 'my_database',
        outputLocation: 's3://my-bucket/results/',
      };
      expect(isEngineConfig(config)).toBe(true);
      const parsed = parseEngineConfig(config);
      expect(parsed.engine).toBe('athena');
    });

    it('should reject Athena config with invalid S3 path', () => {
      const config = {
        engine: 'athena' as const,
        region: 'us-east-1',
        database: 'my_database',
        outputLocation: '/local/path/', // should start with s3://
      };
      expect(isEngineConfig(config)).toBe(false);
      expect(safeParseEngineConfig(config)).toBeNull();
    });

    it('should accept optional fields', () => {
      const config = {
        engine: 'athena' as const,
        region: 'us-west-2',
        database: 'analytics',
        outputLocation: 's3://bucket/path/',
        workgroup: 'primary',
        catalogName: 'AwsDataCatalog',
      };
      expect(isEngineConfig(config)).toBe(true);
    });
  });

  describe('Snowflake Configuration', () => {
    it('should validate valid Snowflake config', () => {
      const config = {
        engine: 'snowflake' as const,
        account: 'my-account',
        warehouse: 'COMPUTE_WH',
        database: 'MY_DB',
        schema: 'PUBLIC',
      };
      expect(isEngineConfig(config)).toBe(true);
      const parsed = parseEngineConfig(config);
      expect(parsed.engine).toBe('snowflake');
    });

    it('should reject Snowflake config with missing required fields', () => {
      const config = {
        engine: 'snowflake' as const,
        account: 'my-account',
        // missing warehouse, database, schema
      };
      expect(isEngineConfig(config)).toBe(false);
    });

    it('should accept optional fields', () => {
      const config = {
        engine: 'snowflake' as const,
        account: 'my-account',
        warehouse: 'COMPUTE_WH',
        database: 'MY_DB',
        schema: 'PUBLIC',
        role: 'ACCOUNTADMIN',
        stageName: 'MY_STAGE',
        fileFormatName: 'CSV_FORMAT',
      };
      expect(isEngineConfig(config)).toBe(true);
    });
  });

  describe('SQL Server Configuration', () => {
    it('should validate valid SQL Server config', () => {
      const config = {
        engine: 'sqlserver' as const,
        host: 'localhost',
        database: 'master',
      };
      expect(isEngineConfig(config)).toBe(true);
      const parsed = parseEngineConfig(config);
      expect(parsed.engine).toBe('sqlserver');
    });

    it('should accept optional port and schemas', () => {
      const config = {
        engine: 'sqlserver' as const,
        host: 'sql.example.com',
        port: 1433,
        database: 'analytics',
        schema: 'dbo',
        stagingSchema: 'staging',
        trustServerCertificate: true,
        encrypt: true,
      };
      expect(isEngineConfig(config)).toBe(true);
    });

    it('should reject SQL Server config with invalid port', () => {
      const config = {
        engine: 'sqlserver' as const,
        host: 'localhost',
        port: -1, // invalid port
        database: 'master',
      };
      expect(isEngineConfig(config)).toBe(false);
    });
  });

  describe('getDefaultConfigTemplate', () => {
    it('should return Athena template', () => {
      const template = getDefaultConfigTemplate('athena');
      expect(template.engine).toBe('athena');
      expect(template).toHaveProperty('region');
      expect(template).toHaveProperty('outputLocation');
    });

    it('should return Snowflake template', () => {
      const template = getDefaultConfigTemplate('snowflake');
      expect(template.engine).toBe('snowflake');
      expect(template).toHaveProperty('account');
      expect(template).toHaveProperty('warehouse');
    });

    it('should return SQL Server template', () => {
      const template = getDefaultConfigTemplate('sqlserver');
      expect(template.engine).toBe('sqlserver');
      expect(template).toHaveProperty('host');
      expect(template).toHaveProperty('port');
    });
  });
});

describe('Type Mapping Consistency', () => {
  it('should maintain semantic meaning for VARCHAR round-trip', () => {
    const original = 'VARCHAR';
    const snowflakeType = mapTypeToEngine(original, 'snowflake', 128);
    const inferred = inferGenericType(snowflakeType, 'snowflake');
    expect(inferred).toBe(original);
  });

  it('should maintain semantic meaning for DECIMAL round-trip', () => {
    const original = 'DECIMAL';
    const sqlserverType = mapTypeToEngine(original, 'sqlserver', undefined, 18, 4);
    const inferred = inferGenericType(sqlserverType, 'sqlserver');
    expect(inferred).toBe(original);
  });

  it('should maintain semantic meaning for INT round-trip', () => {
    const original = 'INT';
    const athenaType = mapTypeToEngine(original, 'athena');
    const inferred = inferGenericType(athenaType, 'athena');
    expect(inferred).toBe(original);
  });
});
