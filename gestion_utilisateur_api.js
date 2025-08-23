
// gestion_utilisateur_api.js (Express Router backend)
const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const usersFile = path.join(__dirname, 'users.json');

// Nombre de rounds pour le hachage bcrypt
const SALT_ROUNDS = 10;

// Middleware d'authentification (exemple, à adapter selon votre projet)
function authenticateToken(req, res, next) {
    // TODO: Ajouter la logique de vérification du token JWT
    next();
}

// GET /api/users - liste tous les utilisateurs
router.get('/', authenticateToken, (req, res) => {
    fs.readFile(usersFile, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur lecture users.json' });
        let users = [];
        try {
            users = JSON.parse(data);
        } catch (e) {
            return res.status(500).json({ success: false, message: 'Erreur parsing users.json' });
        }
        res.json({ success: true, users });
    });
});

// Route pour vérifier si un nom d'utilisateur existe déjà
router.get('/check-username/:username', (req, res) => {
    const username = req.params.username;
    
    fs.readFile(usersFile, 'utf8', (err, data) => {
        if (err) {
            return res.status(500).json({ success: false, message: 'Erreur lors de la vérification du nom d\'utilisateur' });
        }

        try {
            const users = JSON.parse(data);
            const exists = users.some(user => user.username.toLowerCase() === username.toLowerCase());
            res.json({ exists });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Erreur lors du traitement des données' });
        }
    });
});

// POST /api/users - ajoute un utilisateur
router.post('/', authenticateToken, async (req, res) => {
    const { username, password, role } = req.body;
    
    fs.readFile(usersFile, 'utf8', async (err, data) => {
        if (err) {
            return res.status(500).json({ success: false, message: 'Erreur lecture users.json' });
        }
        
        try {
            const users = JSON.parse(data);
            
            // Vérifier si l'utilisateur existe déjà
            if (users.some(user => user.username.toLowerCase() === username.toLowerCase())) {
                return res.status(400).json({ success: false, message: 'Ce nom d\'utilisateur existe déjà' });
            }

            // Hacher le mot de passe
            const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
            
            const newUser = {
                id: users.length ? users[users.length - 1].id + 1 : 1,
                username,
                password: hashedPassword,
                role
            };
            
            users.push(newUser);

            fs.writeFile(usersFile, JSON.stringify(users, null, 2), err => {
                if (err) return res.status(500).json({ success: false, message: 'Erreur écriture users.json' });
                
                // On retourne l'utilisateur sans le mot de passe haché
                const userResponse = { ...newUser };
                delete userResponse.password;
                res.json({ success: true, user: userResponse });
            });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Erreur lors du traitement des données' });
        }
    });
});

// GET /api/users/:id - récupère un utilisateur spécifique
router.get('/:id', authenticateToken, (req, res) => {
    const userId = parseInt(req.params.id, 10);

    fs.readFile(usersFile, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur lecture users.json' });
        
        try {
            const users = JSON.parse(data);
            const user = users.find(u => u.id === userId);
            
            if (!user) {
                return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
            }
            
            // Ne pas envoyer le mot de passe
            const { password, ...userWithoutPassword } = user;
            res.json(userWithoutPassword);
        } catch (error) {
            res.status(500).json({ success: false, message: 'Erreur lors du traitement des données' });
        }
    });
});

// PUT /api/users/:id - modifie un utilisateur
router.put('/:id', authenticateToken, (req, res) => {
    const userId = parseInt(req.params.id, 10);
    let { username, role, isActive } = req.body;
    // Sécurité : forcer isActive à true/false si non défini
    if (typeof isActive !== 'boolean') {
        isActive = false;
    }
    
    console.log('PUT request received:', { userId, body: req.body });

    fs.readFile(usersFile, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur lecture users.json' });
        
        try {
            const users = JSON.parse(data);
            console.log('Looking for user with ID:', userId);
            const userIndex = users.findIndex(u => u.id === userId);
            console.log('User index:', userIndex);
            
            if (userIndex === -1) {
                return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
            }
            
            // Vérifier si le nouveau nom d'utilisateur existe déjà (sauf pour le même utilisateur)
            const usernameExists = users.some(u => u.id !== userId && u.username.toLowerCase() === username.toLowerCase());
            if (usernameExists) {
                return res.status(400).json({ success: false, message: 'Ce nom d\'utilisateur existe déjà' });
            }
            
            // Mettre à jour l'utilisateur en gardant le mot de passe existant
            users[userIndex] = {
                ...users[userIndex],
                username,
                role,
                isActive,
                updatedAt: new Date().toISOString()
            };
            
            fs.writeFile(usersFile, JSON.stringify(users, null, 2), err => {
                if (err) return res.status(500).json({ success: false, message: 'Erreur écriture users.json' });
                
                const { password, ...userWithoutPassword } = users[userIndex];
                res.json({ success: true, user: userWithoutPassword });
            });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Erreur lors du traitement des données' });
        }
    });
});

// DELETE /api/users/:id - supprime un utilisateur
router.delete('/:id', authenticateToken, (req, res) => {
    const userId = parseInt(req.params.id, 10);
    fs.readFile(usersFile, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ success: false, message: 'Erreur lecture users.json' });
        try {
            let users = JSON.parse(data);
            const userIndex = users.findIndex(u => u.id === userId);
            if (userIndex === -1) {
                // Toujours retourner du JSON même si l'utilisateur n'existe pas
                return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
            }
            users = users.filter(u => u.id !== userId);
            fs.writeFile(usersFile, JSON.stringify(users, null, 2), err => {
                if (err) return res.status(500).json({ success: false, message: 'Erreur écriture users.json' });
                res.json({ success: true, message: 'Utilisateur supprimé avec succès' });
            });
        } catch (error) {
            res.status(500).json({ success: false, message: 'Erreur lors du traitement des données' });
        }
    });
});

module.exports = router;
