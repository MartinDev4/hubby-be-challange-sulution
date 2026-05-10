import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest';
import { sendWithRetry, type SendInput, type SendResult } from '../modules/sending/retry';
import { SmsClient, SmsError, SmsErrorType } from '../infra/sms/sms.client';
import { MAX_RETRIES, RETRY_BASE_DELAY_MS } from '../config';

const INPUT: SendInput = { iccid: '8912340000000000001', body: 'Hello {{name}}' };

describe('sendWithRetry', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('returns success on first attempt', async () => {
    const client: SmsClient = {
      send: async () => ({ providerMessageId: 'msg-1' }),
    };

    const promise = sendWithRetry(client, INPUT);

    await vi.advanceTimersByTimeAsync(0);
    const result = await promise;

    expect(result).toEqual<SendResult>({ success: true });
  });

  test('retries transient errors and eventually succeeds', async () => {
    let calls = 0;

    const client: SmsClient = {
      send: async () => {
        calls++;
        if (calls < 3) throw new SmsError(SmsErrorType.TRANSIENT, 'Network timeout');
        return { providerMessageId: 'msg-recovered' };
      },
    };

    const promise = sendWithRetry(client, INPUT);

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(RETRY_BASE_DELAY_MS);
    await vi.advanceTimersByTimeAsync(RETRY_BASE_DELAY_MS * 2);

    const result = await promise;

    expect(result.success).toBe(true);
    expect(calls).toBe(3);
  });

  test('does NOT retry permanent errors', async () => {
    let calls = 0;

    const client: SmsClient = {
      send: async () => {
        calls++;
        throw new SmsError(SmsErrorType.PERMANENT, 'Invalid ICCID');
      },
    };

    const promise = sendWithRetry(client, INPUT);
    await vi.advanceTimersByTimeAsync(0);
    const result = await promise;

    expect(result.success).toBe(false);
    expect(result.error).toBe('Invalid ICCID');
    expect(calls).toBe(1);
  });

  test('fails after exhausting max retries for transient errors', async () => {
    let calls = 0;

    const client: SmsClient = {
      send: async () => {
        calls++;
        throw new SmsError(SmsErrorType.TRANSIENT, 'Still failing');
      },
    };

    const promise = sendWithRetry(client, INPUT);

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(RETRY_BASE_DELAY_MS);
    await vi.advanceTimersByTimeAsync(RETRY_BASE_DELAY_MS * 2);
    await vi.advanceTimersByTimeAsync(RETRY_BASE_DELAY_MS * 4);

    const result = await promise;

    expect(result.success).toBe(false);
    expect(calls).toBe(MAX_RETRIES + 1);
  });

  test('does not retry non-SmsError exceptions', async () => {
    let calls = 0;

    const client: SmsClient = {
      send: async () => {
        calls++;
        throw new Error('Unexpected crash');
      },
    };

    const promise = sendWithRetry(client, INPUT);
    await vi.advanceTimersByTimeAsync(0);
    const result = await promise;

    expect(result.success).toBe(false);
    expect(result.error).toBe('Unexpected crash');
    expect(calls).toBe(1);
  });

  test('respects custom maxRetries parameter', async () => {
    let calls = 0;

    const client: SmsClient = {
      send: async () => {
        calls++;
        throw new SmsError(SmsErrorType.TRANSIENT, 'Fail');
      },
    };

    const promise = sendWithRetry(client, INPUT, 1);

    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(RETRY_BASE_DELAY_MS);

    const result = await promise;

    expect(result.success).toBe(false);
    expect(calls).toBe(2);
  });
});
