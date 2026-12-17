const mongoose = require('mongoose');
const { initModels } = require('../../../database/models');

const models = initModels(mongoose);

module.exports = models;
