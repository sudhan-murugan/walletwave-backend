const { Router } = require('express');
const controller = require('../controllers/transactionController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { listRules } = require('../validators/transactionValidator');

const router = Router();

router.use(auth);

router.get('/', listRules, validate, controller.list);
router.get('/spending', controller.spending);

module.exports = router;
