import pino from 'pino';

const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  formatters: {
    level(label) {
      return { level: label };
    },
  },
  redact: {
    paths: [
      'accessToken',
      'access_token',
      'appSecret',
      'app_secret',
      'apiKey',
      'api_key',
      'apiSecret',
      'api_secret',
      'accessSecret',
      'access_secret',
      'password',
      'secret',
      'token',
      '*.accessToken',
      '*.access_token',
      '*.appSecret',
      '*.app_secret',
      '*.apiKey',
      '*.api_key',
      '*.apiSecret',
      '*.api_secret',
      '*.accessSecret',
      '*.access_secret',
      '*.password',
      '*.secret',
      '*.token',
      'authorization',
      '*.authorization',
      'req.headers.authorization',
      'req.headers["x-admin-key"]',
    ],
    censor: '[REDACTED]',
  },
});

export { logger };
