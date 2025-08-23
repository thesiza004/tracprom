// Gérer la soumission du formulaire de connexion
document.getElementById('loginForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    try {
        const response = await fetch('/api/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // Correction du rôle (toujours en minuscules)
            let user = data.user;
            if (user && user.role) {
                user.role = String(user.role).toLowerCase();
            }
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(user));
            // Log pour vérifier ce qui est stocké
            console.log('Après connexion, localStorage user:', localStorage.getItem('user'));
            // Rediriger en fonction du rôle
            if (user && user.role === 'admin') {
                window.location.href = 'admin.html';
            } else {
                window.location.href = 'index.html';
            }
        } else {
            showNotification(data.message || 'Erreur de connexion', 'danger');
        }
    } catch (error) {
        console.error('Erreur de connexion:', error);
        showNotification('Erreur de connexion au serveur', 'danger');
    }
});

// Fonction pour afficher les notifications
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

// Vérifier si l'utilisateur est déjà connecté au chargement de la page
document.addEventListener('DOMContentLoaded', function() {
    const token = localStorage.getItem('token');
    let user = null;
    try {
        user = JSON.parse(localStorage.getItem('user'));
        if (user && user.role) user.role = String(user.role).toLowerCase();
    } catch (e) {
        user = null;
    }
    if (token && user && user.role) {
        if (user.role === 'admin') {
            window.location.href = 'admin.html';
        } else {
            window.location.href = 'index.html';
        }
    }
});
