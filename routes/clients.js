const express = require('express');
const router = express.Router();
const db = require('../db');

// IDs en mémoire
let ID_PARTICULIER = null;
let ID_CLEANWAY = null;

// Charger les ID des catégories client au démarrage
(async () => {
    try {
        const res = await db.query("SELECT id, nom FROM client_categories");
        res.rows.forEach(r => {
            const nom = r.nom.toLowerCase();
            if (nom === "particulier") ID_PARTICULIER = r.id;
            if (nom === "cleanway") ID_CLEANWAY = r.id;
        });
        console.log("→ Catégorie PART:", ID_PARTICULIER, "CLEANWAY:", ID_CLEANWAY);
    } catch (err) {
        console.error("Erreur chargement catégories client :", err);
    }
})();

/* ---------------------------------------------------------
   1️⃣ CRÉATION CLIENT
--------------------------------------------------------- */
router.post('/', async (req, res) => {
    try {
        let {
            prenom,
            nom,
            telephone,
            email,
            adresse,
            store_id,
            category_id,
            pricing_group_id // maintenant manuel si fourni !
        } = req.body;

        if (!prenom || !nom || !store_id) {
            return res.status(400).json({ error: "Champs obligatoires : prenom, nom, store_id" });
        }

        // Vérifier le magasin
        const storeRes = await db.query(
            "SELECT pricing_group_id FROM stores WHERE id = $1",
            [store_id]
        );

        if (storeRes.rows.length === 0) {
            return res.status(400).json({ error: "Magasin introuvable" });
        }

        const storeGroupId = storeRes.rows[0].pricing_group_id;

        // 1️⃣ Catégorie par défaut = PARTICULIER
        if (!category_id) {
            category_id = ID_PARTICULIER;
        }

        /* ----------------------------------------------
           2️⃣ NOUVEAU COMPORTEMENT : groupe tarifaire manuel
           → Si pricing_group_id est fourni : ON LE GARDE
           → Sinon : ancienne logique auto
        ------------------------------------------------*/
        if (!pricing_group_id) {
            if (category_id === ID_CLEANWAY) {
                const cleanwayGroup = await db.query(
                    "SELECT id FROM pricing_groups WHERE nom ILIKE 'cleanway' LIMIT 1"
                );

                if (cleanwayGroup.rows.length === 0) {
                    return res.status(500).json({ error: "Groupe tarifaire CleanWay manquant" });
                }

                pricing_group_id = cleanwayGroup.rows[0].id;

            } else {
                pricing_group_id = storeGroupId;
            }
        }

        const result = await db.query(`
            INSERT INTO clients 
            (prenom, nom, telephone, email, adresse, store_id, category_id, pricing_group_id)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
            RETURNING *
        `, [
            prenom,
            nom,
            telephone || null,
            email || null,
            adresse || null,
            store_id,
            category_id,
            pricing_group_id
        ]);

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur POST /clients :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

/* ---------------------------------------------------------
   2️⃣ LISTER CLIENTS
--------------------------------------------------------- */
router.get('/', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT 
                c.*,
                s.nom AS store_nom,
                s.code AS store_code,
                cc.nom AS category_nom,
                pg.nom AS pricing_group_nom
            FROM clients c
            LEFT JOIN stores s ON s.id = c.store_id
            LEFT JOIN client_categories cc ON cc.id = c.category_id
            LEFT JOIN pricing_groups pg ON pg.id = c.pricing_group_id
            ORDER BY c.id DESC
        `);

        res.json(result.rows);

    } catch (err) {
        console.error("Erreur GET /clients :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

/* ---------------------------------------------------------
   3️⃣ MODIFIER CLIENT
--------------------------------------------------------- */
router.put('/:id', async (req, res) => {
    try {
        const {
            prenom,
            nom,
            telephone,
            email,
            adresse,
            store_id,
            category_id,
            pricing_group_id // maintenant manuel !
        } = req.body;

        const result = await db.query(`
            UPDATE clients SET
                prenom = $1,
                nom = $2,
                telephone = $3,
                email = $4,
                adresse = $5,
                store_id = $6,
                category_id = $7,
                pricing_group_id = $8
            WHERE id = $9
            RETURNING *
        `, [
            prenom,
            nom,
            telephone || null,
            email || null,
            adresse || null,
            store_id || null,
            category_id || null,
            pricing_group_id || null,
            req.params.id
        ]);

        if (result.rows.length === 0) {
            return res.status(404).json({ error: "Client introuvable" });
        }

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur PUT /clients/:id :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

/* ---------------------------------------------------------
   4️⃣ SUPPRIMER CLIENT
--------------------------------------------------------- */
router.delete('/:id', async (req, res) => {
    try {
        await db.query("DELETE FROM clients WHERE id = $1", [req.params.id]);
        res.json({ message: "Client supprimé" });

    } catch (err) {
        console.error("Erreur DELETE /clients :", err);
        res.status(500).json({ error: "Erreur interne serveur" });
    }
});

module.exports = router;
