export const PORT = 3000;

export const SMS_FAILURE_RATE = 0.1;
export const SMS_TRANSIENT_RATE = 0.05;
export const SMS_MAX_DELAY_MS = 200;

export const MAX_RETRIES = 3;
export const RETRY_BASE_DELAY_MS = 100;

export const MAX_CONCURRENT_SENDS = 5;

export const REQUIRED_CSV_COLUMN = 'iccid';
export const UPLOAD_FIELD_NAME = 'file';

export const ROUTES = {
  CAMPAIGNS: '/campaigns',
  RECIPIENTS: '/:id/recipients',
  GET_CAMPAIGN: '/:id',
} as const;
