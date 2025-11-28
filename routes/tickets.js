const express = require('express');
const router = express.Router();
const db = require('../db');
const crypto = require('crypto');

/* ----------------------------------------------------
   HELPER : Calcul du prix selon article + prestation
---------------------------------------------------- */
async function getPrice(article_id, prestation_id, client_id, store_id) {
    // 1. Client → récup catégorie + groupe tarifaire
    const resClient = await db.query(`
        SELECT pricing_group_id, category_id
        FROM clients WHERE id = $1
    `, [client_id]);

    if (resClient.rows.length === 0)
        throw new Error("Client introuvable");

    const { pricing_group_id, category_id } = resClient.rows[0];

    // 2. Vérifier que l'article propose bien cette prestation
    const resAP = await db.query(`
        SELECT id FROM article_prestations
        WHERE article_id=$1 AND prestation_id=$2
        LIMIT 1
    `, [article_id, prestation_id]);

    if (resAP.rows.length === 0)
        throw new Error("Cet article ne propose pas cette prestation");

    const apID = resAP.rows[0].id;

    // 3. Trouver le tarif le plus spécifique
    const resPrice = await db.query(`
        SELECT prix_ttc, prix_ht, cleanway_points
        FROM article_prix
        WHERE article_prestation_id=$1
          AND (store_id IS NULL OR store_id = $2)
          AND (client_category_id IS NULL OR client_category_id = $3)
          AND pricing_group_id = $4
        ORDER BY store_id DESC NULLS LAST,
                 client_category_id DESC NULLS LAST
        LIMIT 1
    `, [apID, store_id, category_id, pricing_group_id]);

    if (resPrice.rows.length === 0)
        throw new Error("Aucun tarif trouvé pour cet article/prestation");

    return resPrice.rows[0];
}
function computeTicketHash(ticket, previousHash) {
    // On choisit les champs importants pour la traçabilité
    const data =
        `${ticket.id}|` +
        `${ticket.ticket_number}|` +
        `${ticket.total_ht}|` +
        `${ticket.total_ttc}|` +
        `${ticket.total_paye}|` +
        `${ticket.statut}|` +
        `${ticket.client_id}|` +
        `${ticket.store_id}|` +
        `${ticket.created_at?.toISOString?.() || ticket.created_at}|` +
        `${ticket.closed_at?.toISOString?.() || ticket.closed_at}|` +
        `${previousHash || ''}`;

    return crypto
        .createHash('sha256')
        .update(data)
        .digest('hex');
}
/* ----------------------------------------------------
   1. CRÉER UN TICKET
---------------------------------------------------- */
router.post('/', async (req, res) => {
    try {
        const { client_id, store_id, restitution_at } = req.body;

        if (!client_id || !store_id)
            return res.status(400).json({ error: "client_id et store_id obligatoires" });

        const result = await db.query(`
            INSERT INTO tickets (client_id, store_id, restitution_at, statut, total_ttc, total_ht, total_points, total_paye)
            VALUES ($1, $2, $3, 'en_cours', 0, 0, 0, 0)
            RETURNING *
        `, [client_id, store_id, restitution_at || null]);

        res.json(result.rows[0]);

    } catch (err) {
        console.error("Erreur POST /tickets :", err);
        res.status(500).json({ error: err.message });
    }
});

/* ----------------------------------------------------
   2. AJOUTER UNE LIGNE AU TICKET
---------------------------------------------------- */
router.post('/:id/lines', async (req, res) => {
    try {
        const ticket_id = req.params.id;
        const { article_id, prestation_id, quantite } = req.body;

        if (!article_id || !prestation_id)
            return res.status(400).json({ error: "article_id & prestation_id requis" });

        const rTicket = await db.query("SELECT client_id, store_id FROM tickets WHERE id=$1", [ticket_id]);
        if (rTicket.rows.length === 0)
            return res.status(404).json({ error: "Ticket introuvable" });

        const { client_id, store_id } = rTicket.rows[0];

        // Calcul du prix
        const prix = await getPrice(article_id, prestation_id, client_id, store_id);

        // Insertion ligne
        const rLine = await db.query(`
            INSERT INTO ticket_lines
            (ticket_id, article_id, prestation_id, prix_ttc, prix_ht, quantite, cleanway_points)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *
        `, [
            ticket_id,
            article_id,
            prestation_id,
            prix.prix_ttc,
            prix.prix_ht,
            quantite || 1,
            prix.cleanway_points
        ]);

        // Mise à jour totals du ticket
        await db.query(`
            UPDATE tickets SET
                total_ttc = (SELECT SUM(prix_ttc * quantite) FROM ticket_lines WHERE ticket_id=$1),
                total_ht  = (SELECT SUM(prix_ht  * quantite) FROM ticket_lines WHERE ticket_id=$1),
                total_points = (SELECT SUM(cleanway_points * quantite) FROM ticket_lines WHERE ticket_id=$1)
            WHERE id=$1
        `, [ticket_id]);

        res.json(rLine.rows[0]);

    } catch (err) {
        console.error("Erreur ajout ligne ticket :", err);
        res.status(500).json({ error: err.message });
    }
});

/* ----------------------------------------------------
   3. LISTER LES TICKETS
---------------------------------------------------- */
router.get('/', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT t.*, c.nom AS client_nom, c.prenom AS client_prenom,
                   s.nom AS store_nom
            FROM tickets t
            LEFT JOIN clients c ON c.id = t.client_id
            LEFT JOIN stores s ON s.id = t.store_id
            ORDER BY t.id DESC
        `);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: "Erreur interne" });
    }
});

/* ----------------------------------------------------
   4. LIGNES D'UN TICKET
---------------------------------------------------- */
router.get('/:id/lines', async (req, res) => {
    try {
        const result = await db.query(`
            SELECT tl.*, a.nom AS article_nom, p.nom AS prestation_nom
            FROM ticket_lines tl
            LEFT JOIN articles a ON a.id = tl.article_id
            LEFT JOIN prestations p ON p.id = tl.prestation_id
            WHERE ticket_id=$1
            ORDER BY tl.id
        `, [req.params.id]);
        res.json(result.rows);
    } catch (err) {
        res.status(500).json({ error: "Erreur interne" });
    }
});

/* ----------------------------------------------------
   5. CHANGEMENT DE STATUT
---------------------------------------------------- */
router.put('/:id/statut', async (req, res) => {
    try {
        const allowed = ['en_cours', 'pret', 'restitue', 'annule'];
        const { statut } = req.body;

        if (!allowed.includes(statut))
            return res.status(400).json({ error: "Statut invalide" });

        const r = await db.query(`
            UPDATE tickets SET statut=$1
            WHERE id=$2
            RETURNING *
        `, [statut, req.params.id]);

        if (r.rows.length === 0)
            return res.status(404).json({ error: "Ticket introuvable" });

        res.json(r.rows[0]);

    } catch (err) {
        res.status(500).json({ error: "Erreur interne" });
    }
});

/* ----------------------------------------------------
   6. SCAN PRÉPARATION
---------------------------------------------------- */
router.post('/scan-preparation', async (req, res) => {
    try {
        const { ticket_id, barcode } = req.body;
        const id = ticket_id || barcode;

        const r = await db.query("SELECT * FROM tickets WHERE id=$1", [id]);
        if (r.rows.length === 0)
            return res.status(404).json({ error: "Ticket introuvable" });

        const ticket = r.rows[0];

        if (ticket.statut !== 'en_cours')
            return res.status(400).json({ error: "Ticket déjà préparé ou invalide" });

        // Passer en PRÊT
        await db.query(`UPDATE tickets SET statut='pret' WHERE id=$1`, [ticket.id]);

        // Convoyeur ?
        const rStore = await db.query("SELECT has_conveyor FROM stores WHERE id=$1", [ticket.store_id]);
        const hasConv = rStore.rows[0]?.has_conveyor;

        let assignedSlot = null;

        if (hasConv) {
            // Case libre
            const rSlot = await db.query(`
                SELECT * FROM conveyor_slots
                WHERE store_id=$1 AND status='libre'
                ORDER BY slot_number
                LIMIT 1
            `, [ticket.store_id]);

            if (rSlot.rows.length === 0)
                return res.status(500).json({ error: "Aucune case libre sur le convoyeur" });

            assignedSlot = rSlot.rows[0];

            await db.query(`
                UPDATE conveyor_slots
                SET status='occupe', ticket_id=$1
                WHERE id=$2
            `, [ticket.id, assignedSlot.id]);
        }

        res.json({
            message: "Ticket passé en PRÊT",
            ticket_id: ticket.id,
            convoyeur_slot: assignedSlot
        });

    } catch (err) {
        console.error("Erreur scan préparation :", err);
        res.status(500).json({ error: "Erreur interne" });
    }
});

/* ----------------------------------------------------
   7. SCAN RESTITUTION
---------------------------------------------------- */
router.post('/scan-restitution', async (req, res) => {
    try {
        const { ticket_id, barcode } = req.body;
        const id = ticket_id || barcode;

        const r = await db.query("SELECT * FROM tickets WHERE id=$1", [id]);
        if (r.rows.length === 0)
            return res.status(404).json({ error: "Ticket introuvable" });

        const ticket = r.rows[0];

        if (ticket.statut !== 'pret')
            return res.status(400).json({ error: "Ticket non prêt ou déjà restitué" });

        // Passer en RESTITUE
        await db.query(`UPDATE tickets SET statut='restitue' WHERE id=$1`, [ticket.id]);

        // Libération convoyeur
        const rSlot = await db.query(`
            UPDATE conveyor_slots
            SET status='libre', ticket_id=NULL
            WHERE ticket_id=$1
            RETURNING *
        `, [ticket.id]);

        res.json({
            message: "Ticket restitué",
            ticket_id: ticket.id,
            convoyeur_libere: rSlot.rows[0] || null
        });

    } catch (err) {
        console.error("Erreur scan restitution :", err);
        res.status(500).json({ error: "Erreur interne" });
    }
});

/* ----------------------------------------------------
   8. AJOUT PAIEMENT + CLÔTURE NF525
---------------------------------------------------- */
router.post('/:id/payments', async (req, res) => {
    const client = await db.connect(); // pour faire une mini-transaction
    try {
        const ticket_id = req.params.id;
        const { montant, type_paiement, details, terminal_id } = req.body;

        if (!montant || montant <= 0)
            return res.status(400).json({ error: "Montant invalide" });

        await client.query('BEGIN');

        const rTicket = await client.query("SELECT * FROM tickets WHERE id=$1 FOR UPDATE", [ticket_id]);
        if (rTicket.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ error: "Ticket introuvable" });
        }

        let ticket = rTicket.rows[0];

        // 1️⃣ Insérer le paiement
        const rPay = await client.query(`
            INSERT INTO ticket_payments (ticket_id, montant, type_paiement, details)
            VALUES ($1, $2, $3, $4)
            RETURNING *
        `, [
            ticket_id,
            montant,
            type_paiement,
            details ? JSON.stringify(details) : null
        ]);

        // 2️⃣ Mettre à jour total_paye
        const new_total = Number(ticket.total_paye || 0) + Number(montant);

        await client.query(`
            UPDATE tickets
            SET total_paye = $1
            WHERE id = $2
        `, [new_total, ticket_id]);

        // 3️⃣ Recharger le ticket pour avoir les derniers totaux
        const rTicket2 = await client.query("SELECT * FROM tickets WHERE id=$1", [ticket_id]);
        ticket = rTicket2.rows[0];

        let updatedStatus = ticket.statut;
        let hash = ticket.hash;
        let previousHash = ticket.previous_hash;
        let closedAt = ticket.closed_at;

        // 4️⃣ Si le ticket est payé → on le clôture + on génère le hash NF525
        if (new_total >= Number(ticket.total_ttc || 0)) {
            updatedStatus = 'restitue'; // ou 'paye' + restitution à part, à toi de voir
            closedAt = new Date();

            // Récupérer le hash du dernier ticket clôturé (par ordre de ticket_number)
            const rPrev = await client.query(`
                SELECT hash
                FROM tickets
                WHERE hash IS NOT NULL
                ORDER BY ticket_number DESC
                LIMIT 1
            `);

            previousHash = rPrev.rows.length ? rPrev.rows[0].hash : null;

            // Calcul du hash actuel
            const ticketForHash = {
                ...ticket,
                total_paye: new_total,
                statut: updatedStatus,
                closed_at: closedAt
            };

            hash = computeTicketHash(ticketForHash, previousHash);

            await client.query(`
                UPDATE tickets
                SET statut = $1,
                    closed_at = $2,
                    previous_hash = $3,
                    hash = $4,
                    terminal_id = COALESCE($5, terminal_id),
                    is_synced = FALSE -- en attente de synchro centrale si tu as un serveur central
                WHERE id = $6
            `, [
                updatedStatus,
                closedAt,
                previousHash,
                hash,
                terminal_id || null,
                ticket_id
            ]);

            // libérer convoyeur au moment de la clôture
            await client.query(`
                UPDATE conveyor_slots
                SET status='libre', ticket_id=NULL
                WHERE ticket_id=$1
            `, [ticket_id]);
        }

        await client.query('COMMIT');

        res.json({
            message: "Paiement enregistré",
            paiement: rPay.rows[0],
            total_paye: new_total,
            reste_a_payer: Number(ticket.total_ttc || 0) - new_total,
            statut_ticket: updatedStatus,
            hash,
            previous_hash: previousHash,
            closed_at: closedAt
        });

    } catch (err) {
        await client.query('ROLLBACK');
        console.error("Erreur paiement ticket :", err);
        res.status(500).json({ error: "Erreur interne" });
    } finally {
        client.release();
    }
});

/* ----------------------------------------------------
   9. LISTE DES PAIEMENTS D'UN TICKET
---------------------------------------------------- */
router.get('/:id/payments', async (req, res) => {
    try {
        const r = await db.query(`
            SELECT * FROM ticket_payments
            WHERE ticket_id=$1
            ORDER BY id
        `, [req.params.id]);
        res.json(r.rows);
    } catch (err) {
        res.status(500).json({ error: "Erreur interne" });
    }
});

/* ----------------------------------------------------
   10. DÉTAIL COMPLET D'UN TICKET (pour impression)
---------------------------------------------------- */
router.get('/:id/detail', async (req, res) => {
    try {
        const ticketId = req.params.id;

        const r = await db.query(`
            SELECT 
                t.*,
                c.prenom AS client_prenom,
                c.nom AS client_nom,
                c.telephone AS client_telephone,
                s.nom AS store_nom,
                s.ville AS store_ville,
                s.telephone AS store_telephone,
                -- total articles = somme des quantités
                COALESCE((
                    SELECT SUM(quantite) 
                    FROM ticket_lines 
                    WHERE ticket_id = t.id
                ), 0) AS total_articles
            FROM tickets t
            LEFT JOIN clients c ON c.id = t.client_id
            LEFT JOIN stores s ON s.id = t.store_id
            WHERE t.id = $1
        `, [ticketId]);

        if (r.rows.length === 0) {
            return res.status(404).json({ error: "Ticket introuvable" });
        }

        res.json(r.rows[0]);

    } catch (err) {
        console.error("Erreur GET /tickets/:id/detail :", err);
        res.status(500).json({ error: "Erreur interne" });
    }
});

module.exports = router;

