// ===============================
//  📦 STORES ROUTE (FULL UPDATED)
// ===============================

const express = require('express');
const router = express.Router();
const db = require('../db');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

/* 📂 Emplacement stockage logos */
const uploadPath = path.join(__dirname, '..', 'uploads', 'store_logos');
if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}

const allowedExtensions = [".png", ".jpg", ".jpeg"]; // ❌ Pas de PDF

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadPath),
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `${Date.now()}${ext}`);
    }
});

const upload = multer({
    storage,
    fileFilter: (req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        if (!allowedExtensions.includes(ext))
            return cb(new Error("Format image invalide (PNG, JPG uniquement)"));
        cb(null, true);
    }
});

/* ============================
   GET - Liste magasins
============================ */
router.get('/', async (req, res) => {
    try {
        const result = await db.query(`SELECT * FROM stores ORDER BY id`);
        res.json(result.rows);
    } catch (err) {
        console.error("Erreur GET /stores :", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

/* ============================
   POST - Création magasin
============================ */
router.post('/', async (req, res) => {
    try {
        const {
            code, nom, email, adresse, cp, ville, telephone,
            tva_intracom, siret, pricing_group_id,
            has_conveyor, is_default
        } = req.body;

        if (!code || !nom)
            return res.status(400).json({ error: "Code + Nom obligatoires" });

        if (is_default)
            await db.query(`UPDATE stores SET is_default = FALSE`);

        const result = await db.query(`
            INSERT INTO stores
            (code, nom, email, adresse, cp, ville, telephone,
             tva_intracom, siret, pricing_group_id,
             has_conveyor, is_default)
            VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
            RETURNING *
        `, [
            code, nom, email, adresse, cp, ville, telephone,
            tva_intracom, siret, pricing_group_id || null,
            has_conveyor ?? false, is_default ?? false
        ]);

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur POST /stores :", err);
        res.status(500).json({ error: err.message });
    }
});

/* ============================
   PUT - Mise à jour magasin
============================ */
router.put('/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const {
            code, nom, email, adresse, cp, ville, telephone,
            tva_intracom, siret, pricing_group_id,
            has_conveyor, is_default
        } = req.body;

        if (!code || !nom)
            return res.status(400).json({ error: "Code + Nom obligatoires" });

        if (is_default)
            await db.query(`UPDATE stores SET is_default = FALSE`);

        const result = await db.query(`
            UPDATE stores SET
                code=$1, nom=$2, email=$3, adresse=$4, cp=$5, ville=$6,
                telephone=$7, tva_intracom=$8, siret=$9,
                pricing_group_id=$10, has_conveyor=$11, is_default=$12
            WHERE id=$13
            RETURNING *
        `, [
            code, nom, email, adresse, cp, ville, telephone,
            tva_intracom, siret, pricing_group_id || null,
            has_conveyor ?? false, is_default ?? false, id
        ]);

        if (!result.rows.length)
            return res.status(404).json({ error: "Magasin non trouvé" });

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur PUT /stores :", err);
        res.status(500).json({ error: err.message });
    }
});

/* ============================
   POST upload Logo magasin
============================ */
router.post('/logo/:id', upload.single('logo'), async (req, res) => {
    try {
        const id = req.params.id;

        if (!req.file)
            return res.status(400).json({ error: "Logo requis" });

        const file = req.file.filename;

        const oldLogo = await db.query(`SELECT logo_url FROM stores WHERE id=$1`, [id]);
        const current = oldLogo.rows[0]?.logo_url;
        if (current) {
            const oldPath = path.join(uploadPath, current);
            if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
        }

        await db.query(
            `UPDATE stores SET logo_url=$1 WHERE id=$2`,
            [file, id]
        );

        res.json({ success: true, filename: file });

    } catch (err) {
        console.error("Erreur upload logo /stores/logo :", err);
        res.status(500).json({ error: err.message });
    }
});

/* ============================
   Serve Logo File
============================ */
router.get('/logo/:store_id/:file', (req, res) => {
    const file = req.params.file;
    const logoPath = path.join(uploadPath, file);

    if (!fs.existsSync(logoPath)) {
        console.warn("⚠ Logo introuvable :", file);
        return res.status(404).send('Logo introuvable');
    }

    res.sendFile(logoPath);
});

module.exports = router;

