// Configuration for authentication and JWT
module.exports = {
    // Use a more secure secret in production
    JWT_SECRET: process.env.JWT_SECRET || 'votre_secret_jwt_super_secret',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '8h'
};
