const express = require('express');
const router = express.Router();
const db = require('../db');

// Récupérer TVA + valeur du point
async function getSettings() {
    const res = await db.query("SELECT * FROM settings ORDER BY id LIMIT 1");
    return res.rows[0];
}

// 1️⃣ Lister les prix d'un article + prestation
router.get('/:article_prestation_id', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT 
                ap.id,
                ap.prix_ttc,
                ap.prix_ht,
                ap.cleanway_points,
                s.id AS store_id,
                s.nom AS store_nom,
                s.code AS store_code,
                cc.id AS client_category_id,
                cc.nom AS category_nom,
                pg.id AS pricing_group_id,
                pg.nom AS pricing_group_nom
            FROM article_prix ap
            LEFT JOIN stores s ON s.id = ap.store_id
            LEFT JOIN client_categories cc ON cc.id = ap.client_category_id
            LEFT JOIN pricing_groups pg ON pg.id = ap.pricing_group_id
            WHERE ap.article_prestation_id = $1
            ORDER BY ap.id DESC
        `, [req.params.article_prestation_id]);

        res.json(result.rows);

    } catch (err) {
        console.error("Erreur GET /article-prix/:article_prestation_id :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

// 2️⃣ Créer ou mettre à jour un tarif
router.post('/', async (req, res) => {
    try {
        const {
            article_prestation_id,
            store_id,
            client_category_id,
            pricing_group_id,    // 👈 NOUVEAU
            prix_ttc,
            prix_ht,
            cleanway_points
        } = req.body;

        if (!article_prestation_id) {
            return res.status(400).json({ error: "article_prestation_id obligatoire" });
        }

        const settings = await getSettings();
        const tva = Number(settings.tva || 20);
        const pointValue = Number(settings.cleanway_point_value || 0.26);

        let ttc = prix_ttc ? Number(prix_ttc) : null;
        let ht = prix_ht ? Number(prix_ht) : null;
        let pts = cleanway_points ? Number(cleanway_points) : null;

        const valuesProvided = [ttc !== null, ht !== null, pts !== null].filter(v => v).length;

        // Si UNE seule valeur fournie, on calcule les autres
        if (valuesProvided === 1) {
            if (ttc !== null) {
                ht = ttc / (1 + tva / 100);
                pts = ttc / pointValue;
            } else if (ht !== null) {
                ttc = ht * (1 + tva / 100);
                pts = ttc / pointValue;
            } else if (pts !== null) {
                ttc = pts * pointValue;
                ht = ttc / (1 + tva / 100);
            }
        }

        // 🔍 Vérifier si un tarif existe déjà pour cette combinaison
        const check = await db.query(`
            SELECT id FROM article_prix
            WHERE article_prestation_id = $1
              AND pricing_group_id IS NOT DISTINCT FROM $2
              AND store_id IS NOT DISTINCT FROM $3
              AND client_category_id IS NOT DISTINCT FROM $4
        `, [
            article_prestation_id,
            pricing_group_id || null,
            store_id || null,
            client_category_id || null
        ]);

        let result;

        if (check.rows.length > 0) {
            // 🔁 Mise à jour
            const existingId = check.rows[0].id;
            result = await db.query(`
                UPDATE article_prix
                SET prix_ttc = $1,
                    prix_ht = $2,
                    cleanway_points = $3
                WHERE id = $4
                RETURNING *
            `, [ttc, ht, pts, existingId]);
        } else {
            // ➕ Insertion
            result = await db.query(`
                INSERT INTO article_prix
                (article_prestation_id, pricing_group_id, store_id, client_category_id, prix_ttc, prix_ht, cleanway_points)
                VALUES ($1, $2, $3, $4, $5, $6, $7)
                RETURNING *
            `, [
                article_prestation_id,
                pricing_group_id || null,
                store_id || null,
                client_category_id || null,
                ttc,
                ht,
                pts
            ]);
        }

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur POST /article-prix :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

module.exports = router;


