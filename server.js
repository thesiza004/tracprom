const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');
const morgan = require('morgan');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;
const LOTS_FILE = path.join(__dirname, 'lots.json');
const MOUVEMENTS_FILE = path.join(__dirname, 'mouvements.json');

// Intégration du module3 (ordres OA/OF)
const ordresRouter = require('./module3');
app.use('/api/ordres', ordresRouter);

// Intégration du module4 (KPI)
const kpiRouter = require('./module4');
app.use('/api/kpi', kpiRouter);

// Middleware
app.use(cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(bodyParser.json());
app.use(morgan('dev'));
app.use(express.static(__dirname));

// Middleware pour parser le JSON et les données urlencoded
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes pour les mouvements
const mouvementsRouter = require('./module2');
app.use('/api/mouvements', mouvementsRouter);

// Initialiser les fichiers JSON si nécessaire
try {
    if (!fs.existsSync(LOTS_FILE)) {
        fs.writeFileSync(LOTS_FILE, JSON.stringify([], null, 2));
        console.log('Fichier lots.json créé');
    }
    if (!fs.existsSync(MOUVEMENTS_FILE)) {
        fs.writeFileSync(MOUVEMENTS_FILE, JSON.stringify([], null, 2));
        console.log('Fichier mouvements.json créé');
    }
} catch (err) {
    console.error('Erreur lors de l\'initialisation des fichiers:', err);
    process.exit(1);
}

// Fonctions utilitaires
function readData(filePath) {
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Erreur de lecture du fichier:', err);
        throw err;
    }
}

function writeData(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error('Erreur d\'écriture dans le fichier:', err);
        throw err;
    }
}

// Validation des données d'un mouvement
function validateMovementData(movement) {
    if (!movement.lotId || typeof movement.lotId !== 'string') {
        return { isValid: false, message: 'ID du lot invalide' };
    }
    if (!movement.quantite || isNaN(movement.quantite) || parseFloat(movement.quantite) <= 0) {
        return { isValid: false, message: 'Quantité invalide' };
    }
    if (!movement.dateMouvement || isNaN(new Date(movement.dateMouvement).getTime())) {
        return { isValid: false, message: 'Date du mouvement invalide' };
    }
    if (!movement.operateur || typeof movement.operateur !== 'string') {
        return { isValid: false, message: 'Opérateur invalide' };
    }
    return { isValid: true };
}

// Routes pour les lots
app.get('/api/lots', (req, res) => {
    try {
        const lots = readData(LOTS_FILE);
        res.json(lots);
    } catch (err) {
        res.status(500).json({ message: 'Erreur lors de la lecture des lots' });
    }
});

app.post('/api/lots', (req, res) => {
    try {
        const lots = readData(LOTS_FILE);
        const newLot = {
            ...req.body,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        if (lots.some(l => l.id === newLot.id)) {
            return res.status(400).json({ message: 'Un lot avec cet ID existe déjà' });
        }
        
        lots.push(newLot);
        writeData(LOTS_FILE, lots);
        res.status(201).json(newLot);
    } catch (err) {
        res.status(500).json({ message: 'Erreur lors de l\'enregistrement du lot' });
    }
});

// Routes pour les mouvements

// Route pour les statistiques des mouvements
app.get('/api/mouvements/stats', (req, res) => {
    try {
        const mouvements = readData(MOUVEMENTS_FILE);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const stats = {
            total: mouvements.length,
            aujourd_hui: mouvements.filter(m => new Date(m.createdAt) >= today).length,
            quantite_totale: mouvements.reduce((sum, m) => sum + parseFloat(m.quantite), 0)
        };

        res.json(stats);
    } catch (err) {
        res.status(500).json({ message: 'Erreur lors du calcul des statistiques' });
    }
});

// Route pour les mouvements d'aujourd'hui
app.get('/api/mouvements/today', (req, res) => {
    try {
        const mouvements = readData(MOUVEMENTS_FILE);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const todayMovements = mouvements.filter(m => new Date(m.createdAt) >= today);
        res.json(todayMovements);
    } catch (err) {
        res.status(500).json({ message: 'Erreur lors de la récupération des mouvements du jour' });
    }
});

// Route pour les alertes de stock bas
app.get('/api/lots/alerts', (req, res) => {
    try {
        const lots = readData(LOTS_FILE);
        const lowStockThreshold = 20; // Seuil d'alerte en kg

        const alerts = lots
            .filter(lot => parseFloat(lot.quantite) < lowStockThreshold)
            .map(lot => ({
                id: lot.id,
                type: lot.type,
                quantite: lot.quantite,
                updatedAt: lot.updatedAt
            }));

        res.json(alerts);
    } catch (err) {
        res.status(500).json({ message: 'Erreur lors de la récupération des alertes' });
    }
});

// Les routes pour les mouvements ont été déplacées vers module2.js

// Démarrer le serveur
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});
