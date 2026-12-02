const { Router } = require('express');
const controller = require('../controllers/walletController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { topupRules } = require('../validators/walletValidator');

const router = Router();

router.use(auth);

router.get('/', controller.getWallet);
router.post('/topup', topupRules, validate, controller.topUp);

module.exports = router;
