import { sendSuccess } from '../../shared/utils/response.js';

export function createAiController({ service }) {
  return {
    async describe(req, res) {
      const description = await service.writeDescription(req.body);

      return sendSuccess(res, { description });
    },
  };
}
