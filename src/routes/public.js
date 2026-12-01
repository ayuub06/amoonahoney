'use strict';
/* What the shop page reads. No login needed. */
const express = require('express');
const products = require('../services/products');
const settings = require('../repositories/settings');

const router = express.Router();

router.get('/products', async (req, res) => res.json(await products.listForShop()));
router.get('/settings', async (req, res) => res.json(await settings.all()));

module.exports = router;
