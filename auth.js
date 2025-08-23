const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('./config');

/**
 * Middleware pour vérifier la validité du JWT
 */
const authenticateJWT = (req, res, next) => {
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
        return res.status(401).json({ 
            success: false,
            message: 'Token d\'authentification manquant' 
        });
    }

    const token = authHeader.split(' ')[1];
    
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
};

/**
 * Middleware pour vérifier si l'utilisateur est connecté
 */
const isLoggedIn = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ 
            success: false,
            message: 'Non autorisé - Veuillez vous connecter' 
        });
    }
    next();
};

module.exports = {
    authenticateJWT,
    isLoggedIn
};