import express from 'express';
import { campaignRouter } from './modules/campaign/campaign.controller';
import { ROUTES } from './config';

export const app = express();

app.use(express.json());

app.use(ROUTES.CAMPAIGNS, campaignRouter);