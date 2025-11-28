const express = require('express');
const router = express.Router();
const db = require('../db');

// Obtenir les paramètres globaux
router.get('/', async (req, res) => {
    try {
        const result = await db.query("SELECT * FROM settings LIMIT 1");
        res.json(result.rows[0]);
    } catch (err) {
        console.error("Erreur GET /settings :", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

// Modifier TVA ou CleanWay et recalcul des prix
router.put('/', async (req, res) => {
    try {
        const { tva, cleanway_point_value } = req.body;

        const update = await db.query(
            `UPDATE settings SET
                tva = COALESCE($1,tva),
                cleanway_point_value = COALESCE($2,cleanway_point_value)
             RETURNING *`,
            [tva, cleanway_point_value]
        );

        const settings = update.rows[0];

        if (tva !== undefined) {
            await db.query(
                `UPDATE article_prestations
                 SET prix_ttc = ROUND(prix_ht * (1 + $1/100), 2),
                     tva = $1
                 WHERE prix_ht IS NOT NULL`,
                [settings.tva]
            );
        }

        if (cleanway_point_value !== undefined) {
            await db.query(
                `UPDATE article_prestations
                 SET prix_ttc = ROUND(cleanway_points * $1, 2),
                     prix_ht = ROUND((cleanway_points * $1)/(1 + tva/100), 2)
                 WHERE cleanway_points IS NOT NULL`,
                [settings.cleanway_point_value]
            );
        }

        res.json(settings);

    } catch (err) {
        console.error("Erreur PUT /settings :", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

module.exports = router;
