from rest_framework.routers import DefaultRouter
from .views import (
    StaffViewSet, RoleViewSet, SpecialtyViewSet,
    ContractTypeViewSet, ContractViewSet, StaffCertificationViewSet,
    CertificationViewSet, ServiceViewSet, CareUnitViewSet,
    ShiftTypeViewSet, ShiftViewSet, ShiftAssignmentViewSet,
    AbsenceTypeViewSet, AbsenceViewSet, PreferenceViewSet,StatistiquesView,
)
from django.urls import path
from .views import GeneratePlanningView

router = DefaultRouter()
router.register(r'staff', StaffViewSet)
router.register(r'roles', RoleViewSet)
router.register(r'specialties', SpecialtyViewSet)
router.register(r'contract-types', ContractTypeViewSet)
router.register(r'contracts', ContractViewSet)
router.register(r'staff-certifications', StaffCertificationViewSet)
router.register(r'certifications', CertificationViewSet)
router.register(r'services', ServiceViewSet)
router.register(r'care-units', CareUnitViewSet)
router.register(r'shift-types', ShiftTypeViewSet)
router.register(r'shifts', ShiftViewSet)
router.register(r'assignments', ShiftAssignmentViewSet)
router.register(r'absence-types', AbsenceTypeViewSet)
router.register(r'absences', AbsenceViewSet)
router.register(r'preferences', PreferenceViewSet)

urlpatterns = router.urls
urlpatterns += [
    path('plannings/generate/', GeneratePlanningView.as_view(), name='generate-planning'),
    path('stats/', StatistiquesView.as_view(), name='statistiques'),
]