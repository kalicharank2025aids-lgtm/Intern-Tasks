const router = require('express').Router();
const { requireAuth } = require('../middleware/auth');
const reports = require('../controllers/reportController');

router.use(requireAuth);
router.get('/dashboard', reports.dashboard);
router.get('/analytics', reports.analytics);

module.exports = router;
