"""
api/generator.py
================
Heuristique gloutonne — Phase 3.

Génère automatiquement un planning admissible (aucune contrainte
dure violée) en minimisant les contraintes molles via le scoring.

Stratégie : "least-loaded" — à chaque créneau, on affecte
le soignant éligible dont l'ajout produit le score le plus bas.
"""

from datetime import timedelta
from django.db.models import Q
from .models import (
    Staff, Contract, Absence, StaffCertification,
    Shift, ShiftAssignment
)
from .scoring import calculer_score


# ─────────────────────────────────────────────────────────────────────────────
# OBJET DE SIMULATION
# Représente une affectation en mémoire, avant sauvegarde en base.
# Permet au scoring de l'évaluer sans toucher à PostgreSQL.
# ─────────────────────────────────────────────────────────────────────────────

class _AffectationSimulee:
    def __init__(self, staff, shift):
        self.staff_id = staff.id
        self.staff = staff
        self.shift = shift


def _affectation_simulee(staff, shift):
    return _AffectationSimulee(staff, shift)


# ─────────────────────────────────────────────────────────────────────────────
# FONCTION 1 — FILTRE DES CONTRAINTES DURES
# ─────────────────────────────────────────────────────────────────────────────

def trouver_eligibles(shift, affectations_en_cours):
    """
    Retourne la liste des soignants légalement affectables à ce créneau.
    Reproduit les vérifications de full_clean() mais en mode filtre
    (pas d'exception, juste inclusion/exclusion de la liste).
    """
    candidats = []

    for staff in Staff.objects.filter(is_active=True):

        # Vérification 1 : contrat actif à la date de la garde
        contrat = Contract.objects.filter(
            staff=staff,
            start_date__lte=shift.start_datetime.date(),
        ).filter(
            Q(end_date__isnull=True) | Q(end_date__gte=shift.start_datetime.date())
        ).first()

        if not contrat:
            continue

        # Vérification 2 : garde de nuit autorisée par le contrat
        if shift.shift_type.is_night_shift and not contrat.contract_type.night_shift_allowed:
            continue

        # Vérification 3 : absence déclarée sur cette date
        absent = Absence.objects.filter(
            staff=staff,
            start_date__lte=shift.start_datetime.date(),
            expected_end_date__gte=shift.start_datetime.date()
        ).exists()

        if absent:
            continue

        # Vérification 4a : chevauchement dans la base de données
        chevauchement_bdd = ShiftAssignment.objects.filter(
            staff=staff,
            shift__start_datetime__lt=shift.end_datetime,
            shift__end_datetime__gt=shift.start_datetime
        ).exists()

        if chevauchement_bdd:
            continue

        # Vérification 4b : chevauchement dans les affectations en cours
        chevauchement_cours = any(
            aff.staff_id == staff.id and
            aff.shift.start_datetime < shift.end_datetime and
            aff.shift.end_datetime > shift.start_datetime
            for aff in affectations_en_cours
        )

        if chevauchement_cours:
            continue

        # Vérification 5 : certifications requises non expirées
        eligible_certs = True
        for cert in shift.required_certifications.all():
            staff_cert = StaffCertification.objects.filter(
                staff=staff,
                certification=cert
            ).first()

            if not staff_cert:
                eligible_certs = False
                break

            if staff_cert.expiration_date and \
               staff_cert.expiration_date < shift.start_datetime.date():
                eligible_certs = False
                break

        if not eligible_certs:
            continue

        # Vérification 6 : repos de 11h après une garde de nuit
        derniere_garde = ShiftAssignment.objects.filter(
            staff=staff,
            shift__end_datetime__lte=shift.start_datetime
        ).order_by('-shift__end_datetime').first()

        if derniere_garde and derniere_garde.shift.shift_type.is_night_shift:
            repos = shift.start_datetime - derniere_garde.shift.end_datetime
            if repos < timedelta(hours=11):
                continue

        candidats.append(staff)

    return candidats


# ─────────────────────────────────────────────────────────────────────────────
# FONCTION 2 — SÉLECTION DU MEILLEUR CANDIDAT
# ─────────────────────────────────────────────────────────────────────────────

def choisir_meilleur(candidats, shift, affectations_en_cours):
    """
    Parmi les soignants éligibles, choisit celui dont l'affectation
    produit le score de pénalité le plus bas (stratégie least-loaded).
    Retourne None si la liste est vide.
    """
    if not candidats:
        return None

    meilleur_staff = None
    meilleur_score = float('inf')

    for staff in candidats:
        simulation = affectations_en_cours + [_affectation_simulee(staff, shift)]
        score = calculer_score(simulation)['score_total']

        if score < meilleur_score:
            meilleur_score = score
            meilleur_staff = staff

    return meilleur_staff


# ─────────────────────────────────────────────────────────────────────────────
# FONCTION 3 — ORCHESTRATION PRINCIPALE
# ─────────────────────────────────────────────────────────────────────────────

def generer_planning(date_debut, date_fin, service_id=None):
    """
    Génère un planning pour la période donnée.

    Paramètres :
        date_debut  — objet date Python (ex: date(2026, 4, 14))
        date_fin    — objet date Python (ex: date(2026, 4, 20))
        service_id  — int optionnel, filtre sur un service précis

    Retourne :
        {
            'affectations_creees': [1, 2, 3, ...],
            'creneaux_non_pourvus': [12, 15, ...],
            'score': { 'score_total': 32, 'detail': {...} }
        }
    """
    shifts = Shift.objects.filter(
        start_datetime__date__gte=date_debut,
        start_datetime__date__lte=date_fin
    ).select_related(
        'shift_type', 'care_unit__service'
    ).prefetch_related(
        'required_certifications'
    ).order_by('start_datetime')

    if service_id:
        shifts = shifts.filter(care_unit__service_id=service_id)

    affectations_creees = []
    creneaux_non_pourvus = []
    affectations_en_cours = []

    for shift in shifts:
        deja_affectes = ShiftAssignment.objects.filter(shift=shift).count()
        postes_restants = shift.min_staff - deja_affectes

        if postes_restants <= 0:
            continue

        for _ in range(postes_restants):
            eligibles = trouver_eligibles(shift, affectations_en_cours)

            if not eligibles:
                creneaux_non_pourvus.append(shift.id)
                break

            meilleur = choisir_meilleur(eligibles, shift, affectations_en_cours)

            if not meilleur:
                creneaux_non_pourvus.append(shift.id)
                break

            nouvelle_aff = ShiftAssignment.objects.create(
                staff=meilleur,
                shift=shift
            )
            affectations_creees.append(nouvelle_aff)
            affectations_en_cours.append(_affectation_simulee(meilleur, shift))

    score_final = calculer_score(affectations_en_cours)

    return {
        'affectations_creees': [a.id for a in affectations_creees],
        'creneaux_non_pourvus': list(set(creneaux_non_pourvus)),
        'score': score_final
    }