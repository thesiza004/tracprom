const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');
const bodyParser = require('body-parser');

const router = express.Router();
const DATA_FILE = path.join(__dirname, 'lots.json');
const OA_FILE = path.join(__dirname, 'oa.json');

// Middleware pour le router
router.use(cors());
router.use(bodyParser.json());

// Vérifier si les fichiers existent, sinon les créer
if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([], null, 2));
}

if (!fs.existsSync(OA_FILE)) {
    fs.writeFileSync(OA_FILE, JSON.stringify([], null, 2));
}

// Lire les données depuis le fichier lots
function readData() {
    try {
        const data = fs.readFileSync(DATA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Erreur de lecture du fichier lots:', err);
        return [];
    }
}

// Écrire les données dans le fichier lots
function writeData(data) {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error('Erreur d\'écriture dans le fichier lots:', err);
        return false;
    }
}

// Lire les données OA
function readOAData() {
    try {
        const data = fs.readFileSync(OA_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Erreur de lecture du fichier OA:', err);
        return [];
    }
}

// Écrire les données OA
function writeOAData(data) {
    try {
        fs.writeFileSync(OA_FILE, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error('Erreur d\'écriture dans le fichier OA:', err);
        return false;
    }
}

// Mettre à jour le statut d'un OA
function updateOAStatus(oaId) {
    const oaData = readOAData();
    const lots = readData();
    const oa = oaData.find(o => o.codeCommande === oaId);
    
    if (!oa || !oa.items) return false;
    
    let isFullyDelivered = true;
    
    // Calculer les quantités reçues pour chaque article
    oa.items.forEach(item => {
        const lotsForItem = lots.filter(l => l.commande === oaId && l.oaArticleRef === item.reference);
        const quantiteRecue = lotsForItem.reduce((sum, lot) => sum + parseFloat(lot.quantite), 0);
        item.quantiteRecue = quantiteRecue;
        
        if (quantiteRecue < item.quantite) {
            isFullyDelivered = false;
        }
    });
    
    // Mettre à jour le statut
    if (isFullyDelivered) {
        oa.statut = 'Livré';
    } else {
        const hasAnyDelivery = oa.items.some(item => item.quantiteRecue > 0);
        oa.statut = hasAnyDelivery ? 'Partiellement livré' : 'En attente';
    }
    
    // Sauvegarder les modifications
    return writeOAData(oaData);
}

// Validation des données de lot
function validateLotData(lot) {
    if (!lot.id || typeof lot.id !== 'string') {
        return { valid: false, message: 'ID invalide' };
    }
    
    if (!lot.type || typeof lot.type !== 'string' || !['Acier', 'Aluminium', 'Cuivre', 'Plastique', 'Autre'].includes(lot.type)) {
        return { valid: false, message: 'Type invalide' };
    }
    
    if (!lot.quantite || isNaN(lot.quantite) || parseFloat(lot.quantite) < 0) {
        return { valid: false, message: 'Quantité invalide' };
    }
    
    if (!lot.commande || typeof lot.commande !== 'string') {
        return { valid: false, message: 'Commande invalide' };
    }
    
    if (!lot.dateReception || !Date.parse(lot.dateReception)) {
        return { valid: false, message: 'Date de réception invalide' };
    }
    
    if (!lot.fournisseur || typeof lot.fournisseur !== 'string' || !['Fournisseur A', 'Fournisseur B', 'Fournisseur C', 'Autre'].includes(lot.fournisseur)) {
        return { valid: false, message: 'Fournisseur invalide' };
    }
    
    if (!lot.qualite || typeof lot.qualite !== 'string' || !['Conforme', 'Non conforme', 'En attente'].includes(lot.qualite)) {
        return { valid: false, message: 'Statut qualité invalide' };
    }
    
    // Validation des données OA si présentes
    if (lot.oaId) {
        if (!lot.oaArticleRef) {
            return { valid: false, message: 'Référence article OA manquante' };
        }
        
        if (!lot.oaQuantityReceived || isNaN(lot.oaQuantityReceived)) {
            return { valid: false, message: 'Quantité reçue OA invalide' };
        }
    }
    
    return { valid: true };
}

// Routes pour les lots
router.get('/api/lots', (req, res) => {
    const lots = readData();
    res.json(lots);
});

router.get('/api/lots/:id', (req, res) => {
    const lots = readData();
    const lot = lots.find(l => l.id === req.params.id);
    
    if (lot) {
        res.json(lot);
    } else {
        res.status(404).json({ message: 'Lot non trouvé' });
    }
});

router.post('/api/lots', (req, res) => {
    const validation = validateLotData(req.body);
    if (!validation.valid) {
        return res.status(400).json({ message: validation.message });
    }
    
    const lots = readData();
    
    // Vérifier si l'ID existe déjà
    if (lots.some(lot => lot.id === req.body.id)) {
        return res.status(400).json({ message: 'Un lot avec cet ID existe déjà' });
    }
    
    // Vérifier si le lot est lié à un OA
    if (req.body.oaId) {
        const oaData = readOAData();
        const oa = oaData.find(o => o.id === req.body.oaId);
        
        if (!oa) {
            return res.status(400).json({ message: 'OA non trouvé' });
        }
        
        const article = oa.items.find(i => i.reference === req.body.oaArticleRef);
        if (!article) {
            return res.status(400).json({ message: 'Article non trouvé dans l\'OA' });
        }
        
        // Vérifier la quantité
        const quantiteRecue = parseFloat(article.quantiteRecue || 0);
        const quantiteCommandee = parseFloat(article.quantite);
        const quantiteRestante = quantiteCommandee - quantiteRecue;
        
        if (parseFloat(req.body.oaQuantityReceived) > quantiteRestante) {
            return res.status(400).json({
                message: `La quantité reçue (${req.body.oaQuantityReceived}) dépasse la quantité restante (${quantiteRestante})`
            });
        }
    }
    
    // Créer le nouveau lot
    const newLot = {
        ...req.body,
        quantite: parseFloat(req.body.quantite),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    lots.push(newLot);
    
    if (writeData(lots)) {
        // Mettre à jour le statut de l'OA
        if (newLot.commande) {
            updateOAStatus(newLot.commande);
        }
        res.status(201).json(newLot);
    } else {
        res.status(500).json({ message: 'Erreur lors de l\'enregistrement du lot' });
    }
});

router.put('/api/lots/:id', (req, res) => {
    const validation = validateLotData(req.body);
    if (!validation.valid) {
        return res.status(400).json({ message: validation.message });
    }
    
    const lots = readData();
    const index = lots.findIndex(l => l.id === req.params.id);
    
    if (index === -1) {
        return res.status(404).json({ message: 'Lot non trouvé' });
    }
    
    // Mettre à jour le lot
    const updatedLot = {
        ...req.body,
        quantite: parseFloat(req.body.quantite),
        updatedAt: new Date().toISOString()
    };
    
    lots[index] = updatedLot;
    
    if (writeData(lots)) {
        // Mettre à jour le statut de l'OA
        if (updatedLot.commande) {
            updateOAStatus(updatedLot.commande);
        }
        res.json(updatedLot);
    } else {
        res.status(500).json({ message: 'Erreur lors de la mise à jour du lot' });
    }
});

router.delete('/api/lots/:id', (req, res) => {
    const lots = readData();
    const index = lots.findIndex(l => l.id === req.params.id);
    
    if (index === -1) {
        return res.status(404).json({ message: 'Lot non trouvé' });
    }
    
    lots.splice(index, 1);
    
    if (writeData(lots)) {
        res.json({ message: 'Lot supprimé avec succès' });
    } else {
        res.status(500).json({ message: 'Erreur lors de la suppression du lot' });
    }
});

// Routes pour les OA
router.get('/api/oa', (req, res) => {
    const oaData = readOAData();
    res.json(oaData);
});

router.get('/api/oa/:id', (req, res) => {
    try {
        const oaData = readOAData();
        const codeCommande = decodeURIComponent(req.params.id);
        const oa = oaData.find(o => o.codeCommande === codeCommande);
        if (!oa) {
            return res.status(404).json({ 
                error: true,
                message: "Ordre d'achat non trouvé",
                code: 'OA_NOT_FOUND'
            });
        }
        // Adapter le format pour le frontend
        const oaFront = {
            ...oa,
            articles: oa.items ? oa.items : []
        };
        res.json({
            error: false,
            data: oaFront
        });
    } catch (error) {
        res.status(500).json({ 
            error: true,
            message: "Erreur lors de la recherche de l'ordre d'achat",
            code: 'INTERNAL_ERROR'
        });
    }
});

// Export du router
module.exports = router;
