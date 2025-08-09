const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();
const MOUVEMENTS_FILE = path.join(__dirname, 'mouvements.json');
const LOTS_FILE = path.join(__dirname, 'lots.json');

// Middleware
router.use(express.json());

// Initialisation des fichiers
try {
    if (!fs.existsSync(MOUVEMENTS_FILE)) {
        fs.writeFileSync(MOUVEMENTS_FILE, JSON.stringify([], null, 2));
        console.log('Fichier mouvements.json créé');
    }
    if (!fs.existsSync(LOTS_FILE)) {
        fs.writeFileSync(LOTS_FILE, JSON.stringify([], null, 2));
        console.log('Fichier lots.json créé');
    }
} catch (err) {
    console.error('Erreur lors de l\'initialisation des fichiers:', err);
}

// Fonctions utilitaires
function readData(filePath) {
    try {
        const data = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Erreur de lecture du fichier:', err);
        return [];
    }
}

function writeData(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error('Erreur d\'écriture dans le fichier:', err);
        return false;
    }
}

// Routes
router.get('/', (req, res) => {
    try {
        const mouvements = readData(MOUVEMENTS_FILE);
        if (!Array.isArray(mouvements)) {
            console.error('Le contenu de mouvements.json n\'est pas un tableau:', mouvements);
            return res.status(500).json({ message: 'Le fichier mouvements.json est corrompu ou mal formé.' });
        }
        console.log('Lecture des mouvements réussie. Nombre de mouvements:', mouvements.length);
        res.json(mouvements);
    } catch (err) {
        console.error('Erreur GET /api/mouvements:', err);
        res.status(500).json({ message: 'Erreur lors de la lecture des mouvements', details: err.message });
    }
});

router.post('/', (req, res) => {
    try {
        console.log('POST /api/mouvements - Body:', req.body);

        // Vérification des données requises
        const { lotId, quantite, dateMouvement, operateur } = req.body;
        if (!lotId || !quantite || !dateMouvement || !operateur) {
            return res.status(400).json({ message: 'Données manquantes' });
        }

        // Vérification du lot
        const lots = readData(LOTS_FILE);
        const lotIndex = lots.findIndex(l => l.id === lotId);
        if (lotIndex === -1) {
            return res.status(400).json({ message: 'Lot non trouvé' });
        }

        // Vérification du stock
        const lot = lots[lotIndex];
        const qteRequise = parseFloat(quantite);
        const stockDispo = parseFloat(lot.quantite);
        if (qteRequise > stockDispo) {
            return res.status(400).json({ 
                message: `Stock insuffisant (disponible: ${stockDispo}, demandé: ${qteRequise})` 
            });
        }

        // Création du mouvement
        const newMouvement = {
            id: uuidv4(),
            lotId,
            quantite: qteRequise,
            dateMouvement,
            operateur,
            destination: req.body.destination || '',
            commentaires: req.body.commentaires || '',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        // Mise à jour du stock
        lot.quantite = (stockDispo - qteRequise).toString();
        lot.updatedAt = new Date().toISOString();
        lots[lotIndex] = lot;

        // Sauvegarde des modifications
        const mouvements = readData(MOUVEMENTS_FILE);
        mouvements.push(newMouvement);

        if (!writeData(LOTS_FILE, lots)) {
            throw new Error('Erreur lors de la mise à jour du lot');
        }
        if (!writeData(MOUVEMENTS_FILE, mouvements)) {
            throw new Error('Erreur lors de l\'enregistrement du mouvement');
        }

        console.log('Mouvement enregistré:', newMouvement);
        res.status(201).json(newMouvement);
    } catch (err) {
        console.error('Erreur POST /api/mouvements:', err);
        res.status(500).json({ message: 'Erreur lors de l\'enregistrement du mouvement' });
    }
});

router.get('/today', (req, res) => {
    try {
        const mouvements = readData(MOUVEMENTS_FILE);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const todayMovements = mouvements.filter(m => new Date(m.createdAt) >= today);
        res.json(todayMovements);
    } catch (err) {
        console.error('Erreur GET /api/mouvements/today:', err);
        res.status(500).json({ message: 'Erreur lors de la récupération des mouvements du jour' });
    }
});

router.get('/stats', (req, res) => {
    try {
        const mouvements = readData(MOUVEMENTS_FILE);
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const stats = {
            total: mouvements.length,
            today: mouvements.filter(m => new Date(m.createdAt) >= today).length,
            quantities: mouvements.reduce((sum, m) => sum + parseFloat(m.quantite), 0)
        };

        res.json(stats);
    } catch (err) {
        console.error('Erreur GET /api/mouvements/stats:', err);
        res.status(500).json({ message: 'Erreur lors du calcul des statistiques' });
    }
});

router.get('/summary', (req, res) => {
    try {
        const mouvements = readData(MOUVEMENTS_FILE);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        
        const summary = {
            total: mouvements.length,
            today: mouvements.filter(m => new Date(m.createdAt) >= today).length,
            month: mouvements.filter(m => new Date(m.createdAt) >= firstDayOfMonth).length,
            pending: 0  // Sera calculé à partir des lots
        };

        try {
            const lots = readData(LOTS_FILE);
            summary.pending = lots.filter(l => parseFloat(l.quantite) < 20).length;
        } catch (err) {
            console.warn('Erreur lors de la lecture des lots pour le résumé:', err);
        }

        res.json(summary);
    } catch (err) {
        console.error('Erreur GET /api/mouvements/summary:', err);
        res.status(500).json({ message: 'Erreur lors du calcul du résumé' });
    }
});

module.exports = router;