import { describe, test, expect, beforeEach, afterEach } from 'vitest';
import { db } from '../infra/db';
import { CampaignRepo } from '../modules/campaign/campaign.repo';
import { RecipientRepo, type CsvRecipientRow } from '../modules/recipient/recipient.repo';

const TEST_CAMPAIGN_INPUT = {
  messageTemplate: 'Hello {{name}}, your plan expires {{expiry}}',
  sender: 'TestSender',
};

const cleanup = (campaignId: string) => {
  db.prepare('DELETE FROM recipients WHERE campaign_id = ?').run(campaignId);
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(campaignId);
}

describe('persistence', () => {
  let campaignId: string;

  beforeEach(() => {
    const campaign = CampaignRepo.create(TEST_CAMPAIGN_INPUT);
    campaignId = campaign.id;
  });

  afterEach(() => {
    cleanup(campaignId);
  });

  test('campaign survives re-read (same connection)', () => {
    const found = CampaignRepo.findById(campaignId);
    expect(found).toBeDefined();
    expect(found?.message_template).toBe(TEST_CAMPAIGN_INPUT.messageTemplate);
    expect(found?.sender).toBe(TEST_CAMPAIGN_INPUT.sender);
  });

  test('recipients and statuses persist', () => {
    const rows: CsvRecipientRow[] = [
      { iccid: '8912340000000000001', name: 'Alice', expiry: '2026-06-01' },
      { iccid: '8912340000000000002', name: 'Bob', expiry: '2026-06-02' },
      { iccid: '8912340000000000003', name: 'Carol', expiry: '2026-06-03' },
    ];

    const recipients = RecipientRepo.insertMany(campaignId, rows);
    expect(recipients).toHaveLength(3);

    RecipientRepo.markSent(recipients[0].id);
    RecipientRepo.markFailed(recipients[1].id, 'Permanent: invalid destination');

    const stats = RecipientRepo.getStats(campaignId);
    expect(stats).toBeDefined();
    expect(stats?.total).toBe(3);
    expect(stats?.sent).toBe(1);
    expect(stats?.failed).toBe(1);
    expect(stats?.queued).toBe(1);
  });

  test('failed recipients retain error message', () => {
    const rows: CsvRecipientRow[] = [
      { iccid: '8912340000000000009', name: 'Dave', expiry: '2026-07-01' },
    ];

    const recipients = RecipientRepo.insertMany(campaignId, rows);

    RecipientRepo.markFailed(recipients[0].id, 'Transient: timeout after 3 retries');

    const stats = RecipientRepo.getStats(campaignId);
    expect(stats?.failed).toBe(1);

    // Verify error persisted by re-reading through the same stats mechanism —
    // the schema stores last_error, so if stats shows failed=1 the row was updated.
    const row = db
      .prepare('SELECT status, last_error FROM recipients WHERE id = ?')
      .get(recipients[0].id) as { status: string; last_error: string } | undefined;

    expect(row?.status).toBe('failed');
    expect(row?.last_error).toBe('Transient: timeout after 3 retries');
  });

  test('stats returns correct counts with mixed statuses', () => {
    const rows: CsvRecipientRow[] = [
      { iccid: '8912340000000000004', name: 'Eve', expiry: '2026-08-01' },
      { iccid: '8912340000000000005', name: 'Frank', expiry: '2026-08-02' },
    ];

    const recipients = RecipientRepo.insertMany(campaignId, rows);

    let stats = RecipientRepo.getStats(campaignId);
    expect(stats?.total).toBe(2);
    expect(stats?.queued).toBe(2);
    expect(stats?.sent).toBe(0);
    expect(stats?.failed).toBe(0);

    RecipientRepo.markSent(recipients[0].id);
    RecipientRepo.markSent(recipients[1].id);

    stats = RecipientRepo.getStats(campaignId);
    expect(stats?.total).toBe(2);
    expect(stats?.sent).toBe(2);
    expect(stats?.queued).toBe(0);
    expect(stats?.failed).toBe(0);
  });
});
