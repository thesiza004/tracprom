// Fonction pour vérifier l'authentification avant la recherche
async function checkAuthBeforeSearch() {
    const token = localStorage.getItem('token');
    if (!token) {
        alert('Veuillez vous connecter pour effectuer une recherche');
        window.location.href = '/login.html';
        return false;
    }
    return true;
}

document.addEventListener('DOMContentLoaded', async function() {
    // Vérifier l'authentification au chargement de la page
    const token = localStorage.getItem('token');
    if (!token) {
        window.location.href = '/login.html';
        return;
    }

    // Gestionnaire du bouton de recherche
    const searchButton = document.getElementById('searchOA');
    if (searchButton) {
        searchButton.addEventListener('click', async function() {
            // Vérifier l'authentification avant la recherche
            if (!await checkAuthBeforeSearch()) {
                return;
            }

            const oaSearch = document.getElementById('oaSearch');
            const oaCode = oaSearch.value.trim();
            
            if (!oaCode) {
                alert('Veuillez saisir un code commande');
                return;
            }

            // Effectuer la recherche
            try {
                const response = await fetch(`/api/oa/${encodeURIComponent(oaCode)}`, {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });
                
                if (!response.ok) {
                    throw new Error('Erreur lors de la recherche');
                }

                const data = await response.json();
                if (data.error) {
                    alert(data.message);
                    return;
                }

                // Afficher les détails de l'OA
                displayOADetails(data.data);
            } catch (error) {
                console.error('Erreur:', error);
                alert('Erreur lors de la recherche de l\'OA');
            }
        });
    }

    // Gestionnaire de déconnexion
    const logoutLinks = document.querySelectorAll('[data-action="logout"]');
    logoutLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            localStorage.removeItem('token');
            window.location.href = '/login.html';
        });
    });
});
