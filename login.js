const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const router = express.Router();
const fs = require('fs');
const path = require('path');

// Chemin vers le fichier des utilisateurs
const USERS_FILE = path.join(__dirname, 'users.json');

// Configuration JWT (utilise la même que dans config.js)
const { JWT_SECRET, JWT_EXPIRES_IN } = require('./config');

// Middleware pour parser le JSON
router.use(express.json());

// Initialiser le fichier users.json s'il n'existe pas
function initializeUsersFile() {
    if (!fs.existsSync(USERS_FILE)) {
        const defaultUsers = [
            {
                id: 1,
                username: "admin",
                password: "$2b$10$hashduMotdepasse", // "admin123" en réalité
                role: "admin",
                lastLogin: new Date().toISOString()
            },
            {
                id: 2,
                username: "superviseur",
                password: "$2b$10$hashduMotdepasse", // "super123"
                role: "superviseur",
                lastLogin: new Date(Date.now() - 86400000).toISOString()
            },
            {
                id: 3,
                username: "operateur",
                password: "$2b$10$hashduMotdepasse", // "oper123"
                role: "operateur",
                lastLogin: new Date().toISOString()
            }
        ];
        fs.writeFileSync(USERS_FILE, JSON.stringify(defaultUsers, null, 2));
    }
}

// Fonction pour lire les utilisateurs
function readUsers() {
    try {
        const data = fs.readFileSync(USERS_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Erreur de lecture du fichier users.json:', err);
        throw err;
    }
}

// Fonction pour mettre à jour un utilisateur
function updateUser(userId, updates) {
    try {
        const users = readUsers();
        const userIndex = users.findIndex(u => u.id === userId);
        
        if (userIndex === -1) {
            return false;
        }
        
        users[userIndex] = {
            ...users[userIndex],
            ...updates,
            updatedAt: new Date().toISOString()
        };
        
        fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2));
        return true;
    } catch (err) {
        console.error('Erreur lors de la mise à jour de l\'utilisateur:', err);
        throw err;
    }
}

// Route POST /api/login
router.post('/api/login', async (req, res) => {
    try {
        const { username, password } = req.body;
        
        // Validation des données d'entrée
        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Nom d\'utilisateur et mot de passe requis'
            });
        }
        
        // Lire les utilisateurs
        const users = readUsers();
        const user = users.find(u => u.username === username);
        
        // Vérifier si l'utilisateur existe
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Identifiants invalides'
            });
        }
        
        // Comparer les mots de passe avec bcrypt
        const isPasswordValid = await bcrypt.compare(password, user.password);
        
        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: 'Identifiants invalides'
            });
        }
        
        // Mettre à jour la dernière connexion
        const now = new Date().toISOString();
        updateUser(user.id, { lastLogin: now });

        // Relire l'utilisateur à jour
        const usersAfterUpdate = readUsers();
        const updatedUser = usersAfterUpdate.find(u => u.id === user.id);

        // Créer le payload JWT
        const payload = {
            id: updatedUser.id,
            username: updatedUser.username,
            role: updatedUser.role
        };

        // Générer le token JWT
        const token = jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

        // Retourner la réponse avec le token et l'utilisateur à jour
        res.json({
            success: true,
            message: 'Connexion réussie',
            token,
            user: {
                id: updatedUser.id,
                username: updatedUser.username,
                role: updatedUser.role,
                lastLogin: updatedUser.lastLogin
            }
        });
        
    } catch (err) {
        console.error('Erreur lors de la tentative de connexion:', err);
        res.status(500).json({
            success: false,
            message: 'Erreur interne du serveur'
        });
    }
});

// Middleware pour vérifier le JWT
function authenticateToken(req, res, next) {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Token d\'authentification manquant'
        });
    }
    
    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({
                success: false,
                message: 'Token invalide ou expiré'
            });
        }
        
        req.user = user;
        next();
    });
}

// Route protégée pour tester l'authentification
router.get('/api/protected', authenticateToken, (req, res) => {
    res.json({
        success: true,
        message: 'Accès autorisé',
        user: req.user
    });
});

// Initialiser le fichier users.json au démarrage
initializeUsersFile();

module.exports = router;