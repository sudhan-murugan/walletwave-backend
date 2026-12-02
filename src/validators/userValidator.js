const { query } = require('express-validator');
const { emailRule, nameRule } = require('./common');

const searchRules = [emailRule('email', query)];
const updateMeRules = [nameRule()];

module.exports = { searchRules, updateMeRules };
