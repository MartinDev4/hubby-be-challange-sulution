import { CampaignRepo } from './campaign.repo';

export interface CreateCampaignInput {
  messageTemplate: string;
  sender: string;
}

export const CampaignService = {
  createCampaign(input: CreateCampaignInput) {
    return CampaignRepo.create(input);
  },

  getCampaign(id: string) {
    return CampaignRepo.findById(id);
  },
};
