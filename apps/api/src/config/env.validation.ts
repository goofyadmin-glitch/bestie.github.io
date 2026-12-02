import { plainToInstance } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  validateSync,
} from 'class-validator';

export enum NodeEnv {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

const DEV_FALLBACK_SECRET = 'dev-secret-change-me';
const WEAK_SECRETS = new Set([DEV_FALLBACK_SECRET, 'secret', 'changeme', 'password']);

class EnvironmentVariables {
  @IsEnum(NodeEnv)
  @IsOptional()
  NODE_ENV: NodeEnv = NodeEnv.Development;

  @IsInt()
  @IsOptional()
  PORT?: number;

  @IsString()
  DATABASE_URL!: string;

  @IsOptional()
  @IsString()
  JWT_SECRET?: string;

  @IsOptional()
  @IsString()
  JWT_EXPIRES_IN?: string;

  @IsOptional()
  @IsString()
  WEB_ORIGIN?: string;
}

/**
 * Validates the process environment at boot so misconfiguration fails fast
 * rather than surfacing as a runtime error on the first request.
 */
export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const parsed = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(parsed, { skipMissingProperties: false });
  if (errors.length > 0) {
    const details = errors
      .map((e) => `${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`)
      .join('; ');
    throw new Error(`Invalid environment configuration -> ${details}`);
  }

  const isProduction = parsed.NODE_ENV === NodeEnv.Production;
  const secret = parsed.JWT_SECRET;

  if (isProduction) {
    if (!secret || secret.length < 32 || WEAK_SECRETS.has(secret)) {
      throw new Error(
        'JWT_SECRET must be a strong value (>= 32 characters and not a known default) in production.',
      );
    }
  } else if (!secret) {
    // Dev/test convenience only — production is guarded above.
    config.JWT_SECRET = DEV_FALLBACK_SECRET;
  }

  return config;
}
