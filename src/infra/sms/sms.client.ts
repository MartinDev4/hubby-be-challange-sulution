export enum SmsErrorType {
  TRANSIENT = 'transient',
  PERMANENT = 'permanent',
}

export class SendSmsInput {
  constructor(public iccid: string, public body: string) {}
}

export class SendSmsResponse {
  constructor(public providerMessageId: string) {}
}

export class SmsError extends Error {
  constructor(public type: SmsErrorType, message: string) {
    super(message);
  }
}

export interface SmsClient {
  send(input: SendSmsInput): Promise<SendSmsResponse>;
}