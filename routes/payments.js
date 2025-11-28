const express = require('express');
const router = express.Router();
const db = require('../db');

/* Ajouter un paiement */
router.post('/', async (req, res) => {
    try {
        const { ticket_id, montant, mode } = req.body;

        if (!ticket_id || !montant || !mode)
            return res.status(400).json({ error: "ticket_id, montant, mode requis" });

        const result = await db.query(`
            INSERT INTO payments (ticket_id, montant, mode)
            VALUES ($1, $2, $3)
            RETURNING *
        `, [ticket_id, montant, mode]);

        // recalcul total payé
        const totalPayé = await db.query(`
            SELECT SUM(montant) AS somme
            FROM payments
            WHERE ticket_id=$1
        `, [ticket_id]);

        res.json({
            payment: result.rows[0],
            total_paid: totalPayé.rows[0].somme
        });

    } catch (err) {
        console.error("Erreur POST /payments :", err);
        res.status(500).json({ error: err.message });
    }
});

/* Liste des paiements d’un ticket */
router.get('/ticket/:id', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT * FROM payments
            WHERE ticket_id=$1
            ORDER BY id
        `, [req.params.id]);

        res.json(result.rows);

    } catch (err) {
        res.status(500).json({ error: "Erreur interne" });
    }
});

module.exports = router;
