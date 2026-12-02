const { Router } = require('express');
const controller = require('../controllers/transferController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { transferRules } = require('../validators/transferValidator');

const router = Router();

router.post('/', auth, transferRules, validate, controller.createTransfer);

module.exports = router;
