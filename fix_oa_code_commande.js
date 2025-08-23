// Script pour corriger les OA existants en ajoutant le champ codeCommande
const fs = require('fs');
const path = require('path');

const OA_FILE = path.join(__dirname, 'oa.json');

let oas = JSON.parse(fs.readFileSync(OA_FILE, 'utf8'));

let modified = false;
oas = oas.map(oa => {
    if (!oa.codeCommande) {
        oa.codeCommande = oa.id || '';
        modified = true;
    }
    return oa;
});

if (modified) {
    fs.writeFileSync(OA_FILE, JSON.stringify(oas, null, 2), 'utf8');
    console.log('Tous les OA ont maintenant un champ codeCommande.');
} else {
    console.log('Aucune modification nécessaire.');
}
