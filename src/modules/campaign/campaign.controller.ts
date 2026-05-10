import { Router } from 'express';
import {
  createCampaignHandler,
  uploadRecipientsHandler,
  getCampaignStatusHandler,
} from './campaign.handlers';
import multer from 'multer';
import { UPLOAD_FIELD_NAME, ROUTES } from '../../config';

const upload = multer();
export const campaignRouter = Router();

campaignRouter.post(ROUTES.CAMPAIGNS, createCampaignHandler);
campaignRouter.post(
  ROUTES.RECIPIENTS,
  upload.single(UPLOAD_FIELD_NAME),
  uploadRecipientsHandler
);
campaignRouter.get(ROUTES.GET_CAMPAIGN, getCampaignStatusHandler);
