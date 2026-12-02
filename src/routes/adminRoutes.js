const { Router } = require('express');
const controller = require('../controllers/adminController');
const auth = require('../middleware/auth');
const role = require('../middleware/role');
const validate = require('../middleware/validate');
const { listRules } = require('../validators/transactionValidator');

const router = Router();

// Applies to every route below. Order matters: role() needs req.user from auth.
router.use(auth, role('admin'));

router.get('/users', controller.listUsers);
router.get('/transactions', listRules, validate, controller.listTransactions);

module.exports = router;
