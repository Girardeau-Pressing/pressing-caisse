const express = require('express');
const router = express.Router();
const db = require('../db');

//
// 🟢 1. Lister les prestations associées à un article
//
router.get('/article/:article_id', async (req, res) => {
    try {
        const { article_id } = req.params;

        const result = await db.query(
            `SELECT ap.id,
                    ap.article_id,
                    ap.prestation_id,
                    p.nom AS prestation_nom,
                    ap.is_default,
                    ap.is_suggested
             FROM article_prestations ap
             INNER JOIN prestations p ON p.id = ap.prestation_id
             WHERE ap.article_id = $1
             ORDER BY ap.id`,
            [article_id]
        );

        res.json(result.rows);
    } catch (err) {
        console.error("Erreur GET /article-prestations/article/:id", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});


//
// 🟡 2. Obtenir une prestation d’article par ID
//
router.get('/:id', async (req, res) => {
    try {
        const result = await db.query(
            `SELECT ap.*, p.nom AS prestation_nom
             FROM article_prestations ap
             INNER JOIN prestations p ON p.id = ap.prestation_id
             WHERE ap.id = $1`,
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Association introuvable" });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error("Erreur GET /article-prestations/:id", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});


//
// 🔵 3. Associer une prestation à un article
//
router.post('/', async (req, res) => {
    try {
        const {
            article_id,
            prestation_id,
            is_default,
            is_suggested
        } = req.body;

        if (!article_id || !prestation_id) {
            return res.status(400).json({ error: "article_id et prestation_id obligatoires" });
        }

        const result = await db.query(
            `INSERT INTO article_prestations
             (article_id, prestation_id, is_default, is_suggested)
             VALUES ($1, $2, $3, $4)
             RETURNING *`,
            [article_id, prestation_id, is_default || false, is_suggested || false]
        );

        res.json(result.rows[0]);
    } catch (err) {
        console.error("Erreur POST /article-prestations", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});


//
// 🟠 4. Modifier une prestation associée
//
router.put('/:id', async (req, res) => {
    try {
        const {
            is_default,
            is_suggested
        } = req.body;

        const result = await db.query(
            `UPDATE article_prestations
             SET is_default = $1,
                 is_suggested = $2
             WHERE id = $3
             RETURNING *`,
            [is_default, is_suggested, req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Association introuvable" });
        }

        res.json(result.rows[0]);
    } catch (err) {
        console.error("Erreur PUT /article-prestations/:id", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});


//
// 🔴 5. Supprimer une prestation associée
//
router.delete('/:id', async (req, res) => {
    try {
        await db.query("DELETE FROM article_prestations WHERE id = $1", [
            req.params.id
        ]);

        res.json({ message: "Association supprimée" });
    } catch (err) {
        console.error("Erreur DELETE /article-prestations/:id", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

module.exports = router;

