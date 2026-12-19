import { Router } from 'express';
import { createFeature, deleteFeature, listFeatures } from '../controllers/featureController.js';

const router = Router();

router.get('/', listFeatures);
router.post('/', createFeature);
router.delete('/:id', deleteFeature);

export default router;
