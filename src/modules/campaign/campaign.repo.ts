import { db } from '../../infra/db';
import { randomUUID } from 'crypto';

const TABLE = 'campaigns';
const COL_ID = 'id';
const COL_MESSAGE_TEMPLATE = 'message_template';
const COL_SENDER = 'sender';
const COL_CREATED_AT = 'created_at';

export interface CampaignRow {
  id: string;
  message_template: string;
  sender: string;
}

export interface CreateCampaignInput {
  messageTemplate: string;
  sender: string;
}

export const CampaignRepo = {
  create(input: CreateCampaignInput) {
    const id = randomUUID();

    db.prepare(`
      INSERT INTO ${TABLE} (${COL_ID}, ${COL_MESSAGE_TEMPLATE}, ${COL_SENDER}, ${COL_CREATED_AT})
      VALUES (?, ?, ?, datetime('now'))
    `).run(id, input.messageTemplate, input.sender);

    return { id, ...input };
  },

  findById(id: string): CampaignRow | undefined {
    return db.prepare(`SELECT * FROM ${TABLE} WHERE ${COL_ID} = ?`).get(id) as CampaignRow | undefined;
  },
};
