import { Router } from 'express';
import { getDashboardSummary, triggerDemoSeed } from '../controllers/dashboardController.js';

const router = Router();

router.get('/', getDashboardSummary);
router.post('/seed', triggerDemoSeed);

export default router;
