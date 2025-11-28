const express = require('express');
const router = express.Router();
const db = require('../db');

// Récupérer les comptes comptables
router.get('/', async (req, res) => {
    try {
        const r = await db.query(
            "SELECT * FROM accounting_codes WHERE actif = TRUE ORDER BY type, famille"
        );
        res.json(r.rows);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Erreur interne GET accounting-codes" });
    }
});

// Mise à jour des codes comptables
router.put('/', async (req, res) => {
    try {
        const codes = req.body.codes;
        if (!Array.isArray(codes)) {
            return res.status(400).json({ error: "Format incorrect" });
        }
        for (const c of codes) {
            await db.query(
                "UPDATE accounting_codes SET code=$1 WHERE id=$2",
                [c.code, c.id]
            );
        }
        res.json({ message: "OK" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Erreur interne PUT accounting-codes" });
    }
});

module.exports = router;
