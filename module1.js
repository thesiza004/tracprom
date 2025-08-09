const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');
const morgan = require('morgan');

const app = express();
const PORT = 3000;
const DATA_FILE = path.join(__dirname, 'lots.json');

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(morgan('dev'));
app.use(express.static(__dirname));

// Route pour la page d'accueil
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Vérifier si le fichier de données existe, sinon le créer
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

// Lire les données depuis le fichier
function readData() {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Erreur de lecture du fichier:', err);
        return [];
    }
}

// Écrire les données dans le fichier
function writeData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error('Erreur d\'écriture dans le fichier:', err);
        return false;
    }
}

// Valider les données d'un lot
function validateLotData(lot) {
    if (!lot.id || typeof lot.id !== 'string') {
        return { valid: false, message: 'ID du lot invalide' };
    }
    
    if (!lot.type || typeof lot.type !== 'string') {
        return { valid: false, message: 'Type de matière première invalide' };
    }
    
    if (!lot.quantite || isNaN(lot.quantite)) {
        return { valid: false, message: 'Quantité invalide' };
    }
    
    if (!lot.commande || typeof lot.commande !== 'string') {
        return { valid: false, message: 'Commande client invalide' };
    }
    
    if (!lot.dateReception || isNaN(new Date(lot.dateReception).getTime())) {
        return { valid: false, message: 'Date de réception invalide' };
    }
    
    if (!lot.fournisseur || typeof lot.fournisseur !== 'string') {
        return { valid: false, message: 'Fournisseur invalide' };
    }
    
    if (!lot.qualite || typeof lot.qualite !== 'string') {
        return { valid: false, message: 'Statut qualité invalide' };
    }
    
    return { valid: true };
}

// Routes API

// Récupérer tous les lots
app.get('/api/lots', (req, res) => {
    const lots = readData();
    res.json(lots);
});

// Récupérer un lot spécifique
app.get('/api/lots/:id', (req, res) => {
    const lots = readData();
    const lot = lots.find(l => l.id === req.params.id);
    
    if (lot) {
        res.json(lot);
    } else {
        res.status(404).json({ message: 'Lot non trouvé' });
    }
});

// Démarrer le serveur 
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
});

// Ajouter un nouveau lot
app.post('/api/lots', (req, res) => {
    const newLot = req.body;
    
    // Valider les données du lot
    const validation = validateLotData(newLot);
    if (!validation.valid) {
        return res.status(400).json({ message: validation.message });
    }
    
    // Lire les données existantes
    const lots = readData();
    
    // Vérifier si l'ID existe déjà
    if (lots.some(lot => lot.id === newLot.id)) {
        return res.status(400).json({ message: 'Un lot avec cet ID existe déjà' });
    }
    
    // Ajouter le nouveau lot
    lots.push(newLot);
    
    // Sauvegarder les données
    if (writeData(lots)) {
        console.log('Nouveau lot enregistré:', newLot);
        res.status(201).json(newLot);
    } else {
        res.status(500).json({ message: 'Erreur lors de l\'enregistrement du lot' });
    }
});

// Créer un nouveau lot
app.post('/api/lots', (req, res) => {
    const validation = validateLotData(req.body);
    
    if (!validation.valid) {
        return res.status(400).json({ message: validation.message });
    }
    
    const lots = readData();
    
    // Vérifier si l'ID existe déjà
    if (lots.some(l => l.id === req.body.id)) {
        return res.status(400).json({ message: 'Un lot avec cet ID existe déjà' });
    }
    
    // Ajouter la date de création
    const newLot = {
        ...req.body,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    lots.push(newLot);
    
    if (writeData(lots)) {
        res.status(201).json(newLot);
    } else {
        res.status(500).json({ message: 'Erreur lors de l\'enregistrement' });
    }
});

// Mettre à jour un lot existant
app.put('/api/lots/:id', (req, res) => {
    const validation = validateLotData(req.body);
    
    if (!validation.valid) {
        return res.status(400).json({ message: validation.message });
    }
    
    let lots = readData();
    const index = lots.findIndex(l => l.id === req.params.id);
    
    if (index === -1) {
        return res.status(404).json({ message: 'Lot non trouvé' });
    }
    
    // Conserver la date de création originale
    const updatedLot = {
        ...req.body,
        createdAt: lots[index].createdAt,
        updatedAt: new Date().toISOString()
    };
    
    lots[index] = updatedLot;
    
    if (writeData(lots)) {
        res.json(updatedLot);
    } else {
        res.status(500).json({ message: 'Erreur lors de la mise à jour' });
    }
});

// Supprimer un lot
app.delete('/api/lots/:id', (req, res) => {
    let lots = readData();
    const initialLength = lots.length;
    
    lots = lots.filter(l => l.id !== req.params.id);
    
    if (lots.length === initialLength) {
        return res.status(404).json({ message: 'Lot non trouvé' });
    }
    
    if (writeData(lots)) {
        res.json({ message: 'Lot supprimé avec succès' });
    } else {
        res.status(500).json({ message: 'Erreur lors de la suppression' });
    }
});

// Recherche de lots
app.get('/api/lots/search/:query', (req, res) => {
    const query = req.params.query.toLowerCase();
    const lots = readData();
    
    const results = lots.filter(lot => 
        lot.id.toLowerCase().includes(query) ||
        lot.type.toLowerCase().includes(query) ||
        lot.commande.toLowerCase().includes(query) ||
        lot.fournisseur.toLowerCase().includes(query)
    );
    
    res.json(results);
});

// Statistiques des lots
app.get('/api/lots/stats', (req, res) => {
    const lots = readData();
    
    const stats = {
        totalLots: lots.length,
        byType: {},
        byFournisseur: {},
        byQualite: {
            Conforme: 0,
            'Non conforme': 0,
            'En attente': 0
        },
        totalQuantite: 0
    };
    
    lots.forEach(lot => {
        // Par type
        stats.byType[lot.type] = (stats.byType[lot.type] || 0) + 1;
        
        // Par fournisseur
        stats.byFournisseur[lot.fournisseur] = (stats.byFournisseur[lot.fournisseur] || 0) + 1;
        
        // Par qualité
        stats.byQualite[lot.qualite]++;
        
        // Quantité totale
        stats.totalQuantite += parseFloat(lot.quantite);
    });
    
    res.json(stats);
});

// Démarrer le serveur
app.listen(PORT, () => {
    console.log(`Serveur démarré sur http://localhost:${PORT}`);
    
    // Vérifier l'accès au fichier de données
    try {
        fs.accessSync(DATA_FILE, fs.constants.R_OK | fs.constants.W_OK);
        console.log('Accès au fichier de données confirmé');
    } catch (err) {
        console.error('Erreur d\'accès au fichier de données:', err);
    }
});

// Gestion des erreurs
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ message: 'Une erreur est survenue' });
});

// Export pour les tests
module.exports = app;