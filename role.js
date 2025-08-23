/**
 * Middleware pour vérifier les rôles autorisés
 */
const checkRole = (allowedRoles = []) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ 
                success: false,
                message: 'Utilisateur non authentifié' 
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({ 
                success: false,
                message: 'Accès refusé - Permissions insuffisantes' 
            });
        }

        next();
    };
};

/**
 * Rôles spécifiques
 */
const isAdmin = checkRole(['admin']);
const isSuperviseur = checkRole(['superviseur', 'admin']);
const isOperateur = checkRole(['operateur', 'superviseur', 'admin']);

/**
 * Middleware pour récupérer les infos utilisateur
 */
const getUserInfo = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ 
            success: false,
            message: 'Utilisateur non authentifié' 
        });
    }

    // Lire le fichier users.json à chaque requête pour éviter le cache
    const fs = require('fs');
    const path = require('path');
    const usersPath = path.join(__dirname, 'users.json');
    let users = [];
    try {
        users = JSON.parse(fs.readFileSync(usersPath, 'utf8'));
    } catch (err) {
        return res.status(500).json({ success: false, message: 'Erreur lecture users.json' });
    }
    const user = users.find(u => u.id === req.user.id);

    if (!user) {
        return res.status(404).json({ 
            success: false,
            message: 'Utilisateur non trouvé' 
        });
    }

    // Ne pas renvoyer le mot de passe
    const { password, ...userWithoutPassword } = user;
    req.currentUser = userWithoutPassword;
    next();
};

module.exports = {
    checkRole,
    isAdmin,
    isSuperviseur,
    isOperateur,
    getUserInfo
};