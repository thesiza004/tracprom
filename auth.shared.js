// Définition des permissions par module
const MODULE_PERMISSIONS = {
    'module1.html': ['admin', 'superviseur', 'operateur'], // Lots MP
    'module2.html': ['admin', 'superviseur', 'operateur'], // Mouvements MP
    'module3.html': ['admin', 'superviseur'], // OA/OF
    'module4.html': ['admin', 'superviseur'], // KPI Dashboard
    'gestion_utilisateur.html': ['admin'] // Gestion utilisateurs
};

// Fonction pour vérifier si l'utilisateur a accès au module
async function checkModuleAccess() {
    try {
        const token = localStorage.getItem('token');
        if (!token) {
            window.location.href = '/login.html';
            return false;
        }

        // Obtenir le rôle de l'utilisateur
        const response = await fetch('/api/me', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            throw new Error('Session invalide');
        }

        const data = await response.json();
        const userRole = data.user.role;
        
        // Obtenir le nom du fichier actuel
        const currentPage = window.location.pathname.split('/').pop();
        
        // Vérifier si l'utilisateur a accès à ce module
        if (!MODULE_PERMISSIONS[currentPage]?.includes(userRole)) {
            // Rediriger vers le tableau de bord si l'accès est refusé
            alert("Vous n'avez pas accès à ce module.");
            window.location.href = '/login.html';
            return false;
        }

        return true;
    } catch (error) {
        console.error('Erreur lors de la vérification des permissions:', error);
        window.location.href = '/login.html';
        return false;
    }
}

// Vérifier l'accès au chargement de chaque page
document.addEventListener('DOMContentLoaded', async () => {
    // Ne pas vérifier l'accès sur la page de connexion
    if (window.location.pathname.includes('login.html')) {
        return;
    }
    
    await checkModuleAccess();
});
