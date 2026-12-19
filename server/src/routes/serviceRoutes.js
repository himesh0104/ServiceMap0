import { Router } from 'express';
import {
  createService,
  deleteService,
  getServiceBlastRadius,
  getServiceById,
  listServices,
  updateService,
} from '../controllers/serviceController.js';

const router = Router();

router.get('/', listServices);
router.post('/', createService);
router.get('/:id', getServiceById);
router.patch('/:id', updateService);
router.delete('/:id', deleteService);
router.get('/:id/impact', getServiceBlastRadius);

export default router;
