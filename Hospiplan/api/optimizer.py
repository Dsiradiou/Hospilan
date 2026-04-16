"""
api/optimizer.py
================
Métaheuristique de recherche locale par échanges — Phase 3.

Améliore un planning existant en essayant d'échanger des affectations
entre soignants pour réduire le score de pénalité.

Stratégie : hill-climbing avec échanges (swap).
On itère sur toutes les paires d'affectations et on garde
les échanges qui améliorent le score, jusqu'à convergence.
"""

from datetime import timedelta
from django.db.models import Q
from .models import (
    Contract, Absence, StaffCertification,
    ShiftAssignment
)
from .scoring import calculer_score


def _soignant_peut_faire_shift(staff, shift, exclure_aff_id=None):
    """
    Vérifie qu'un soignant peut légalement être affecté à un shift.
    exclure_aff_id : ID de l'affectation à ignorer (celle qu'on échange).
    """
    # Contrat actif
    contrat = Contract.objects.filter(
        staff=staff,
        start_date__lte=shift.start_datetime.date(),
    ).filter(
        Q(end_date__isnull=True) | Q(end_date__gte=shift.start_datetime.date())
    ).first()

    if not contrat:
        return False

    # Nuit autorisée
    if shift.shift_type.is_night_shift and not contrat.contract_type.night_shift_allowed:
        return False

    # Pas d'absence
    absent = Absence.objects.filter(
        staff=staff,
        start_date__lte=shift.start_datetime.date(),
        expected_end_date__gte=shift.start_datetime.date()
    ).exists()

    if absent:
        return False

    # Pas de chevauchement (en excluant l'affectation en cours d'échange)
    qs = ShiftAssignment.objects.filter(
        staff=staff,
        shift__start_datetime__lt=shift.end_datetime,
        shift__end_datetime__gt=shift.start_datetime
    )
    if exclure_aff_id:
        qs = qs.exclude(id=exclure_aff_id)

    if qs.exists():
        return False

    # Certifications requises non expirées
    for cert in shift.required_certifications.all():
        staff_cert = StaffCertification.objects.filter(
            staff=staff, certification=cert
        ).first()

        if not staff_cert:
            return False
        if staff_cert.expiration_date and \
           staff_cert.expiration_date < shift.start_datetime.date():
            return False

    # Repos après garde de nuit
    derniere_garde = ShiftAssignment.objects.filter(
        staff=staff,
        shift__end_datetime__lte=shift.start_datetime
    ).exclude(id=exclure_aff_id).order_by('-shift__end_datetime').first()

    if derniere_garde and derniere_garde.shift.shift_type.is_night_shift:
        repos = shift.start_datetime - derniere_garde.shift.end_datetime
        if repos < timedelta(hours=11):
            return False

    return True


def _echange_valide(aff1, aff2):
    """
    Vérifie que aff1.staff peut faire aff2.shift
    ET que aff2.staff peut faire aff1.shift.
    """
    return (
        _soignant_peut_faire_shift(aff1.staff, aff2.shift, exclure_aff_id=aff1.id)
        and
        _soignant_peut_faire_shift(aff2.staff, aff1.shift, exclure_aff_id=aff2.id)
    )


def optimiser_planning(affectation_ids, max_iterations=50):
    """
    Améliore un planning par échanges successifs.

    Paramètres :
        affectation_ids — liste d'IDs d'affectations à optimiser
        max_iterations  — nombre max de passes (défaut : 50)

    Retourne :
        {
            'ameliorations': 3,
            'score_initial': 42,
            'score_final':   18,
            'score': { 'score_total': 18, 'detail': {...} }
        }
    """
    affectations = list(
        ShiftAssignment.objects.filter(id__in=affectation_ids)
        .select_related('staff', 'shift__shift_type', 'shift__care_unit')
        .prefetch_related('shift__required_certifications')
    )

    if len(affectations) < 2:
        score = calculer_score(affectations)
        return {
            'ameliorations': 0,
            'score_initial': score['score_total'],
            'score_final':   score['score_total'],
            'score':         score
        }

    score_initial = calculer_score(affectations)['score_total']
    ameliorations = 0

    for iteration in range(max_iterations):
        amelioration_trouvee = False

        for i in range(len(affectations)):
            for j in range(i + 1, len(affectations)):
                aff1 = affectations[i]
                aff2 = affectations[j]

                # Même soignant → échange inutile
                if aff1.staff_id == aff2.staff_id:
                    continue

                # Échange illégal → on passe
                if not _echange_valide(aff1, aff2):
                    continue

                # Score avant échange
                score_avant = calculer_score(affectations)['score_total']

                # Simuler l'échange en mémoire
                aff1.staff, aff2.staff = aff2.staff, aff1.staff
                aff1.staff_id, aff2.staff_id = aff2.staff_id, aff1.staff_id

                # Score après échange
                score_apres = calculer_score(affectations)['score_total']

                if score_apres < score_avant:
                    # Amélioration → sauvegarder en base
                    ShiftAssignment.objects.filter(id=aff1.id).update(staff=aff1.staff)
                    ShiftAssignment.objects.filter(id=aff2.id).update(staff=aff2.staff)
                    ameliorations += 1
                    amelioration_trouvee = True
                else:
                    # Pas d'amélioration → annuler l'échange en mémoire
                    aff1.staff, aff2.staff = aff2.staff, aff1.staff
                    aff1.staff_id, aff2.staff_id = aff2.staff_id, aff1.staff_id

        # Optimum local atteint → inutile de continuer
        if not amelioration_trouvee:
            break

    score_final = calculer_score(affectations)

    return {
        'ameliorations': ameliorations,
        'score_initial': score_initial,
        'score_final':   score_final['score_total'],
        'score':         score_final
    }