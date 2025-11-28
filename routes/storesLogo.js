const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require("fs-extra");
const db = require('../db');

const uploadDir = "./uploads/stores";
fs.ensureDirSync(uploadDir);

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const ext = file.originalname.split('.').pop();
        cb(null, `store_${req.params.id}.${ext}`);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 2 * 1024 * 1024 }, // 2 mb max
    fileFilter: (req, file, cb) => {
        const allowed = ["image/png", "image/jpeg"];
        if (!allowed.includes(file.mimetype))
            return cb(new Error("Format non supporté"));
        cb(null, true);
    }
}).single("logo");

router.post('/:id/logo', (req, res) => {
    upload(req, res, async err => {
        if (err) {
            console.error("Erreur upload logo:", err);
            return res.status(400).json({ error: err.message });
        }
        const storeId = req.params.id;
        const filename = req.file.filename;
        const filePath = `/uploads/stores/${filename}`;

        await db.query(`
            UPDATE stores SET logo_path=$1
            WHERE id=$2
        `, [filePath, storeId]);

        res.json({ message: "Logo mis à jour", logo_path: filePath });
    });
});

module.exports = router;
