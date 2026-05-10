import { SmsClient, SmsError, SmsErrorType } from '../../infra/sms/sms.client';
import { MAX_RETRIES, RETRY_BASE_DELAY_MS } from '../../config';

export interface SendInput {
  iccid: string;
  body: string;
}

export interface SendResult {
  success: boolean;
  error?: string;
}

export const sendWithRetry = async (
  client: SmsClient,
  input: SendInput,
  maxRetries: number = MAX_RETRIES
): Promise<SendResult> => {
  let attempt = 0;

  while (attempt <= maxRetries) {
    try {
      await client.send(input);
      return { success: true };
    } catch (err) {
      if (!(err instanceof SmsError)) {
        console.error(`sendWithRetry: unexpected error for iccid=${input.iccid}`, err);
        return { success: false, error: err instanceof Error ? err.message : 'Unknown error' };
      }

      if (err.type === SmsErrorType.PERMANENT) {
        console.warn(`sendWithRetry: permanent failure for iccid=${input.iccid}: ${err.message}`);
        return { success: false, error: err.message };
      }

      console.warn(
        `sendWithRetry: transient failure for iccid=${input.iccid} (attempt ${attempt + 1}/${maxRetries + 1}): ${err.message}`
      );

      if (attempt === maxRetries) {
        return { success: false, error: err.message };
      }

      const delay = RETRY_BASE_DELAY_MS * 2 ** attempt;
      await new Promise((r) => setTimeout(r, delay));
      attempt++;
    }
  }

  return { success: false };
}
