from rest_framework import serializers
from .models import (
    Staff, Role, Specialty, ContractType, Contract,
    Certification, StaffCertification,
    Service, CareUnit, ShiftType, Shift, ShiftAssignment,
    AbsenceType, Absence, Preference,
)


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = '__all__'


class SpecialtySerializer(serializers.ModelSerializer):
    class Meta:
        model = Specialty
        fields = '__all__'


class ContractTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContractType
        fields = '__all__'


class CertificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Certification
        fields = '__all__'


class ContractSerializer(serializers.ModelSerializer):
    contract_type_name = serializers.CharField(source='contract_type.name', read_only=True)

    class Meta:
        model = Contract
        fields = '__all__'


class StaffCertificationSerializer(serializers.ModelSerializer):
    certification_name = serializers.CharField(source='certification.name', read_only=True)

    class Meta:
        model = StaffCertification
        fields = '__all__'


class StaffSerializer(serializers.ModelSerializer):
    roles = RoleSerializer(many=True, read_only=True)
    role_ids = serializers.PrimaryKeyRelatedField(
        queryset=Role.objects.all(), many=True, write_only=True, source='roles', required=False
    )
    specialties = SpecialtySerializer(many=True, read_only=True)
    specialty_ids = serializers.PrimaryKeyRelatedField(
        queryset=Specialty.objects.all(), many=True, write_only=True, source='specialties', required=False
    )

    class Meta:
        model = Staff
        fields = [
            'id', 'first_name', 'last_name', 'email', 'phone',
            'is_active', 'created_at',
            'roles', 'role_ids', 'specialties', 'specialty_ids',
        ]


class ServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = '__all__'


class CareUnitSerializer(serializers.ModelSerializer):
    service_name = serializers.CharField(source='service.name', read_only=True)

    class Meta:
        model = CareUnit
        fields = '__all__'


class ShiftTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShiftType
        fields = '__all__'


class ShiftSerializer(serializers.ModelSerializer):
    care_unit_name = serializers.CharField(source='care_unit.name', read_only=True)
    shift_type_name = serializers.CharField(source='shift_type.name', read_only=True)
    required_certifications = CertificationSerializer(many=True, read_only=True)
    required_certification_ids = serializers.PrimaryKeyRelatedField(
        queryset=Certification.objects.all(), many=True,
        write_only=True, source='required_certifications', required=False
    )

    class Meta:
        model = Shift
        fields = [
            'id', 'care_unit', 'care_unit_name', 'shift_type', 'shift_type_name',
            'start_datetime', 'end_datetime', 'min_staff', 'max_staff',
            'required_certifications', 'required_certification_ids',
        ]


class ShiftAssignmentSerializer(serializers.ModelSerializer):
    staff_name = serializers.SerializerMethodField()
    shift_info = serializers.SerializerMethodField()

    class Meta:
        model = ShiftAssignment
        fields = ['id', 'shift', 'staff', 'assigned_at', 'staff_name', 'shift_info']

    def get_staff_name(self, obj):
        return f"{obj.staff.first_name} {obj.staff.last_name}"

    def get_shift_info(self, obj):
        return {
            'care_unit': obj.shift.care_unit.name,
            'type': obj.shift.shift_type.name,
            'start': obj.shift.start_datetime,
            'end': obj.shift.end_datetime,
        }


class AbsenceTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = AbsenceType
        fields = '__all__'


class AbsenceSerializer(serializers.ModelSerializer):
    staff_name = serializers.SerializerMethodField()
    absence_type_name = serializers.CharField(source='absence_type.name', read_only=True)

    class Meta:
        model = Absence
        fields = '__all__'

    def get_staff_name(self, obj):
        return f"{obj.staff.first_name} {obj.staff.last_name}"

class PreferenceSerializer(serializers.ModelSerializer):
    staff_name = serializers.SerializerMethodField()

    class Meta:
        model   = Preference
        fields  = ['id', 'staff', 'staff_name', 'description',
                   'is_hard_constraint', 'start_date', 'end_date', 'created_at']
        read_only_fields = ['created_at']

    def get_staff_name(self, obj):
        return f"{obj.staff.first_name} {obj.staff.last_name}"