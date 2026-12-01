'use strict';
/* What the shop page reads. No login needed. */
const express = require('express');
const products = require('../services/products');
const settings = require('../repositories/settings');

const router = express.Router();

router.get('/products', (req, res) => res.json(products.listForShop()));
router.get('/settings', (req, res) => res.json(settings.all()));

module.exports = router;
