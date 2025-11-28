const express = require('express');
const router = express.Router();
const db = require('../db');

// Ajouter un article
router.post('/', async (req, res) => {
    try {
        const {
            nom,
            prix_ttc,
            prix_ht,
            cleanway_points,
            categorie,
            tva
        } = req.body;

        if (!nom) {
            return res.status(400).json({ error: "Le nom est obligatoire" });
        }

        const result = await db.query(
            `INSERT INTO articles
            (nom, prix_ttc, prix_ht, cleanway_points, categorie, tva)
            VALUES ($1,$2,$3,$4,$5,$6)
            RETURNING *`,
            [
                nom,
                prix_ttc || null,
                prix_ht || null,
                cleanway_points || null,
                categorie || null,
                tva || 20
            ]
        );

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur POST /articles :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

// Lister les articles
router.get('/', async (req, res) => {
    try {
        const result = await db.query("SELECT * FROM articles ORDER BY id");
        res.json(result.rows);
    } catch (err) {
        console.error("Erreur GET /articles :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

// Obtenir un article par ID
router.get('/:id', async (req, res) => {
    try {
        const result = await db.query(
            "SELECT * FROM articles WHERE id = $1",
            [req.params.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Article introuvable" });
        }

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur GET /articles/:id :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

// Modifier un article
router.put('/:id', async (req, res) => {
    try {
        const {
            nom,
            prix_ttc,
            prix_ht,
            cleanway_points,
            categorie,
            tva
        } = req.body;

        const result = await db.query(
            `UPDATE articles SET
                nom=$1,
                prix_ttc=$2,
                prix_ht=$3,
                cleanway_points=$4,
                categorie=$5,
                tva=$6
             WHERE id=$7
             RETURNING *`,
            [
                nom,
                prix_ttc,
                prix_ht,
                cleanway_points,
                categorie,
                tva,
                req.params.id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Article introuvable" });
        }

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur PUT /articles/:id :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

// Supprimer un article
router.delete('/:id', async (req, res) => {
    try {
        await db.query("DELETE FROM articles WHERE id = $1", [req.params.id]);
        res.json({ message: "Article supprimé" });
    } catch (err) {
        console.error("Erreur DELETE /articles :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

module.exports = router;

