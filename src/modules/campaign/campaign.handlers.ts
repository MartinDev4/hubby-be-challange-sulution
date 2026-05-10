import { Request, Response } from 'express';
import { CampaignService } from './campaign.service';
import { parseCsvStream } from '../../utils/csv';
import { extractTemplateVars } from '../../utils/template';
import { processCampaign } from '../sending/campaign.processor';
import { fakeSmsClient } from '../../infra/sms/fake-sms.client';
import { BadRequestError, NotFoundError } from '../../utils/errors';
import { RecipientRepo, type CsvRecipientRow } from '../recipient/recipient.repo';
import { Readable } from 'node:stream';
import { REQUIRED_CSV_COLUMN } from '../../config';

export interface CreateCampaignBody {
  messageTemplate: string;
  sender: string;
}

const ERR_MISSING_TEMPLATE = 'Missing or invalid message template';
const ERR_MISSING_SENDER = 'Missing or invalid sender';
const ERR_CSV_REQUIRED = 'CSV file is required';
const ERR_CAMPAIGN_NOT_FOUND = 'Campaign not found';
const ERR_CSV_EMPTY = 'CSV is empty';
const ERR_MISSING_ICCID = `Missing required column: ${REQUIRED_CSV_COLUMN}`;
const ERR_INTERNAL = 'Internal error';

type CampaignParams = { id: string };

export const createCampaignHandler = async (req: Request, res: Response) => {
  const { messageTemplate, sender } = req.body as CreateCampaignBody;

  if (!messageTemplate || typeof messageTemplate !== 'string') {
    return res.status(400).json({ error: ERR_MISSING_TEMPLATE });
  }
  if (!sender || typeof sender !== 'string' || !sender.trim()) {
    return res.status(400).json({ error: ERR_MISSING_SENDER });
  }

  const campaign = CampaignService.createCampaign({ messageTemplate, sender });
  res.json(campaign);
}

export const uploadRecipientsHandler = async (
  req: Request<{ id: string }>,
  res: Response
) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: ERR_CSV_REQUIRED });
    }

    const stream = Readable.from(req.file.buffer);
    const rows = await parseCsvStream(stream);

    const campaign = CampaignService.getCampaign(req.params.id);
    if (!campaign) throw new NotFoundError(ERR_CAMPAIGN_NOT_FOUND);

    const recipientRows = validateCsv(campaign.message_template, rows);
    const recipients = RecipientRepo.insertMany(req.params.id, recipientRows);

    processCampaign(campaign, recipients, fakeSmsClient);

    res.json({ accepted: recipients.length });
  } catch (err: unknown) {
    if (err instanceof BadRequestError) {
      return res.status(400).json({ error: err.message });
    }
    if (err instanceof NotFoundError) {
      return res.status(404).json({ error: err.message });
    }
    console.error(err);
    res.status(500).json({ error: ERR_INTERNAL });
  }
}

export const getCampaignStatusHandler = (req: Request<CampaignParams>, res: Response) => {
  const campaign = CampaignService.getCampaign(req.params.id);
  if (!campaign) {
    return res.status(404).json({ error: ERR_CAMPAIGN_NOT_FOUND });
  }

  const stats = RecipientRepo.getStats(req.params.id);
  res.json(stats);
}

const validateCsv = (
  template: string,
  rows: Record<string, string>[]
): CsvRecipientRow[] => {
  if (!rows.length) {
    throw new BadRequestError(ERR_CSV_EMPTY);
  }

  const vars = extractTemplateVars(template);
  const availableColumns = Object.keys(rows[0]);

  if (!availableColumns.includes(REQUIRED_CSV_COLUMN)) {
    throw new BadRequestError(ERR_MISSING_ICCID);
  }

  for (const v of vars) {
    if (!availableColumns.includes(v)) {
      throw new BadRequestError(`Missing column: ${v}`);
    }
  }

  return rows as CsvRecipientRow[];
}
