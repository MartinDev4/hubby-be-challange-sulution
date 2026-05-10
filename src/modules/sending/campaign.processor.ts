import { renderTemplate } from '../../utils/template';
import { sendWithRetry } from './retry';
import { pLimit } from './concurrency';
import { RecipientRepo } from '../recipient/recipient.repo';
import { SmsClient } from '../../infra/sms/sms.client';
import { MAX_CONCURRENT_SENDS } from '../../config';

export interface RecipientRow {
  id: string;
  iccid: string;
  [key: string]: string;
}

export interface CampaignMessage {
  message_template: string;
}

export const processCampaign = async (
  campaign: CampaignMessage,
  recipients: RecipientRow[],
  smsClient: SmsClient
): Promise<void> => {
  const limit = pLimit(MAX_CONCURRENT_SENDS);

  await Promise.all(
    recipients.map((r) =>
      limit(async () => {
        let body: string;
        try {
          body = renderTemplate(campaign.message_template, r);
        } catch (err) {
          console.error(`processCampaign: template render failed for recipient ${r.id}`, err);
          RecipientRepo.markFailed(r.id, err instanceof Error ? err.message : 'Template rendering failed');
          return;
        }

        const result = await sendWithRetry(smsClient, { iccid: r.iccid, body });

        if (result.success) {
          RecipientRepo.markSent(r.id);
        } else {
          RecipientRepo.markFailed(r.id, result.error ?? 'Unknown error');
        }
      })
    )
  );
}
