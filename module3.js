const express = require('express');
const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const router = express.Router();
const OA_FILE = path.join(__dirname, 'oa.json');
const OF_FILE = path.join(__dirname, 'of.json');

// Middleware
router.use(express.json());

// Initialisation des fichiers
function initializeFiles() {
    try {
        if (!fs.existsSync(OA_FILE)) {
            fs.writeFileSync(OA_FILE, JSON.stringify([], null, 2));
            console.log('Fichier oa.json créé');
        }
        
        if (!fs.existsSync(OF_FILE)) {
            fs.writeFileSync(OF_FILE, JSON.stringify([], null, 2));
            console.log('Fichier of.json créé');
        }
    } catch (err) {
        console.error('Erreur lors de l\'initialisation des fichiers:', err);
        throw err;
    }
}

// Fonctions utilitaires pour lire/écrire les données
function readData(filePath) {
    try {
        const rawData = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(rawData);
    } catch (err) {
        console.error(`Erreur de lecture du fichier ${filePath}:`, err);
        throw err;
    }
}

function writeData(filePath, data) {
    try {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
        return true;
    } catch (err) {
        console.error(`Erreur d'écriture dans le fichier ${filePath}:`, err);
        throw err;
    }
}

// Validation des données OA
function validateOA(data) {
    const requiredFields = ['numero', 'fournisseur', 'date', 'statut', 'items'];
    const missingFields = requiredFields.filter(field => !data[field]);
    
    if (missingFields.length > 0) {
        return {
            isValid: false,
            message: `Champs manquants: ${missingFields.join(', ')}`
        };
    }
    
    if (!Array.isArray(data.items) || data.items.length === 0) {
        return {
            isValid: false,
            message: 'Au moins un article doit être spécifié'
        };
    }
    
    const invalidItems = data.items.filter(item => 
        !item.reference || !item.quantite || isNaN(item.quantite) || item.quantite <= 0
    );
    
    if (invalidItems.length > 0) {
        return {
            isValid: false,
            message: 'Un ou plusieurs articles ont des données invalides'
        };
    }
    
    return { isValid: true };
}

// Validation des données OF
function validateOF(data) {
    const requiredFields = ['numero', 'client', 'date', 'statut', 'items'];
    const missingFields = requiredFields.filter(field => !data[field]);
    
    if (missingFields.length > 0) {
        return {
            isValid: false,
            message: `Champs manquants: ${missingFields.join(', ')}`
        };
    }
    
    if (!Array.isArray(data.items) || data.items.length === 0) {
        return {
            isValid: false,
            message: 'Au moins un article doit être spécifié'
        };
    }
    
    const invalidItems = data.items.filter(item => 
        !item.reference || !item.quantite || isNaN(item.quantite) || item.quantite <= 0
    );
    
    if (invalidItems.length > 0) {
        return {
            isValid: false,
            message: 'Un ou plusieurs articles ont des données invalides'
        };
    }
    
    return { isValid: true };
}

// Routes pour les ordres d'achat (OA)

/**
 * @swagger
 * /api/oa:
 *   post:
 *     summary: Crée un nouvel ordre d'achat
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               numero:
 *                 type: string
 *               fournisseur:
 *                 type: string
 *               date:
 *                 type: string
 *                 format: date
 *               statut:
 *                 type: string
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     reference:
 *                       type: string
 *                     quantite:
 *                       type: number
 *                     unite:
 *                       type: string
 *     responses:
 *       201:
 *         description: Ordre d'achat créé avec succès
 *       400:
 *         description: Données invalides
 *       500:
 *         description: Erreur serveur
 */
router.post('/oa', (req, res) => {
    try {
        // Validation des données
        if (!req.body.codeCommande || req.body.codeCommande.trim() === '') {
            return res.status(400).json({ message: 'Le code commande est obligatoire.' });
        }
        const validation = validateOA(req.body);
        if (!validation.isValid) {
            return res.status(400).json({ message: validation.message });
        }
        
        // Lire les OA existants
        const oas = readData(OA_FILE);
        
        // Vérifier si le numéro OA existe déjà
        if (oas.some(oa => oa.numero === req.body.numero)) {
            return res.status(400).json({ message: 'Un ordre d\'achat avec ce numéro existe déjà' });
        }
        
        // Créer le nouvel OA avec le code commande comme ID
        const newOA = {
            ...req.body,
            id: req.body.codeCommande,
            codeCommande: req.body.codeCommande,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        // Ajouter le nouvel OA
        oas.push(newOA);
        
        // Sauvegarder
        writeData(OA_FILE, oas);
        
        // Réponse
        res.status(201).json(newOA);
    } catch (err) {
        console.error('Erreur POST /api/oa:', err);
        res.status(500).json({ message: 'Erreur lors de la création de l\'ordre d\'achat' });
    }
});

/**
 * @swagger
 * /api/oa:
 *   get:
 *     summary: Récupère tous les ordres d'achat
 *     responses:
 *       200:
 *         description: Liste des ordres d'achat
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                   numero:
 *                     type: string
 *                   fournisseur:
 *                     type: string
 *                   date:
 *                     type: string
 *                   statut:
 *                     type: string
 *                   items:
 *                     type: array
 *       500:
 *         description: Erreur serveur
 */
router.get('/oa', (req, res) => {
    try {
        const oas = readData(OA_FILE);
        res.json(oas);
    } catch (err) {
        console.error('Erreur GET /api/oa:', err);
        res.status(500).json({ message: 'Erreur lors de la récupération des ordres d\'achat' });
    }
});

// Routes pour les ordres de fabrication (OF)
// Suppression d'un OA
router.delete('/oa/:id', (req, res) => {
    try {
        const oas = readData(OA_FILE);
        const oaId = req.params.id;
        // Log pour debug
        console.log('ID reçu pour suppression OA:', oaId);
        console.log('Liste des IDs OA existants:', oas.map(oa => oa.id));
        const index = oas.findIndex(oa => oa.id === oaId);
        if (index === -1) {
            console.log('Aucun OA trouvé pour cet ID !');
            return res.status(404).json({ success: false, message: "Ordre d'achat non trouvé" });
        }
        oas.splice(index, 1);
        writeData(OA_FILE, oas);
        res.json({ success: true });
    } catch (err) {
        console.error('Erreur lors de la suppression OA:', err);
        res.status(500).json({ success: false, message: "Erreur lors de la suppression de l'ordre d'achat" });
    }
});

// Suppression d'un OF
router.delete('/of/:id', (req, res) => {
    try {
        const ofs = readData(OF_FILE);
        const ofId = req.params.id;
        const index = ofs.findIndex(of => of.id === ofId);
        if (index === -1) {
            return res.status(404).json({ success: false, message: "Ordre de fabrication non trouvé" });
        }
        ofs.splice(index, 1);
        writeData(OF_FILE, ofs);
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ success: false, message: "Erreur lors de la suppression de l'ordre de fabrication" });
    }
});

/**
 * @swagger
 * /api/of:
 *   post:
 *     summary: Crée un nouvel ordre de fabrication
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               numero:
 *                 type: string
 *               client:
 *                 type: string
 *               date:
 *                 type: string
 *                 format: date
 *               statut:
 *                 type: string
 *               items:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     reference:
 *                       type: string
 *                     quantite:
 *                       type: number
 *                     unite:
 *                       type: string
 *     responses:
 *       201:
 *         description: Ordre de fabrication créé avec succès
 *       400:
 *         description: Données invalides
 *       500:
 *         description: Erreur serveur
 */
router.post('/of', (req, res) => {
    try {
        // Validation des données
        const validation = validateOF(req.body);
        if (!validation.isValid) {
            return res.status(400).json({ message: validation.message });
        }
        
        // Lire les OF existants
        const ofs = readData(OF_FILE);
        
        // Vérifier si le numéro OF existe déjà
        if (ofs.some(of => of.numero === req.body.numero)) {
            return res.status(400).json({ message: 'Un ordre de fabrication avec ce numéro existe déjà' });
        }
        
        // Créer le nouvel OF avec un ID unique
        const newOF = {
            id: uuidv4(),
            ...req.body,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        // Ajouter le nouvel OF
        ofs.push(newOF);
        
        // Sauvegarder
        writeData(OF_FILE, ofs);
        
        // Réponse
        res.status(201).json(newOF);
    } catch (err) {
        console.error('Erreur POST /api/of:', err);
        res.status(500).json({ message: 'Erreur lors de la création de l\'ordre de fabrication' });
    }
});

/**
 * @swagger
 * /api/of:
 *   get:
 *     summary: Récupère tous les ordres de fabrication
 *     responses:
 *       200:
 *         description: Liste des ordres de fabrication
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   id:
 *                     type: string
 *                   numero:
 *                     type: string
 *                   client:
 *                     type: string
 *                   date:
 *                     type: string
 *                   statut:
 *                     type: string
 *                   items:
 *                     type: array
 *       500:
 *         description: Erreur serveur
 */
router.get('/of', (req, res) => {
    try {
        const ofs = readData(OF_FILE);
        res.json(ofs);
    } catch (err) {
        console.error('Erreur GET /api/of:', err);
        res.status(500).json({ message: 'Erreur lors de la récupération des ordres de fabrication' });
    }
});

// Route pour le suivi OA/OF

/**
 * @swagger
 * /api/match:
 *   get:
 *     summary: Compare les quantités OA et OF par référence MP
 *     responses:
 *       200:
 *         description: Suivi des quantités par référence
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   reference:
 *                     type: string
 *                   type:
 *                     type: string
 *                   totalOA:
 *                     type: number
 *                   totalOF:
 *                     type: number
 *                   difference:
 *                     type: number
 *                   status:
 *                     type: string
 *                     enum: [OK, Manquant, Excédent]
 *       500:
 *         description: Erreur serveur
 */
router.get('/match', (req, res) => {
    try {
        const oas = readData(OA_FILE);
        const ofs = readData(OF_FILE);
        
        // Objet pour stocker les totaux par référence
        const references = {};
        
        // Calculer les totaux OA
        oas.forEach(oa => {
            oa.items.forEach(item => {
                if (!references[item.reference]) {
                    references[item.reference] = {
                        reference: item.reference,
                        type: getMaterialType(item.reference),
                        totalOA: 0,
                        totalOF: 0
                    };
                }
                references[item.reference].totalOA += parseFloat(item.quantite);
            });
        });
        
        // Calculer les totaux OF
        ofs.forEach(of => {
            of.items.forEach(item => {
                if (!references[item.reference]) {
                    references[item.reference] = {
                        reference: item.reference,
                        type: getMaterialType(item.reference),
                        totalOA: 0,
                        totalOF: 0
                    };
                }
                references[item.reference].totalOF += parseFloat(item.quantite);
            });
        });
        
        // Calculer les différences et statuts
        const result = Object.values(references).map(ref => {
            const difference = ref.totalOA - ref.totalOF;
            let status = 'OK';
            
            if (difference < 0) {
                status = 'Manquant';
            } else if (difference > 0 && ref.totalOF === 0) {
                status = 'Excédent';
            }
            
            return {
                ...ref,
                difference: difference,
                status: status
            };
        });
        
        res.json(result);
    } catch (err) {
        console.error('Erreur GET /api/match:', err);
        res.status(500).json({ message: 'Erreur lors du calcul du suivi OA/OF' });
    }
});

// Fonction utilitaire pour déterminer le type de matière première
function getMaterialType(reference) {
    if (reference.startsWith('ACIER')) return 'Acier';
    if (reference.startsWith('ALU')) return 'Aluminium';
    if (reference.startsWith('CUIVRE')) return 'Cuivre';
    if (reference.startsWith('PLASTIQUE')) return 'Plastique';
    return 'Autre';
}

// Initialiser les fichiers au démarrage
initializeFiles();

module.exports = router;2