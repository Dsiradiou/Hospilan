from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.core.exceptions import ValidationError
from rest_framework.views import APIView
from rest_framework import status
from datetime import date
from .generator import generer_planning
from .optimizer import optimiser_planning


from .models import (
    Staff, Role, Specialty, ContractType, Contract,
    Certification, StaffCertification,
    Service, CareUnit, ShiftType, Shift, ShiftAssignment,
    AbsenceType, Absence, Preference,
)
from .serializers import (
    StaffSerializer, RoleSerializer, SpecialtySerializer,
    ContractTypeSerializer, ContractSerializer, StaffCertificationSerializer,
    CertificationSerializer, ServiceSerializer, CareUnitSerializer,
    ShiftTypeSerializer, ShiftSerializer, ShiftAssignmentSerializer,
    AbsenceTypeSerializer, AbsenceSerializer, PreferenceSerializer,
)


class RoleViewSet(viewsets.ModelViewSet):
    queryset = Role.objects.all()
    serializer_class = RoleSerializer


class SpecialtyViewSet(viewsets.ModelViewSet):
    queryset = Specialty.objects.all()
    serializer_class = SpecialtySerializer


class ContractTypeViewSet(viewsets.ModelViewSet):
    queryset = ContractType.objects.all()
    serializer_class = ContractTypeSerializer


class CertificationViewSet(viewsets.ModelViewSet):
    queryset = Certification.objects.all()
    serializer_class = CertificationSerializer


class StaffViewSet(viewsets.ModelViewSet):
    queryset = Staff.objects.prefetch_related('roles', 'specialties').all()
    serializer_class = StaffSerializer

    @action(detail=True, methods=['get'])
    def contracts(self, request, pk=None):
        staff = self.get_object()
        contracts = Contract.objects.filter(staff=staff).select_related('contract_type')
        serializer = ContractSerializer(contracts, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def certifications(self, request, pk=None):
        staff = self.get_object()
        certs = StaffCertification.objects.filter(staff=staff).select_related('certification')
        serializer = StaffCertificationSerializer(certs, many=True)
        return Response(serializer.data)

    @action(detail=True, methods=['get'])
    def absences(self, request, pk=None):
        staff = self.get_object()
        absences = Absence.objects.filter(staff=staff).select_related('absence_type')
        serializer = AbsenceSerializer(absences, many=True)
        return Response(serializer.data)


class ContractViewSet(viewsets.ModelViewSet):
    queryset = Contract.objects.select_related('staff', 'contract_type').all()
    serializer_class = ContractSerializer


class StaffCertificationViewSet(viewsets.ModelViewSet):
    queryset = StaffCertification.objects.select_related('staff', 'certification').all()
    serializer_class = StaffCertificationSerializer


class ServiceViewSet(viewsets.ModelViewSet):
    queryset = Service.objects.all()
    serializer_class = ServiceSerializer


class CareUnitViewSet(viewsets.ModelViewSet):
    queryset = CareUnit.objects.select_related('service').all()
    serializer_class = CareUnitSerializer


class ShiftTypeViewSet(viewsets.ModelViewSet):
    queryset = ShiftType.objects.all()
    serializer_class = ShiftTypeSerializer


class ShiftViewSet(viewsets.ModelViewSet):
    queryset = Shift.objects.select_related('care_unit', 'shift_type').prefetch_related('required_certifications').all()
    serializer_class = ShiftSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        service_id = self.request.query_params.get('service')
        if service_id:
            qs = qs.filter(care_unit__service_id=service_id)
        return qs

    @action(detail=True, methods=['get'])
    def assignments(self, request, pk=None):
        shift = self.get_object()
        assignments = ShiftAssignment.objects.filter(shift=shift).select_related('staff')
        serializer = ShiftAssignmentSerializer(assignments, many=True)
        return Response(serializer.data)


class ShiftAssignmentViewSet(viewsets.ModelViewSet):
    queryset = ShiftAssignment.objects.select_related('shift', 'staff').all()
    serializer_class = ShiftAssignmentSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Appel de full_clean() pour déclencher toutes les contraintes dures
        instance = ShiftAssignment(**serializer.validated_data)
        try:
            instance.full_clean()
        except ValidationError as e:
            # On retourne les messages d'erreur clairs au frontend
            messages = []
            if hasattr(e, 'message_dict'):
                for field, errs in e.message_dict.items():
                    messages.extend(errs)
            else:
                messages = list(e.messages)
            return Response(
                {'detail': messages[0] if len(messages) == 1 else messages},
                status=status.HTTP_409_CONFLICT
            )

        instance.save()
        return Response(
            ShiftAssignmentSerializer(instance).data,
            status=status.HTTP_201_CREATED
        )


class AbsenceTypeViewSet(viewsets.ModelViewSet):
    queryset = AbsenceType.objects.all()
    serializer_class = AbsenceTypeSerializer


class AbsenceViewSet(viewsets.ModelViewSet):
    queryset = Absence.objects.select_related('staff', 'absence_type').all()
    serializer_class = AbsenceSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        staff_id = self.request.query_params.get('staff')
        if staff_id:
            qs = qs.filter(staff_id=staff_id)
        return qs
    
class PreferenceViewSet(viewsets.ModelViewSet):
    queryset = Preference.objects.select_related('staff').all()
    serializer_class = PreferenceSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        staff_id = self.request.query_params.get('staff')
        if staff_id:
            qs = qs.filter(staff_id=staff_id)
        return qs
    

class GeneratePlanningView(APIView):
    """
    POST /api/plannings/generate/
    """

    def post(self, request):

        date_debut_str = request.data.get('date_debut')
        date_fin_str   = request.data.get('date_fin')
        service_id     = request.data.get('service_id')

        if not date_debut_str or not date_fin_str:
            return Response(
                {'detail': 'Les champs date_debut et date_fin sont obligatoires.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            date_debut = date.fromisoformat(date_debut_str)
            date_fin   = date.fromisoformat(date_fin_str)
        except ValueError:
            return Response(
                {'detail': 'Format de date invalide. Utilise YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        if date_debut > date_fin:
            return Response(
                {'detail': 'date_debut doit être antérieure à date_fin.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        optimiser = request.data.get('optimiser', False)

        try:
            resultat = generer_planning(
                date_debut=date_debut,
                date_fin=date_fin,
                service_id=int(service_id) if service_id else None
            )
        except Exception as e:
            return Response(
                {'detail': f'Erreur lors de la génération : {str(e)}'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

        opt_info = None
        if optimiser and resultat['affectations_creees']:
            try:
                opt_info = optimiser_planning(resultat['affectations_creees'])
                resultat['score'] = opt_info['score']
            except Exception as e:
                opt_info = {'erreur': str(e)}

        nb_crees   = len(resultat['affectations_creees'])
        nb_manques = len(resultat['creneaux_non_pourvus'])

        reponse = {
            'affectations_creees':  resultat['affectations_creees'],
            'creneaux_non_pourvus': resultat['creneaux_non_pourvus'],
            'score':                resultat['score'],
            'message': (
                f"Planning généré : {nb_crees} affectation(s) créée(s), "
                f"{nb_manques} créneau(x) non pourvu(s)."
            )
        }

        if opt_info:
            reponse['optimisation'] = opt_info

        return Response(reponse, status=status.HTTP_201_CREATED)


class StatistiquesView(APIView):
    """
    GET /api/stats/?date_debut=2026-04-01&date_fin=2026-04-30

    Retourne un résumé du planning sur la période :
    - nombre de créneaux total
    - nombre de créneaux couverts (min_staff atteint)
    - nombre de créneaux sous-couverts
    - taux de couverture en %
    - charge par soignant (nombre d'affectations)
    - score de pénalité actuel
    """

    def get(self, request):
        date_debut_str = request.query_params.get('date_debut')
        date_fin_str   = request.query_params.get('date_fin')

        if not date_debut_str or not date_fin_str:
            return Response(
                {'detail': 'Les paramètres date_debut et date_fin sont obligatoires.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            date_debut = date.fromisoformat(date_debut_str)
            date_fin   = date.fromisoformat(date_fin_str)
        except ValueError:
            return Response(
                {'detail': 'Format invalide. Utilise YYYY-MM-DD.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # ── Créneaux sur la période ──────────────────────────────────────
        from .models import ShiftAssignment
        from .scoring import calculer_score

        shifts = Shift.objects.filter(
            start_datetime__date__gte=date_debut,
            start_datetime__date__lte=date_fin
        ).prefetch_related('assignments')

        total_creneaux    = 0
        creneaux_couverts = 0
        creneaux_sous     = []

        for shift in shifts:
            total_creneaux += 1
            nb_aff = shift.assignments.count()
            if nb_aff >= shift.min_staff:
                creneaux_couverts += 1
            else:
                creneaux_sous.append({
                    'shift_id':   shift.id,
                    'date':       shift.start_datetime.date(),
                    'care_unit':  shift.care_unit.name,
                    'min_staff':  shift.min_staff,
                    'affectes':   nb_aff,
                    'manquants':  shift.min_staff - nb_aff,
                })

        taux = round(creneaux_couverts / total_creneaux * 100, 1) if total_creneaux else 0

        # ── Charge par soignant ──────────────────────────────────────────
        from django.db.models import Count
        charge = (
            ShiftAssignment.objects
            .filter(
                shift__start_datetime__date__gte=date_debut,
                shift__start_datetime__date__lte=date_fin
            )
            .values('staff__id', 'staff__first_name', 'staff__last_name')
            .annotate(nb_gardes=Count('id'))
            .order_by('-nb_gardes')
        )

        charge_list = [
            {
                'staff_id':   c['staff__id'],
                'nom':        f"{c['staff__first_name']} {c['staff__last_name']}",
                'nb_gardes':  c['nb_gardes'],
            }
            for c in charge
        ]

        # ── Score actuel du planning ─────────────────────────────────────
        affectations = list(
            ShiftAssignment.objects
            .filter(
                shift__start_datetime__date__gte=date_debut,
                shift__start_datetime__date__lte=date_fin
            )
            .select_related('staff', 'shift__shift_type', 'shift__care_unit')
        )
        score = calculer_score(affectations) if affectations else {'score_total': 0, 'detail': {}}

        return Response({
            'periode': {'debut': date_debut_str, 'fin': date_fin_str},
            'creneaux': {
                'total':         total_creneaux,
                'couverts':      creneaux_couverts,
                'taux':          taux,
                'sous_couverts': creneaux_sous,
            },
            'charge_par_soignant': charge_list,
            'score': score,
        })
