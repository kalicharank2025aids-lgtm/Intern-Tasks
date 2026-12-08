const router = require('express').Router();
const { requireAuth, requireAdmin } = require('../middleware/auth');
const users = require('../controllers/userController');

router.use(requireAuth);
router.get('/', requireAdmin, users.listUsers);
router.get('/:id', users.getUser);
router.patch('/:id', requireAdmin, users.updateUser);
module.exports = router;
