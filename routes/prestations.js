const express = require('express');
const router = express.Router();
const db = require('../db');

// Lister toutes les prestations
router.get('/', async (req, res) => {
    try {
        const result = await db.query("SELECT * FROM prestations ORDER BY id");
        res.json(result.rows);
    } catch (err) {
        console.error("Erreur GET /prestations :", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

// Ajouter une prestation
router.post('/', async (req, res) => {
    try {
        const { nom, is_default, is_suggested } = req.body;

        if (!nom) return res.status(400).json({ error: "Nom obligatoire" });

        const result = await db.query(
            `INSERT INTO prestations (nom, is_default, is_suggested)
             VALUES ($1, $2, $3)
             RETURNING *`,
            [nom, !!is_default, !!is_suggested]
        );

        res.json(result.rows[0]);
    } catch (err) {
        console.error("Erreur POST /prestations :", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

module.exports = router;
