const express = require('express');
const router = express.Router();
const db = require('../db');  // ← TRÈS IMPORTANT : connexion à PostgreSQL

// Lister les catégories d'articles
router.get('/', async (req, res) => {
    try {
        const result = await db.query("SELECT * FROM article_categories ORDER BY id");
        res.json(result.rows);
    } catch (err) {
        console.error("Erreur GET /article-categories :", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

// Ajouter une catégorie d'articles
router.post('/', async (req, res) => {
    try {
        const { nom } = req.body;
        if (!nom) return res.status(400).json({ error: "Nom obligatoire" });

        const result = await db.query(
            "INSERT INTO article_categories (nom) VALUES ($1) RETURNING *",
            [nom]
        );

        res.json(result.rows[0]);
    } catch (err) {
        console.error("Erreur POST /article-categories :", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

module.exports = router;
