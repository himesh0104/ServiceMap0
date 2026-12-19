import { Router } from 'express';
import {
  createIncident,
  deleteIncident,
  listIncidents,
  updateIncident,
} from '../controllers/incidentController.js';

const router = Router();

router.get('/', listIncidents);
router.post('/', createIncident);
router.patch('/:id', updateIncident);
router.delete('/:id', deleteIncident);

export default router;
