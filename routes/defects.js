const express = require('express');
const router = express.Router();
const client = require('../db');

// ➤ API : Lister les défauts
router.get('/', async (req, res) => {
    try {
        const result = await client.query("SELECT * FROM defects ORDER BY id");
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ➤ API : Ajouter un défaut
router.post('/', async (req, res) => {
    const { name, description } = req.body;

    if (!name) return res.status(400).json({ error: "name is required" });

    try {
        const result = await client.query(
            "INSERT INTO defects (name, description) VALUES ($1, $2) RETURNING *",
            [name, description]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ➤ API : Associer un défaut à une pièce
router.post('/assign', async (req, res) => {
    const { pressing_order_item_id, defect_id, notes } = req.body;

    try {
        const result = await client.query(
            "INSERT INTO pressing_item_defects (pressing_order_item_id, defect_id, notes) VALUES ($1, $2, $3) RETURNING *",
            [pressing_order_item_id, defect_id, notes]
        );
        res.json(result.rows[0]);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// ➤ API : Récupérer les défauts d’une pièce
router.get('/item/:item_id', async (req, res) => {
    const itemId = req.params.item_id;

    try {
        const result = await client.query(
            `SELECT d.name, d.description, pid.notes
             FROM pressing_item_defects pid
             JOIN defects d ON d.id = pid.defect_id
             WHERE pid.pressing_order_item_id = $1`,
            [itemId]
        );
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

module.exports = router;
