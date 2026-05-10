import { SendSmsInput, SendSmsResponse, SmsClient, SmsError, SmsErrorType } from './sms.client';
import { SMS_FAILURE_RATE, SMS_TRANSIENT_RATE, SMS_MAX_DELAY_MS } from '../../config';
import { randomUUID } from 'crypto';

export const fakeSmsClient: SmsClient = {
  async send(input: SendSmsInput) {
    const delay = Math.random() * SMS_MAX_DELAY_MS;
    await new Promise((r) => setTimeout(r, delay));

    const rand = Math.random();

    if (rand < SMS_FAILURE_RATE) {
      const errorType =
        rand < SMS_TRANSIENT_RATE ? SmsErrorType.TRANSIENT : SmsErrorType.PERMANENT;
      throw new SmsError(errorType, 'Simulated SMS provider failure');
    }

    return new SendSmsResponse(randomUUID());
  },
};
