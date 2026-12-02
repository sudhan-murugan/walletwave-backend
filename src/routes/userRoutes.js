const { Router } = require('express');
const controller = require('../controllers/userController');
const auth = require('../middleware/auth');
const validate = require('../middleware/validate');
const { searchRules, updateMeRules } = require('../validators/userValidator');

const router = Router();

router.use(auth);

router.get('/search', searchRules, validate, controller.search);
router.put('/me', updateMeRules, validate, controller.updateMe);

module.exports = router;
