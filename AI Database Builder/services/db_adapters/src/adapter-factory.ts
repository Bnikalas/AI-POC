/**
 * Database Adapter Factory
 * 
 * Factory for creating database adapters based on target engine.
 * Requirements: 11.5
 */

import { TargetEngine, AthenaConfig, SnowflakeConfig, SqlServerConfig } from '@autodb/shared';
import { IDbAdapter, ConnectionConfig } from './types';
import { AthenaAdapter } from './athena-adapter';
import { SnowflakeAdapter } from './snowflake-adapter';
import { SqlServerAdapter } from './sqlserver-adapter';

/**
 * Create a database adapter for the specified target engine
 * Requirements: 11.5
 * 
 * @param engine - Target database engine
 * @param connectionConfig - Connection configuration with credentials
 * @param engineConfig - Engine-specific configuration
 * @returns Database adapter instance
 */
export function createAdapter(
  engine: TargetEngine,
  connectionConfig: ConnectionConfig,
  engineConfig: AthenaConfig | SnowflakeConfig | SqlServerConfig
): IDbAdapter {
  switch (engine) {
    case 'athena':
      if (engineConfig.engine !== 'athena') {
        throw new Error('Engine config mismatch: expected Athena config');
      }
      return new AthenaAdapter(connectionConfig, engineConfig);

    case 'snowflake':
      if (engineConfig.engine !== 'snowflake') {
        throw new Error('Engine config mismatch: expected Snowflake config');
      }
      return new SnowflakeAdapter(connectionConfig, engineConfig);

    case 'sqlserver':
      if (engineConfig.engine !== 'sqlserver') {
        throw new Error('Engine config mismatch: expected SQL Server config');
      }
      return new SqlServerAdapter(connectionConfig, engineConfig);

    default:
      throw new Error(`Unsupported target engine: ${engine}`);
  }
}
