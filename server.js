// ===============================
//  📦 IMPORTS
// ===============================
const express = require('express');
const cors = require('cors');
const path = require('path');
const app = express();

// ===============================
//  🌍 CORS — CONFIG PROPRE
// ===============================
app.use(cors());
app.use(express.json());

// ===============================
//  🗄️ CONNEXION POSTGRESQL
// ===============================
const client = require('./db');

// ===============================
//  📁 STATIC : Dosser Uploads
// ===============================
// Permet d'afficher les logos magasins dans le front
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ===============================
//  🔌 CHARGEMENT DES ROUTES
//  (avec logs pour vérifier)
// ===============================
console.log("→ Chargement /api/defects");
const defectsRoutes = require('./routes/defects');

console.log("→ Chargement /api/clients");
const clientsRoutes = require('./routes/clients');

console.log("→ Chargement /api/client-categories");
const clientCategoriesRoutes = require('./routes/clientCategories');

console.log("→ Chargement /api/articles");
const articlesRoutes = require('./routes/articles');

console.log("→ Chargement /api/article-categories");
const articleCategoriesRoutes = require('./routes/articleCategories');

console.log("→ Chargement /api/prestations");
const prestationsRoutes = require('./routes/prestations');

console.log("→ Chargement /api/article-prestations");
const articlePrestationsRoutes = require('./routes/articlePrestations');

console.log("→ Chargement /api/settings");
const settingsRoutes = require('./routes/settings');

console.log("→ Chargement /api/stores");
const storesRoutes = require('./routes/stores');

console.log("→ Chargement /api/articlesPrix");
const articlePrixRoutes = require('./routes/articlePrix');

console.log("→ Chargement /api/pricingGroups");
const pricingGroupsRoutes = require('./routes/pricingGroups');

console.log("→ Chargement /api/payments");
const paymentsRoutes = require('./routes/payments');

console.log("→ Chargement /api/tickets");
const ticketsRoutes = require('./routes/tickets');

console.log("→ Chargement /api/accountingCodes");
const accountingCodesRoutes = require('./routes/accountingCodes');

console.log("→ Chargement /api/employees");
const employeesRoutes = require('./routes/employees');

console.log("→ Chargement /api/store-logo");
const storeLogoRoutes = require('./routes/storesLogo'); // 🔥 AJOUT UPLOAD LOGO

// ===============================
//  🛠️ ROUTES API
// ===============================
app.use('/api/defects', defectsRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/client-categories', clientCategoriesRoutes);
app.use('/api/articles', articlesRoutes);
app.use('/api/article-categories', articleCategoriesRoutes);
app.use('/api/prestations', prestationsRoutes);
app.use('/api/article-prestations', articlePrestationsRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/stores', storesRoutes);
app.use('/api/article-prix', articlePrixRoutes);
app.use('/api/pricing-groups', pricingGroupsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/accounting-codes', accountingCodesRoutes);
app.use('/api/employees', employeesRoutes);
app.use('/api/store-logo', storeLogoRoutes); // 🔥 AJOUT UPLOAD LOGO

// ===============================
//  🧪 ROUTE TEST
// ===============================

// Page d'entrée = login salarié
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend', 'login_salarie.html'));
});

// ===============================
//  🚀 LANCEMENT SERVEUR
// ===============================
const PORT = 3000;
app.listen(3000, () => {
    console.log(`🔥 Serveur lancé : http://localhost:${PORT}`);
});


