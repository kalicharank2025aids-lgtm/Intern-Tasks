const router = require('express').Router();
const { requireAuth, requireAdmin } = require('../middleware/auth');
const tasks = require('../controllers/taskController');

router.use(requireAuth);
router.post('/', tasks.createTask);
router.get('/', tasks.listTasks);
router.get('/assigned/me', (req, res, next) => { req.query.status = req.query.status; next(); }, tasks.listTasks);
router.get('/:id', tasks.getTask);
router.patch('/:id', tasks.updateTask);
router.delete('/:id', requireAdmin, tasks.deleteTask);
module.exports = router;
