const express = require('express');
const fs = require('fs');
const path = require('path');
const router = express.Router();

const LOTS_FILE = path.join(__dirname, '../lots.json');
const MOUVEMENTS_FILE = path.join(__dirname, '../mouvements.json');
const OA_FILE = path.join(__dirname, '../oa.json');
const OF_FILE = path.join(__dirname, '../of.json');

// Fonction pour lire les données des fichiers JSON
function readJsonFile(filePath) {
    try {
        const rawData = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(rawData);
    } catch (err) {
        console.error(`Erreur de lecture du fichier ${filePath}:`, err);
        return [];
    }
}

// Fonction pour calculer la différence en jours entre deux dates
function dateDiffInDays(date1, date2) {
    const diffTime = Math.abs(new Date(date2) - new Date(date1));
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

// Fonction pour grouper les données par période
function groupDataByPeriod(data, period, dateField) {
    const grouped = {};
    
    data.forEach(item => {
        const date = new Date(item[dateField]);
        let key;
        
        if (period === 'daily') {
            key = date.toISOString().split('T')[0]; // Format YYYY-MM-DD
        } else if (period === 'weekly') {
            // Obtenir le lundi de la semaine
            const day = date.getDay();
            const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Ajuster pour lundi
            const monday = new Date(date.setDate(diff));
            key = `S${Math.ceil((monday.getDate()) / 7)}-${monday.getMonth() + 1}`;
        } else { // monthly
            key = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
        }
        
        if (!grouped[key]) {
            grouped[key] = [];
        }
        
        grouped[key].push(item);
    });
    
    return grouped;
}

// Route principale pour les KPI
router.get('/', (req, res) => {
    try {
        // Lire les données des fichiers
        const lots = readJsonFile(LOTS_FILE);
        const mouvements = readJsonFile(MOUVEMENTS_FILE);
        const oas = readJsonFile(OA_FILE);
        const ofs = readJsonFile(OF_FILE);
        
        // Récupérer les paramètres de la requête
        const dateStart = req.query.dateStart || new Date(0).toISOString().split('T')[0];
        const dateEnd = req.query.dateEnd || new Date().toISOString().split('T')[0];
        const grouping = req.query.grouping || 'weekly';
        
        // Filtrer les lots par période
        const filteredLots = lots.filter(lot => {
            const lotDate = new Date(lot.dateReception).toISOString().split('T')[0];
            return lotDate >= dateStart && lotDate <= dateEnd;
        });
        
        // Filtrer les OF par période
        const filteredOfs = ofs.filter(of => {
            const ofDate = new Date(of.date).toISOString().split('T')[0];
            return ofDate >= dateStart && ofDate <= dateEnd;
        });
        
        // 1. Calculer le nombre d'incidents MP (lots non conformes ou en attente)
        const incidents = filteredLots.filter(lot => lot.qualite !== 'Conforme');
        const incidentsCount = incidents.length;
        
        // Calculer la tendance des incidents (comparaison avec la période précédente)
        let incidentsTrend = { value: 0, direction: 'neutral' };
        if (grouping !== 'custom') {
            const prevPeriodLots = getPreviousPeriodData(lots, dateStart, dateEnd, grouping);
            const prevIncidents = prevPeriodLots.filter(lot => lot.qualite !== 'Conforme').length;
            
            if (prevIncidents > 0) {
                const trendValue = ((incidentsCount - prevIncidents) / prevIncidents) * 100;
                incidentsTrend = {
                    value: Math.abs(Math.round(trendValue)),
                    direction: trendValue > 0 ? 'up' : trendValue < 0 ? 'down' : 'neutral'
                };
            }
        }
        
        // 2. Calculer le délai moyen entre réception et production
        let delays = [];
        let totalDelay = 0;
        let avgDelay = 0;
        
        // Pour chaque lot, trouver le premier mouvement associé pour estimer la date de production
        filteredLots.forEach(lot => {
            const lotMovements = mouvements.filter(m => m.lotId === lot.id);
            if (lotMovements.length > 0) {
                const firstMovement = lotMovements.reduce((earliest, current) => {
                    return new Date(current.dateMouvement) < new Date(earliest.dateMouvement) ? current : earliest;
                });
                
                const delayDays = dateDiffInDays(lot.dateReception, firstMovement.dateMouvement);
                delays.push({
                    lotId: lot.id,
                    type: lot.type,
                    dateReception: lot.dateReception,
                    dateProduction: firstMovement.dateMouvement,
                    delayDays: delayDays,
                    ofNumber: findOfForLot(lot.id, ofs)?.numero || 'N/A'
                });
                totalDelay += delayDays;
            }
        });
        
        if (delays.length > 0) {
            avgDelay = totalDelay / delays.length;
        }
        
        // Calculer la tendance des délais
        let delayTrend = { value: 0, direction: 'neutral' };
        if (grouping !== 'custom' && delays.length > 0) {
            const prevPeriodLots = getPreviousPeriodData(lots, dateStart, dateEnd, grouping);
            const prevDelays = calculateDelays(prevPeriodLots, mouvements, ofs);
            
            if (prevDelays.length > 0) {
                const prevAvgDelay = prevDelays.reduce((sum, delay) => sum + delay.delayDays, 0) / prevDelays.length;
                const trendValue = ((avgDelay - prevAvgDelay) / prevAvgDelay) * 100;
                delayTrend = {
                    value: Math.abs(Math.round(trendValue)),
                    direction: trendValue > 0 ? 'up' : trendValue < 0 ? 'down' : 'neutral'
                };
            }
        }
        
        // 3. Calculer le taux de conformité
        const totalLots = filteredLots.length;
        const conformLots = filteredLots.filter(lot => lot.qualite === 'Conforme').length;
        const conformityRate = totalLots > 0 ? conformLots / totalLots : 0;
        
        // Calculer la tendance de conformité
        let conformityTrend = { value: 0, direction: 'neutral' };
        if (grouping !== 'custom' && totalLots > 0) {
            const prevPeriodLots = getPreviousPeriodData(lots, dateStart, dateEnd, grouping);
            const prevTotalLots = prevPeriodLots.length;
            const prevConformLots = prevPeriodLots.filter(lot => lot.qualite === 'Conforme').length;
            const prevConformityRate = prevTotalLots > 0 ? prevConformLots / prevTotalLots : 0;
            
            if (prevConformityRate > 0) {
                const trendValue = ((conformityRate - prevConformityRate) / prevConformityRate) * 100;
                conformityTrend = {
                    value: Math.abs(Math.round(trendValue)),
                    direction: trendValue > 0 ? 'up' : trendValue < 0 ? 'down' : 'neutral'
                };
            }
        }
        
        // Préparer les données pour les graphiques
        // Groupement des incidents par période
        const groupedIncidents = groupDataByPeriod(incidents, grouping, 'dateReception');
        const incidentsTrendData = {
            labels: Object.keys(groupedIncidents),
            values: Object.values(groupedIncidents).map(group => group.length)
        };
        
        // Répartition des incidents par type
        const incidentsByType = {};
        incidents.forEach(incident => {
            if (!incidentsByType[incident.type]) {
                incidentsByType[incident.type] = 0;
            }
            incidentsByType[incident.type]++;
        });
        
        // Groupement des délais par période
        const groupedDelays = groupDataByPeriod(delays, grouping, 'dateProduction');
        const delaysTrendData = {
            labels: Object.keys(groupedDelays),
            values: Object.values(groupedDelays).map(group => {
                const sum = group.reduce((total, delay) => total + delay.delayDays, 0);
                return group.length > 0 ? sum / group.length : 0;
            })
        };
        
        // Délais moyens par type MP
        const delaysByType = {};
        delays.forEach(delay => {
            if (!delaysByType[delay.type]) {
                delaysByType[delay.type] = { sum: 0, count: 0 };
            }
            delaysByType[delay.type].sum += delay.delayDays;
            delaysByType[delay.type].count++;
        });
        
        // Préparer les données de synthèse par période
        const summaryData = Object.keys(groupedIncidents).map(period => {
            const periodLots = groupedIncidents[period] || [];
            const periodDelays = groupedDelays[period] || [];
            const periodOfs = groupDataByPeriod(filteredOfs, grouping, 'date')[period] || [];
            
            const periodIncidents = periodLots.filter(lot => lot.qualite !== 'Conforme').length;
            const periodTotalLots = periodLots.length;
            const periodConformityRate = periodTotalLots > 0 ? 
                (periodTotalLots - periodIncidents) / periodTotalLots : 0;
            
            const periodAvgDelay = periodDelays.length > 0 ? 
                periodDelays.reduce((sum, delay) => sum + delay.delayDays, 0) / periodDelays.length : 0;
            
            return {
                period,
                incidentsCount: periodIncidents,
                avgDelay: periodAvgDelay,
                conformityRate: periodConformityRate,
                lotsReceived: periodTotalLots,
                ofCompleted: periodOfs.length
            };
        });
        
        // Retourner les données au format JSON
        res.json({
            incidentsCount,
            incidentsTrend,
            avgDelay,
            delayTrend,
            conformityRate,
            conformityTrend,
            incidentsTrendData,
            incidentsByType: {
                labels: Object.keys(incidentsByType),
                values: Object.values(incidentsByType)
            },
            delaysTrendData,
            delaysByType: {
                labels: Object.keys(delaysByType),
                values: Object.keys(delaysByType).map(type => delaysByType[type].sum / delaysByType[type].count)
            },
            incidentsDetails: incidents.map(incident => ({
                id: incident.id,
                type: incident.type,
                fournisseur: incident.fournisseur,
                dateReception: incident.dateReception,
                qualite: incident.qualite,
                commentaires: incident.commentaires
            })),
            delaysDetails: delays,
            summaryData
        });
        
    } catch (err) {
        console.error('Erreur dans la route /api/kpi:', err);
        res.status(500).json({ error: 'Erreur lors du calcul des KPI' });
    }
});

// Fonction utilitaire pour trouver l'OF associé à un lot
function findOfForLot(lotId, ofs) {
    return ofs.find(of => 
        of.items.some(item => item.lotId === lotId)
    );
}

// Fonction pour calculer les délais pour un ensemble de lots
function calculateDelays(lots, mouvements, ofs) {
    return lots.map(lot => {
        const lotMovements = mouvements.filter(m => m.lotId === lot.id);
        if (lotMovements.length > 0) {
            const firstMovement = lotMovements.reduce((earliest, current) => {
                return new Date(current.dateMouvement) < new Date(earliest.dateMouvement) ? current : earliest;
            });
            
            const delayDays = dateDiffInDays(lot.dateReception, firstMovement.dateMouvement);
            return {
                lotId: lot.id,
                type: lot.type,
                dateReception: lot.dateReception,
                dateProduction: firstMovement.dateMouvement,
                delayDays: delayDays,
                ofNumber: findOfForLot(lot.id, ofs)?.numero || 'N/A'
            };
        }
        return null;
    }).filter(Boolean);
}

// Fonction pour obtenir les données de la période précédente
function getPreviousPeriodData(lots, dateStart, dateEnd, grouping) {
    const startDate = new Date(dateStart);
    const endDate = new Date(dateEnd);
    const diffTime = endDate - startDate;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    let prevStartDate, prevEndDate;
    
    if (grouping === 'daily') {
        prevStartDate = new Date(startDate);
        prevStartDate.setDate(prevStartDate.getDate() - diffDays - 1);
        prevEndDate = new Date(startDate);
        prevEndDate.setDate(prevEndDate.getDate() - 1);
    } else if (grouping === 'weekly') {
        prevStartDate = new Date(startDate);
        prevStartDate.setDate(prevStartDate.getDate() - diffDays - 7);
        prevEndDate = new Date(startDate);
        prevEndDate.setDate(prevEndDate.getDate() - 1);
    } else { // monthly
        prevStartDate = new Date(startDate);
        prevStartDate.setMonth(prevStartDate.getMonth() - 1);
        prevEndDate = new Date(startDate);
        prevEndDate.setDate(prevEndDate.getDate() - 1);
    }
    
    return lots.filter(lot => {
        const lotDate = new Date(lot.dateReception);
        return lotDate >= prevStartDate && lotDate <= prevEndDate;
    });
}

module.exports = router;