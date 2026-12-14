import { Router } from 'express';
import { getDashboard } from '../controllers/dashboardController.js';

const router = Router();

// Read-only summary used by the public homepage as well as the admin dashboard.
router.get('/', getDashboard);

export default router;
