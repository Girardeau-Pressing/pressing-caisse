const express = require('express');
const router = express.Router();
const db = require('../db');

/* 🔹 GET - liste salariés + affectations magasins */
router.get('/', async (req, res) => {
    try {
        const employees = await db.query(`
            SELECT *
            FROM employees
            ORDER BY actif DESC, prenom ASC
        `);

        const links = await db.query(`SELECT * FROM employee_stores`);

        const mapped = employees.rows.map(e => ({
            ...e,
            stores: links.rows
                .filter(l => l.employee_id === e.id)
                .map(l => l.store_id)
        }));

        res.json(mapped);

    } catch (err) {
        console.error("GET /employees", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

/* 🔹 POST - création salarié */
router.post('/', async (req, res) => {
    try {
        const { prenom, nom, actif, stores } = req.body;

        if (!prenom || !nom)
            return res.status(400).json({ error: "prenom et nom obligatoires" });

        const emp = await db.query(
            `INSERT INTO employees (prenom, nom, actif)
             VALUES ($1,$2,$3)
             RETURNING *`,
            [prenom, nom, actif ?? true]
        );

        const id = emp.rows[0].id;

        if (Array.isArray(stores)) {
            for (const store_id of stores) {
                await db.query(
                    `INSERT INTO employee_stores (employee_id, store_id)
                     VALUES ($1,$2)`,
                    [id, store_id]
                );
            }
        }

        res.json(await getFullEmployee(id));

    } catch (err) {
        console.error("POST /employees", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

/* 🔹 PUT - mise à jour salarié */
router.put('/:id', async (req, res) => {
    try {
        const id = req.params.id;
        const { prenom, nom, actif, stores } = req.body;

        await db.query(
            `UPDATE employees
             SET prenom=$1, nom=$2, actif=$3
             WHERE id=$4`,
            [prenom, nom, actif, id]
        );

        await db.query(`DELETE FROM employee_stores WHERE employee_id=$1`, [id]);

        if (Array.isArray(stores)) {
            for (const store_id of stores) {
                await db.query(
                    `INSERT INTO employee_stores (employee_id, store_id)
                     VALUES ($1,$2)`,
                    [id, store_id]
                );
            }
        }

        res.json(await getFullEmployee(id));

    } catch (err) {
        console.error("PUT /employees/:id", err);
        res.status(500).json({ error: "Erreur serveur" });
    }
});

/* 🎯 Helper pour GET unique salarié */
async function getFullEmployee(id) {
    const emp = await db.query(
        "SELECT * FROM employees WHERE id=$1",
        [id]
    );
    const links = await db.query(
        "SELECT store_id FROM employee_stores WHERE employee_id=$1",
        [id]
    );
    return {
        ...emp.rows[0],
        stores: links.rows.map(r => r.store_id)
    };
}
/* 🔹 DELETE - suppression salarié */
router.delete('/:id', async (req, res) => {
    try {
        const id = req.params.id;

        // Vérifier si salarié lié à un ticket
        const checkTickets = await db.query(
            `SELECT COUNT(*) FROM tickets WHERE employee_id=$1`,
            [id]
        );

        if (Number(checkTickets.rows[0].count) > 0) {
            return res.status(400).json({
                error: "Ce salarié est associé à des tickets et ne peut pas être supprimé."
            });
        }

        // Suppression dans employee_stores
        await db.query(`DELETE FROM employee_stores WHERE employee_id=$1`, [id]);

        // Suppression salarié
        const result = await db.query(
            `DELETE FROM employees WHERE id=$1 RETURNING *`,
            [id]
        );

        if (result.rows.length === 0)
            return res.status(404).json({ error: "Salarié introuvable" });

        res.json({ success: true });

    } catch (err) {
        console.error("DELETE /employees :", err);
        res.status(500).json({ error: "Erreur serveur suppression salarié" });
    }
});

module.exports = router;
