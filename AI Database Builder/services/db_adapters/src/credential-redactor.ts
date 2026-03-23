/**
 * Credential Redaction Utilities
 * 
 * Redacts sensitive credentials from log messages and error responses.
 * Requirements: 7.8, 10.6, 10.7
 */

/**
 * Patterns to identify credential-like strings
 */
const CREDENTIAL_PATTERNS = [
  // AWS Access Keys
  /AKIA[0-9A-Z]{16}/gi,
  // AWS Secret Keys (base64-like strings after certain keywords)
  /(?:secret[_-]?key|aws[_-]?secret|secret[_-]?access[_-]?key)["\s:=]+([A-Za-z0-9+/]{40})/gi,
  // Passwords (after password keywords)
  /(?:password|passwd|pwd)["\s:=]+([^\s"';,}]+)/gi,
  // Connection strings with passwords
  /(?:Password|PWD)=([^;]+)/gi,
  // Tokens and API keys
  /(?:token|api[_-]?key|auth[_-]?key)["\s:=]+([A-Za-z0-9_\-\.]+)/gi,
  // Snowflake private keys (PEM format)
  /-----BEGIN (?:RSA )?PRIVATE KEY-----[\s\S]*?-----END (?:RSA )?PRIVATE KEY-----/gi,
  // Generic secrets
  /(?:secret)["\s:=]+([A-Za-z0-9+/=_\-\.]{20,})/gi,
];

/**
 * Replacement text for redacted credentials
 */
const REDACTED_TEXT = '***REDACTED***';

/**
 * Redact credentials from a string
 * Requirements: 7.8, 10.6, 10.7
 * 
 * @param text - Text that may contain credentials
 * @returns Text with credentials redacted
 */
export function redactCredentials(text: string): string {
  let redacted = text;
  
  for (const pattern of CREDENTIAL_PATTERNS) {
    redacted = redacted.replace(pattern, (match, captureGroup) => {
      // If there's a capture group (the credential value), replace just that part
      if (captureGroup) {
        return match.replace(captureGroup, REDACTED_TEXT);
      }
      // Otherwise replace the entire match
      return REDACTED_TEXT;
    });
  }
  
  return redacted;
}

/**
 * Redact credentials from an object (for logging structured data)
 * Requirements: 7.8, 10.6, 10.7
 * 
 * @param obj - Object that may contain credentials
 * @returns New object with credentials redacted
 */
export function redactCredentialsFromObject(obj: unknown): unknown {
  if (obj === null || obj === undefined) {
    return obj;
  }
  
  if (typeof obj === 'string') {
    return redactCredentials(obj);
  }
  
  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return obj;
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => redactCredentialsFromObject(item));
  }
  
  if (typeof obj === 'object') {
    const redacted: Record<string, unknown> = {};
    
    for (const [key, value] of Object.entries(obj)) {
      const lowerKey = key.toLowerCase();
      
      // Redact values for keys that likely contain credentials
      if (
        lowerKey.includes('password') ||
        lowerKey.includes('secret') ||
        lowerKey.includes('token') ||
        lowerKey.includes('key') ||
        lowerKey.includes('credential') ||
        lowerKey.includes('auth')
      ) {
        redacted[key] = REDACTED_TEXT;
      } else {
        redacted[key] = redactCredentialsFromObject(value);
      }
    }
    
    return redacted;
  }
  
  return obj;
}

/**
 * Create a logger wrapper that automatically redacts credentials
 * Requirements: 7.8, 10.6, 10.7
 * 
 * @param logger - Original logger object
 * @returns Logger with credential redaction
 */
export function createRedactingLogger(logger: {
  log: (message: string) => void;
  error: (message: string) => void;
  warn: (message: string) => void;
  info: (message: string) => void;
  debug: (message: string) => void;
}): typeof logger {
  return {
    log: (message: string) => logger.log(redactCredentials(message)),
    error: (message: string) => logger.error(redactCredentials(message)),
    warn: (message: string) => logger.warn(redactCredentials(message)),
    info: (message: string) => logger.info(redactCredentials(message)),
    debug: (message: string) => logger.debug(redactCredentials(message)),
  };
}
