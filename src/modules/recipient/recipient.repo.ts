import { db } from '../../infra/db';
import { randomUUID } from 'crypto';
import { RecipientStatus } from './recipient.types';

const TABLE = 'recipients';
const COL_ID = 'id';
const COL_CAMPAIGN_ID = 'campaign_id';
const COL_ICCID = 'iccid';
const COL_VARIABLES = 'variables';
const COL_STATUS = 'status';
const COL_LAST_ERROR = 'last_error';

export interface CsvRecipientRow {
  iccid: string;
  [key: string]: string;
}

export interface RecipientStats {
  total: number;
  queued: number;
  sent: number;
  failed: number;
}

export const RecipientRepo = {
  insertMany(campaignId: string, rows: CsvRecipientRow[]) {
    const stmt = db.prepare(`
      INSERT INTO ${TABLE}
      (${COL_ID}, ${COL_CAMPAIGN_ID}, ${COL_ICCID}, ${COL_VARIABLES}, ${COL_STATUS})
      VALUES (?, ?, ?, ?, 'queued')
    `);

    const recipients: (CsvRecipientRow & { id: string })[] = [];

    for (const row of rows) {
      const id = randomUUID();
      stmt.run(id, campaignId, row.iccid, JSON.stringify(row));
      recipients.push({ id, ...row });
    }

    return recipients;
  },

  markSent(id: string) {
    db.prepare(`UPDATE ${TABLE} SET ${COL_STATUS} = 'sent' WHERE ${COL_ID} = ?`).run(id);
  },

  markFailed(id: string, error: string) {
    db.prepare(`
      UPDATE ${TABLE} SET ${COL_STATUS} = 'failed', ${COL_LAST_ERROR} = ? WHERE ${COL_ID} = ?
    `).run(error, id);
  },

  getStats(campaignId: string): RecipientStats | undefined {
    return db.prepare(`
      SELECT
        COUNT(*) as total,
        SUM(${COL_STATUS} = '${RecipientStatus.QUEUED}') as ${RecipientStatus.QUEUED},
        SUM(${COL_STATUS} = '${RecipientStatus.SENT}') as ${RecipientStatus.SENT},
        SUM(${COL_STATUS} = '${RecipientStatus.FAILED}') as ${RecipientStatus.FAILED}
      FROM ${TABLE} WHERE ${COL_CAMPAIGN_ID} = ?
    `).get(campaignId) as RecipientStats | undefined;
  },
};
