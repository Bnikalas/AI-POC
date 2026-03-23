/**
 * Credential Loading Utilities
 * 
 * Loads database credentials from environment variables or AWS Secrets Manager.
 * Requirements: 7.3, 7.4
 */

import { SecretsManagerClient, GetSecretValueCommand } from '@aws-sdk/client-secrets-manager';
import { CredentialConfig, LoadedCredentials } from './types';

/**
 * Load credentials from environment variables
 * Requirements: 7.3
 * 
 * @param prefix - Environment variable prefix (e.g., 'ATHENA_', 'SNOWFLAKE_')
 * @returns Loaded credentials object
 */
export function loadCredentialsFromEnv(prefix: string): LoadedCredentials {
  const credentials: LoadedCredentials = {};
  
  // Iterate through all environment variables with the given prefix
  for (const [key, value] of Object.entries(process.env)) {
    if (key.startsWith(prefix)) {
      // Remove prefix and convert to lowercase key
      const credKey = key.substring(prefix.length).toLowerCase();
      credentials[credKey] = value;
    }
  }
  
  return credentials;
}

/**
 * Load credentials from AWS Secrets Manager
 * Requirements: 7.4
 * 
 * @param secretArn - ARN of the secret in AWS Secrets Manager
 * @param region - AWS region (defaults to us-east-1)
 * @returns Loaded credentials object
 */
export async function loadCredentialsFromSecretsManager(
  secretArn: string,
  region: string = 'us-east-1'
): Promise<LoadedCredentials> {
  const client = new SecretsManagerClient({ region });
  
  try {
    const command = new GetSecretValueCommand({ SecretId: secretArn });
    const response = await command.send(client);
    
    if (!response.SecretString) {
      throw new Error('Secret value is empty or binary (only JSON secrets are supported)');
    }
    
    // Parse JSON secret
    const credentials = JSON.parse(response.SecretString) as LoadedCredentials;
    return credentials;
  } catch (error) {
    throw new Error(
      `Failed to load credentials from AWS Secrets Manager: ${error instanceof Error ? error.message : String(error)}`
    );
  }
}

/**
 * Load credentials based on configuration
 * 
 * @param config - Credential configuration
 * @returns Loaded credentials object
 */
export async function loadCredentials(config: CredentialConfig): Promise<LoadedCredentials> {
  switch (config.source) {
    case 'env':
      if (!config.envPrefix) {
        throw new Error('envPrefix is required for env credential source');
      }
      return loadCredentialsFromEnv(config.envPrefix);
    
    case 'aws-secrets-manager':
      if (!config.secretArn) {
        throw new Error('secretArn is required for aws-secrets-manager credential source');
      }
      return await loadCredentialsFromSecretsManager(config.secretArn, config.region);
    
    default:
      throw new Error(`Unsupported credential source: ${config.source}`);
  }
}
