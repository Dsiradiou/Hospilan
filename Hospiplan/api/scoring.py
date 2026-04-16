"""
api/scoring.py
==============
Fonction objectif de la Phase 3.

Ce fichier calcule un score de pénalité pour un ensemble d'affectations.
Plus le score est bas, meilleur est le planning.

Aucune modification de la base de données n'est faite ici.
Ce fichier ne fait que LIRE et CALCULER.
"""

from collections import defaultdict
from .models import Preference


# ─────────────────────────────────────────────────────────────────────────────
# POIDS DES PÉNALITÉS
# Chaque nombre représente le coût d'une violation de la contrainte molle.
# Tu peux les ajuster selon les priorités de l'hôpital.
# Un poids élevé = cette contrainte est très importante à respecter.
# ─────────────────────────────────────────────────────────────────────────────
POIDS = {
    'nuits_consecutives':  10,  # par nuit au-delà du maximum autorisé
    'preference_violee':    8,  # par préférence souple non respectée
    'desequilibre_charge':  5,  # par garde d'écart à la moyenne du groupe
    'changement_service':   6,  # par service supplémentaire dans la même semaine
    'weekend_inequitable':  7,  # par week-end au-delà de la moyenne du groupe
}

# Nombre maximum de nuits consécutives autorisées.
# Idéalement, cette valeur serait chargée depuis api_rule (RULE_MAX_NIGHTS).
MAX_NUITS_CONSECUTIVES = 3


# ─────────────────────────────────────────────────────────────────────────────
# FONCTION PRINCIPALE
# ─────────────────────────────────────────────────────────────────────────────

def calculer_score(affectations):
    """
    Calcule le score de pénalité total d'un planning.

    Paramètre :
        affectations — liste d'objets ShiftAssignment, chargés avec leurs
                       relations (shift, shift_type, care_unit, staff).

    Retourne un dictionnaire :
        {
            'score_total': 42,
            'detail': {
                'nuits_consecutives': 2,
                'preference_violee': 1,
                'desequilibre_charge': 4,
                'changement_service': 0,
                'weekend_inequitable': 1
            }
        }

    Exemple d'utilisation depuis le shell Django :
        from api.models import ShiftAssignment
        from api.scoring import calculer_score

        aff = ShiftAssignment.objects.select_related(
            'staff', 'shift__shift_type', 'shift__care_unit'
        ).all()
        print(calculer_score(list(aff)))
    """

    score_total = 0

    # Ce dictionnaire accumule le nombre de violations par catégorie.
    # defaultdict(int) crée automatiquement une clé à 0 si elle n'existe pas.
    detail = defaultdict(int)

    # ── Regrouper les affectations par soignant ──────────────────────────────
    # On construit un dictionnaire : { staff_id → [liste de ses affectations] }
    # Cela permet d'analyser le planning de chaque soignant individuellement.
    par_soignant = defaultdict(list)
    for aff in affectations:
        par_soignant[aff.staff_id].append(aff)

    # ── Pénalités calculées soignant par soignant ────────────────────────────
    for staff_id, aff_list in par_soignant.items():

        # Trier les affectations par ordre chronologique.
        # Indispensable pour détecter les nuits consécutives correctement.
        aff_list.sort(key=lambda a: a.shift.start_datetime)

        # Contrainte 1 : nuits consécutives trop longues
        score_total += _penalite_nuits_consecutives(aff_list, detail)

        # Contrainte 2 : préférences de créneaux non respectées
        score_total += _penalite_preferences(aff_list, staff_id, detail)

        # Contrainte 3 : changements de service dans la même semaine
        score_total += _penalite_changement_service(aff_list, detail)

    # ── Pénalités calculées sur l'ensemble du groupe ─────────────────────────
    # Ces contraintes comparent les soignants entre eux,
    # donc on ne peut les calculer qu'après avoir tout regroupé.

    # Contrainte 4 : déséquilibre du nombre total de gardes
    score_total += _penalite_desequilibre_charge(par_soignant, detail)

    # Contrainte 5 : week-ends inéquitablement répartis
    score_total += _penalite_weekends(par_soignant, detail)

    return {
        'score_total': score_total,
        'detail': dict(detail)
    }


# ─────────────────────────────────────────────────────────────────────────────
# SOUS-FONCTIONS DE PÉNALITÉ
# Chacune correspond à une contrainte molle précise.
# Elles reçoivent toutes `detail` en paramètre pour y enregistrer
# le nombre de violations, utile pour l'affichage dans le frontend.
# ─────────────────────────────────────────────────────────────────────────────

def _penalite_nuits_consecutives(aff_list, detail):
    """
    Contrainte molle : éviter plus de MAX_NUITS_CONSECUTIVES nuits de suite.

    Algorithme :
        On parcourt les affectations dans l'ordre chronologique.
        On maintient un compteur de nuits consécutives.
        Dès qu'une garde n'est pas de nuit, on remet le compteur à 0.
        Chaque nuit au-delà du maximum ajoute une pénalité.

    Exemple :
        Soignant avec gardes : matin, nuit, nuit, nuit, nuit, matin
        → 4 nuits consécutives, maximum = 3
        → 1 violation → pénalité = 1 × POIDS['nuits_consecutives'] = 10
    """
    penalite = 0
    nuits_consecutives = 0

    for aff in aff_list:
        if aff.shift.shift_type.is_night_shift:
            nuits_consecutives += 1
            # On pénalise seulement les nuits AU-DELÀ du maximum
            if nuits_consecutives > MAX_NUITS_CONSECUTIVES:
                penalite += POIDS['nuits_consecutives']
                detail['nuits_consecutives'] += 1
        else:
            # Une garde non-nocturne réinitialise la séquence
            nuits_consecutives = 0

    return penalite


def _penalite_preferences(aff_list, staff_id, detail):
    """
    Contrainte molle : respecter les préférences de créneaux déclarées.

    On récupère les préférences SOUPLES du soignant (is_hard_constraint=False).
    Les préférences dures sont déjà gérées en Phase 2 — elles bloquent
    l'affectation, donc elles n'arrivent jamais ici.

    On détecte la violation en cherchant des mots-clés dans la description
    de la préférence. C'est une approche simple mais fonctionnelle.

    Exemples de descriptions reconnues :
        "refuse les nuits"       → pénalisé si garde de nuit affectée
        "préfère les matins"     → pénalisé si garde d'après-midi ou nuit
        "pas de week-end"        → pénalisé si garde samedi ou dimanche
    """
    penalite = 0

    # Charger les préférences souples du soignant depuis la base
    preferences = Preference.objects.filter(
        staff_id=staff_id,
        is_hard_constraint=False
    )

    for aff in aff_list:
        # weekday() : 0 = lundi, 1 = mardi, ..., 5 = samedi, 6 = dimanche
        est_nuit = aff.shift.shift_type.is_night_shift
        est_matin = aff.shift.start_datetime.hour < 12
        est_weekend = aff.shift.start_datetime.weekday() >= 5

        for pref in preferences:
            desc = pref.description.lower() if pref.description else ''

            # Le soignant refuse les nuits
            if ('nuit' in desc or 'nuits' in desc) and est_nuit:
                penalite += POIDS['preference_violee']
                detail['preference_violee'] += 1

            # Le soignant préfère les matins (pénalisé si affecté autrement)
            elif 'matin' in desc and not est_matin:
                penalite += POIDS['preference_violee']
                detail['preference_violee'] += 1

            # Le soignant refuse les week-ends
            elif 'week-end' in desc and est_weekend:
                penalite += POIDS['preference_violee']
                detail['preference_violee'] += 1

    return penalite


def _penalite_changement_service(aff_list, detail):
    """
    Contrainte molle : éviter qu'un soignant change de service
    plusieurs fois dans une même semaine.

    Algorithme :
        On regroupe les affectations par numéro de semaine ISO.
        Pour chaque semaine, on compte combien de services différents
        le soignant a fréquentés.
        Chaque service supplémentaire (au-delà du premier) est pénalisé.

    Exemple :
        Semaine 15 : Urgences, Cardiologie, Urgences
        → 2 services distincts → 1 changement → pénalité = 6
    """
    penalite = 0

    # Pour chaque semaine, collecter les services distincts fréquentés.
    # isocalendar() retourne (année, numéro_semaine, jour_semaine).
    par_semaine = defaultdict(set)
    for aff in aff_list:
        semaine = aff.shift.start_datetime.isocalendar()[1]
        service_id = aff.shift.care_unit.service_id
        par_semaine[semaine].add(service_id)

    for semaine, services in par_semaine.items():
        nb_changements = len(services) - 1  # 1 service = 0 changement
        if nb_changements > 0:
            penalite += nb_changements * POIDS['changement_service']
            detail['changement_service'] += nb_changements

    return penalite


def _penalite_desequilibre_charge(par_soignant, detail):
    """
    Contrainte molle : équilibrer le nombre de gardes entre soignants.

    Algorithme :
        On calcule le nombre moyen de gardes sur l'ensemble des soignants.
        Chaque soignant dont l'écart à la moyenne dépasse 1 est pénalisé,
        proportionnellement à cet écart.

    La tolérance de 1 évite de pénaliser des écarts minuscules
    (il est impossible d'avoir exactement la même charge pour tous).

    Exemple :
        Soignants : Ahmed=8, Malak=8, Youssef=8, Karim=4
        Moyenne = 7  |  Karim écart = 3  → violations = 3-1 = 2
        pénalité = 2 × 5 = 10
    """
    penalite = 0

    nb_gardes_par_soignant = {
        staff_id: len(aff_list)
        for staff_id, aff_list in par_soignant.items()
    }

    if not nb_gardes_par_soignant:
        return 0

    valeurs = list(nb_gardes_par_soignant.values())
    moyenne = sum(valeurs) / len(valeurs)

    for staff_id, nb in nb_gardes_par_soignant.items():
        ecart = abs(nb - moyenne)
        # On accepte 1 garde d'écart sans pénalité (tolérance)
        violations = max(0, ecart - 1)
        if violations > 0:
            penalite += int(violations) * POIDS['desequilibre_charge']
            detail['desequilibre_charge'] += int(violations)

    return penalite


def _penalite_weekends(par_soignant, detail):
    """
    Contrainte molle : répartir équitablement les week-ends travaillés.

    Même logique que le déséquilibre de charge, mais appliquée
    uniquement aux gardes du samedi (weekday=5) et dimanche (weekday=6).

    On pénalise seulement ceux qui DÉPASSENT la moyenne,
    pas ceux en dessous (ils sont avantagés, pas pénalisés).

    Exemple :
        Ahmed=4 WE, Malak=4, Youssef=4, Karim=1
        Moyenne = 3.25
        Ahmed/Malak/Youssef : écart = 0.75 → violations = 0 (< 1, tolérance)
        Karim : écart négatif → 0
        → Pas de pénalité dans ce cas
    """
    penalite = 0

    weekends_par_soignant = {}
    for staff_id, aff_list in par_soignant.items():
        nb_weekends = sum(
            1 for aff in aff_list
            if aff.shift.start_datetime.weekday() >= 5
        )
        weekends_par_soignant[staff_id] = nb_weekends

    if not weekends_par_soignant:
        return 0

    valeurs = list(weekends_par_soignant.values())
    moyenne = sum(valeurs) / len(valeurs)

    for staff_id, nb in weekends_par_soignant.items():
        # On ne pénalise que ceux AU-DESSUS de la moyenne
        ecart = nb - moyenne
        violations = max(0, ecart - 1)
        if violations > 0:
            penalite += int(violations) * POIDS['weekend_inequitable']
            detail['weekend_inequitable'] += int(violations)

    return penalite
