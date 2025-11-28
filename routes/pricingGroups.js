// routes/pricingGroups.js
const express = require('express');
const router = express.Router();
const db = require('../db');

// Lister tous les groupes tarifaires
router.get('/', async (req, res) => {
    try {
        const result = await db.query(
            "SELECT id, nom, description FROM pricing_groups ORDER BY nom"
        );
        res.json(result.rows);
    } catch (err) {
        console.error("Erreur GET /pricing-groups :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

module.exports = router;
