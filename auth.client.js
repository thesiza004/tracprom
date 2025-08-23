// Fonction pour vérifier si l'utilisateur est admin
function isAdmin() {
    try {
        const user = JSON.parse(localStorage.getItem('user'));
        return user && user.role === 'admin';
    } catch (error) {
        console.error('Erreur lors de la vérification du rôle:', error);
        return false;
    }
}

// Fonction pour vérifier l'accès à une page protégée
function checkPageAccess(requiredRole = 'admin') {
    // Vérifier si l'utilisateur est connecté
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = '/login.html';
        return false;
    }

    // Vérifier le rôle de l'utilisateur
    const user = JSON.parse(localStorage.getItem('user'));
    if (!user || user.role !== requiredRole) {
        document.body.innerHTML = `
            <div class="container mt-5">
                <div class="alert alert-danger text-center">
                    <h4 class="alert-heading">Accès non autorisé</h4>
                    <p>Vous n'avez pas les permissions nécessaires pour accéder à cette page.</p>
                    <hr>
                    <p class="mb-0">
                        <a href="index.html" class="btn btn-primary">Retour à l'accueil</a>
                    </p>
                </div>
            </div>
        `;
        return false;
    }

    return true;
}

// Fonction de notification
function showNotification(message, type) {
    const notification = document.querySelector('.notification');
    const notificationMessage = document.querySelector('.notification-message');
    if (notification && notificationMessage) {
        notificationMessage.textContent = message;
        notification.classList.remove('d-none');
        notification.querySelector('.alert').classList.remove('alert-success', 'alert-danger', 'alert-warning');
        notification.querySelector('.alert').classList.add(`alert-${type}`);
        setTimeout(() => {
            notification.classList.add('d-none');
        }, 5000);
    }
}

// Fonction de déconnexion partagée
function logout() {
    localStorage.removeItem('token');
    showNotification('Déconnexion réussie.', 'success');
    setTimeout(() => {
        window.location.href = '/login.html';
    }, 700);
}

// Configuration des boutons de déconnexion
document.addEventListener('DOMContentLoaded', function() {
    // Pour le bouton dans la barre de navigation
    const logoutButton = document.getElementById('logoutButton');
    if (logoutButton) {
        logoutButton.addEventListener('click', function(e) {
            e.preventDefault();
            logout();
        });
    }

    // Pour les liens de déconnexion dans la barre latérale
    const sidebarLogoutLinks = document.querySelectorAll('.sidebar .nav-link[href="#logout"]');
    sidebarLogoutLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            logout();
        });
    });

    // Pour tout autre bouton de déconnexion
    document.addEventListener('click', function(e) {
        if (e.target.closest('.logout-button') || e.target.closest('[data-action="logout"]')) {
            e.preventDefault();
            logout();
        }
    });
});
