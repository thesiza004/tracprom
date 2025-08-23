// gestion_utilisateur.js

document.addEventListener('DOMContentLoaded', () => {
    const userTableBody = document.getElementById('usersTableBody');
    const userForm = document.getElementById('userForm');
    const addUserModal = new bootstrap.Modal(document.getElementById('addUserModal'));
    
    // Éléments pour les statistiques
    const totalUsersElement = document.getElementById('totalUsers');
    const activeUsersElement = document.getElementById('activeUsers');
    const lastActivityElement = document.getElementById('lastActivity');
    
    // Gestion de la force du mot de passe et validation du formulaire
    const passwordInput = document.getElementById('password');
    const confirmPasswordInput = document.getElementById('confirmPassword');
    const usernameInput = document.getElementById('username');
    const passwordStrengthMeter = document.getElementById('password-strength-meter');
    const passwordStrengthText = document.getElementById('password-strength-text');
    
    // Fonction pour vérifier la force du mot de passe
    function checkPasswordStrength(password) {
        let score = 0;
        if (password.length >= 8) score++;
        if (password.match(/[a-z]/)) score++;
        if (password.match(/[A-Z]/)) score++;
        if (password.match(/[0-9]/)) score++;
        if (password.match(/[^a-zA-Z0-9]/)) score++;
        
        const strengthTexts = ['Très faible', 'Faible', 'Moyen', 'Fort', 'Très fort'];
        const strengthColors = ['#ff0000', '#ff4d00', '#ffa700', '#9ce700', '#00b300'];
        
        passwordStrengthMeter.value = score;
        passwordStrengthMeter.style.accentColor = strengthColors[score - 1];
        passwordStrengthText.textContent = strengthTexts[score - 1];
        passwordStrengthText.style.color = strengthColors[score - 1];
        
        return score >= 3; // Considère le mot de passe comme assez fort si score >= 3
    }
    
    // Fonction pour vérifier si un nom d'utilisateur existe déjà
    async function checkUsername(username) {
        try {
            const response = await fetch(`http://localhost:3000/api/users/check-username/${encodeURIComponent(username)}`);
            const data = await response.json();
            return data.exists;
        } catch (error) {
            console.error('Erreur lors de la vérification du nom d\'utilisateur:', error);
            return false;
        }
    }
    
    // Gestion des événements du formulaire
    if (passwordInput) {
        passwordInput.addEventListener('input', () => {
            checkPasswordStrength(passwordInput.value);
        });
    }
    
    if (usernameInput) {
        let timeoutId;
        usernameInput.addEventListener('input', () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(async () => {
                const username = usernameInput.value.trim();
                if (username.length >= 3) {
                    const exists = await checkUsername(username);
                    usernameInput.setCustomValidity(exists ? 'Ce nom d\'utilisateur existe déjà' : '');
                    usernameInput.reportValidity();
                }
            }, 500);
        });
    }
    
    // Validation de la confirmation du mot de passe
    if (confirmPasswordInput) {
        confirmPasswordInput.addEventListener('input', () => {
            if (confirmPasswordInput.value !== passwordInput.value) {
                confirmPasswordInput.setCustomValidity('Les mots de passe ne correspondent pas');
            } else {
                confirmPasswordInput.setCustomValidity('');
            }
            confirmPasswordInput.reportValidity();
        });
    }
    
    // Gérer la soumission du formulaire
    if (userForm) {
        const saveUserBtn = document.getElementById('saveUserBtn');
        saveUserBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            
            if (!userForm.checkValidity()) {
                userForm.classList.add('was-validated');
                return;
            }
            
            const userId = parseInt(document.getElementById('userId').value, 10);
            const isEdit = !isNaN(userId);
            console.log('User ID for edit:', userId, 'isEdit:', isEdit);
            
            const formData = {
                username: usernameInput.value.trim(),
                role: document.getElementById('role').value,
                isActive: document.getElementById('isActive').checked
            };
            
            // Ajouter le mot de passe seulement pour un nouvel utilisateur
            if (!isEdit) {
                if (!checkPasswordStrength(passwordInput.value)) {
                    displayError("Le mot de passe n'est pas assez fort");
                    return;
                }
                formData.password = passwordInput.value;
            }
            
            try {
                const url = isEdit ? `http://localhost:3000/api/users/${userId}` : 'http://localhost:3000/api/users';
                const method = isEdit ? 'PUT' : 'POST';
                console.log('Sending request to:', url, 'with method:', method);
                console.log('Form data:', formData);
                
                const response = await fetch(url, {
                    method: method,
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('token')}`
                    },
                    body: JSON.stringify(formData)
                });
                
                const data = await response.json();
                console.log('Response:', data);
                
                if (!response.ok) {
                    throw new Error(data.message || `Erreur lors de ${isEdit ? 'la modification' : 'la création'} de l'utilisateur`);
                }
                
                // Réinitialiser le formulaire et fermer le modal
                userForm.reset();
                document.getElementById('userId').value = '';
                
                // Réafficher les champs de mot de passe
                passwordInput.parentElement.style.display = '';
                confirmPasswordInput.parentElement.style.display = '';
                
                // Réinitialiser le titre du modal
                document.getElementById('modalTitle').textContent = 'Ajouter un utilisateur';
                
                addUserModal.hide();
                
                // Recharger la liste des utilisateurs
                await loadUsers();
                
                // Afficher un message de succès
                displaySuccess(`L'utilisateur a été ${isEdit ? 'modifié' : 'créé'} avec succès`);
            } catch (error) {
                console.error(`Erreur lors de ${isEdit ? 'la modification' : 'la création'} de l'utilisateur:`, error);
                displayError(error.message);
            }
        });
    }

    /**
     * Formate une chaîne de date en un format plus lisible.
     * @param {string | null} dateString - La chaîne de date ISO.
     * @returns {string} La date formatée ou 'N/A'.
     */
    function formatDate(dateString) {
        if (!dateString) {
            return 'N/A';
        }
        try {
            return new Date(dateString).toLocaleString('fr-FR');
        } catch (e) {
            return 'Date invalide';
        }
    }

    /**
     * Affiche la liste des utilisateurs dans le tableau.
     * @param {Array<object>} users - Le tableau d'objets utilisateur.
     */
    
    // Fonction pour récupérer la liste des utilisateurs
    async function getUsers() {
        try {
            const response = await fetch('http://localhost:3000/api/users', {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.message || 'Erreur lors de la récupération des utilisateurs');
            }
            return data.users;
        } catch (error) {
            console.error('Erreur:', error);
            throw error;
        }
    }
    function displayUsers(users) {
        if (!userTableBody) return; // Vérifier si l'élément existe
        
        userTableBody.innerHTML = ''; // Vide les lignes existantes

        if (!Array.isArray(users) || users.length === 0) {
            userTableBody.innerHTML = '<tr><td colspan="5" class="text-center">Aucun utilisateur trouvé.</td></tr>';
            // Mettre à jour les statistiques avec des zéros
            updateStats(0, 0, null);
            return;
        }

        // Mettre à jour les statistiques
        const activeUsers = users.filter(user => user.isActive === true).length;
        const lastActivity = users
            .filter(user => user.lastLogin)
            .sort((a, b) => new Date(b.lastLogin) - new Date(a.lastLogin))[0]?.lastLogin;
        
        updateStats(users.length, activeUsers, lastActivity);

        users.forEach(user => {
            const row = document.createElement('tr');
            const isActive = user.isActive === true;
            row.innerHTML = `
                <td>${user.username || ''}</td>
                <td>${user.role || ''}</td>
                <td>
                    <span class="badge ${isActive ? 'bg-success' : 'bg-danger'}">
                        ${isActive ? 'Actif' : 'Inactif'}
                    </span>
                </td>
                <td>${formatDate(user.lastLogin)}</td>
                <td class="table-actions">
                    <button type="button" class="btn btn-sm btn-warning me-2" onclick="editUser(${user.id || 0})">
                        <i class="fas fa-edit"></i> Modifier
                    </button>
                    <button type="button" class="btn btn-sm btn-danger" onclick="deleteUser(${user.id || 0})">
                        <i class="fas fa-trash"></i> Supprimer
                    </button>
                </td>`;
            userTableBody.appendChild(row);
        });
    }

    /**
     * Récupère les utilisateurs depuis l'API et les affiche.
     */
    async function loadUsers() {
        try {
            const users = await getUsers();
            displayUsers(users);
        } catch (error) {
                        console.error("Erreur lors du chargement des utilisateurs:", error);
            displayError("Une erreur s'est produite lors du chargement des utilisateurs");
        }
    }

    // Gestion de la soumission du formulaire d'ajout d'utilisateur
    /**
     * Met à jour les statistiques affichées
     * @param {number} total - Nombre total d'utilisateurs
     * @param {number} active - Nombre d'utilisateurs actifs
     * @param {string|null} lastActivity - Date de dernière activité
     */
    function updateStats(total, active, lastActivity) {
        if (totalUsersElement) totalUsersElement.textContent = total;
        if (activeUsersElement) activeUsersElement.textContent = active;
        if (lastActivityElement) {
            lastActivityElement.textContent = lastActivity ? formatDate(lastActivity) : '-';
        }
    }

    // Fonction pour supprimer un utilisateur
    async function deleteUser(userId) {
        try {
            const response = await fetch(`http://localhost:3000/api/users/${userId}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (!response.ok) {
                const text = await response.text();
                let data;
                try {
                    data = JSON.parse(text);
                } catch (e) {
                    throw new Error("Erreur lors de la suppression de l'utilisateur");
                }
                throw new Error(data.message || "Erreur lors de la suppression de l'utilisateur");
            }

            await loadUsers();
            displaySuccess("L'utilisateur a été supprimé avec succès");
        } catch (error) {
            console.error("Erreur lors de la suppression:", error);
            displayError(error.message);
        }
    }
    window.deleteUser = deleteUser;

    // Fonction pour charger les données d'un utilisateur dans le formulaire
    async function editUser(userId) {
        try {
            const response = await fetch(`http://localhost:3000/api/users/${userId}`, {
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                }
            });

            if (!response.ok) {
                const text = await response.text();
                let data;
                try {
                    data = JSON.parse(text);
                    throw new Error(data.message || "Erreur lors de la récupération des données de l'utilisateur");
                } catch (e) {
                    throw new Error("Erreur lors de la récupération des données de l'utilisateur");
                }
            }

            const user = await response.json();
            
            // Remplir le formulaire
            document.getElementById('userId').value = user.id;
            document.getElementById('username').value = user.username;
            document.getElementById('role').value = user.role;
            document.getElementById('isActive').checked = user.isActive;
            
            // Cacher les champs de mot de passe pour la modification
            document.getElementById('password').parentElement.style.display = 'none';
            document.getElementById('confirmPassword').parentElement.style.display = 'none';
            
            // Changer le titre du modal
            document.getElementById('modalTitle').textContent = "Modifier l'utilisateur";
            
            // Ouvrir le modal
            addUserModal.show();
        } catch (error) {
            console.error("Erreur:", error);
            displayError(error.message);
        }
    }
    window.editUser = editUser;

    // Charger les utilisateurs au démarrage
    loadUsers();

    if (userForm) {
        const saveUserBtn = document.getElementById('saveUserBtn');
        saveUserBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            if (!userForm.checkValidity()) {
                userForm.classList.add('was-validated');
                return;
            }
            const userId = document.getElementById('userId').value;
            const isEdit = !!userId;
            const formData = {
                username: usernameInput.value.trim(),
                role: document.getElementById('role').value,
                isActive: document.getElementById('isActive').checked
            };
            if (!isEdit) {
                if (!checkPasswordStrength(passwordInput.value)) {
                    displayError("Le mot de passe n'est pas assez fort");
                    return;
                }
                if (passwordInput.value !== confirmPasswordInput.value) {
                    displayError("Les mots de passe ne correspondent pas");
                    return;
                }
                formData.password = passwordInput.value;
            }
            try {
                const url = isEdit ? `http://localhost:3000/api/users/${userId}` : 'http://localhost:3000/api/users';
                const method = isEdit ? 'PUT' : 'POST';
                const response = await fetch(url, {
                    method: method,
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${localStorage.getItem('token')}`
                    },
                    body: JSON.stringify(formData)
                });
                const data = await response.json();
                if (!response.ok) {
                    throw new Error(data.message || `Erreur lors de ${isEdit ? 'la modification' : 'la création'} de l'utilisateur`);
                }
                userForm.reset();
                document.getElementById('userId').value = '';
                passwordInput.parentElement.style.display = '';
                confirmPasswordInput.parentElement.style.display = '';
                document.getElementById('modalTitle').textContent = 'Ajouter un utilisateur';
                addUserModal.hide();
                await loadUsers();
                displaySuccess(`L'utilisateur a été ${isEdit ? 'modifié' : 'créé'} avec succès`);
            } catch (error) {
                console.error(`Erreur lors de ${isEdit ? 'la modification' : 'la création'} de l'utilisateur:`, error);
                displayError(error.message);
            }
        });
    }
    
    // Fonctions utilitaires pour afficher les messages d'erreur/succès
    function displayError(message) {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-danger alert-dismissible fade show';
        alertDiv.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        `;
        const container = document.querySelector('.container') || document.body;
        container.insertBefore(alertDiv, container.firstChild);
    }
    function displaySuccess(message) {
        const alertDiv = document.createElement('div');
        alertDiv.className = 'alert alert-success alert-dismissible fade show';
        alertDiv.innerHTML = `
            ${message}
            <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
        `;
        const container = document.querySelector('.container') || document.body;
        container.insertBefore(alertDiv, container.firstChild);
    }
    
    // Charger les utilisateurs au chargement de la page
    loadUsers();
});