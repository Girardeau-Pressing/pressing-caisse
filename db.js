const { Client } = require('pg');

const client = new Client({
    user: 'postgres',
    host: 'localhost',
    database: 'pressingdb',
    password: 'Niagara',   // Ton mot de passe PostgreSQL
    port: 5432
});

client.connect()
    .then(() => console.log("📡 Connecté à PostgreSQL !"))
    .catch(err => console.error("❌ Erreur connexion PostgreSQL :", err));
client.on('error', err => {
    console.error('❌ Erreur PostgreSQL :', err);
});

client.on('notice', msg => {
    console.log('🔔 Notice PostgreSQL :', msg);
});
const originalQuery = client.query;

client.query = (...args) => {
    console.log("📌 SQL Query :", args[0]);
    console.log("➡️ Params :", args[1]);
    return originalQuery.apply(client, args);
};

module.exports = client;
