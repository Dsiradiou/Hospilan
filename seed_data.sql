-- ============================================================
--  HospiPlan — Script de peuplement de la base de données
--  Hôpital Al Amal · Données de test
--  À exécuter APRÈS python manage.py migrate
-- ============================================================

-- ── 1. RÔLES ─────────────────────────────────────────────────
INSERT INTO api_role (name) VALUES
  ('Médecin'),
  ('Infirmier(e)'),
  ('Aide-soignant(e)'),
  ('Sage-femme'),
  ('Cadre de santé');

-- ── 2. SPÉCIALITÉS ───────────────────────────────────────────
INSERT INTO api_specialty (name, parent_id) VALUES
  ('Cardiologie',      NULL),
  ('Pédiatrie',        NULL),
  ('Urgences',         NULL),
  ('Chirurgie',        NULL),
  ('Réanimation',      NULL),
  ('Cardiologie interventionnelle', 1),
  ('Pédiatrie néonatale',           2);

-- ── 3. TYPES DE CONTRAT ──────────────────────────────────────
INSERT INTO api_contracttype (name, max_hours_per_week, leave_days_per_year, night_shift_allowed) VALUES
  ('CDI temps plein',   39, 25, true),
  ('CDI mi-temps',      19, 25, false),
  ('CDD',               39, 20, true),
  ('Intérim',           35, 0,  true),
  ('Stage',             35, 0,  false);

-- ── 4. CERTIFICATIONS ────────────────────────────────────────
INSERT INTO api_certification (name) VALUES
  ('RCP — Réanimation Cardio-Pulmonaire'),
  ('AFGSU — Attestation de Formation aux Gestes et Soins d''Urgence'),
  ('Prise en charge pédiatrique'),
  ('Gestion des urgences obstétricales'),
  ('Manipulation équipements de réanimation');

-- ── 5. SERVICES ──────────────────────────────────────────────
INSERT INTO api_service (name, manager_id, bed_capacity, criticality_level) VALUES
  ('Urgences',       NULL, 20, 5),
  ('Cardiologie',    NULL, 30, 4),
  ('Pédiatrie',      NULL, 25, 4),
  ('Maternité',      NULL, 20, 3),
  ('Réanimation',    NULL, 10, 5);

-- ── 6. UNITÉS DE SOINS ───────────────────────────────────────
INSERT INTO api_careunit (service_id, name) VALUES
  (1, 'Accueil Urgences'),
  (1, 'Déchocage'),
  (2, 'Cardio Soins Intensifs'),
  (2, 'Cardio Hospitalisation'),
  (3, 'Pédiatrie Générale'),
  (3, 'Néonatologie'),
  (4, 'Salle d''accouchement'),
  (4, 'Suites de couches'),
  (5, 'Réa Adulte'),
  (5, 'Réa Néonatale');

-- ── 7. TYPES DE GARDES ───────────────────────────────────────
INSERT INTO api_shifttype (name, duration_hours, requires_rest_after, is_night_shift) VALUES
  ('Garde Matin',        8,  false, false),
  ('Garde Après-midi',   8,  false, false),
  ('Garde Nuit',         10, true,  true),
  ('Astreinte',          12, false, false),
  ('Garde Week-end',     12, false, false);

-- ── 8. PERSONNEL SOIGNANT ────────────────────────────────────
INSERT INTO api_staff (first_name, last_name, email, phone, is_active, created_at) VALUES
  ('Ahmed',    'Bennani',  'ahmed.bennani@alaama.ma',   '0661234567', true,  '2019-01-01'),
  ('Malak',    'Fassi',    'malak.fassi@alaama.ma',     '0662345678', true,  '2020-03-01'),
  ('Youssef',  'Idrissi',  'youssef.idrissi@alaama.ma', '0663456789', true,  '2018-06-15'),
  ('Fatima',   'Chraibi',  'fatima.chraibi@alaama.ma',  '0664567890', true,  '2021-09-01'),
  ('Karim',    'Benjelloun','karim.benjelloun@alaama.ma','0665678901', true,  '2017-04-10'),
  ('Nadia',    'Alaoui',   'nadia.alaoui@alaama.ma',    '0666789012', true,  '2022-01-15'),
  ('Omar',     'Tazi',     'omar.tazi@alaama.ma',       '0667890123', true,  '2016-11-20'),
  ('Zineb',    'Lahlou',   'zineb.lahlou@alaama.ma',    '0668901234', false, '2023-02-01');

-- ── 9. CONTRATS ──────────────────────────────────────────────
INSERT INTO api_contract (staff_id, contract_type_id, start_date, end_date, workload_percent) VALUES
  (1, 1, '2019-01-01', NULL,         100),  -- Ahmed  : CDI temps plein
  (2, 1, '2020-03-01', NULL,         100),  -- Malak  : CDI temps plein
  (3, 1, '2018-06-15', NULL,         100),  -- Youssef: CDI temps plein
  (4, 2, '2021-09-01', NULL,         50),   -- Fatima : CDI mi-temps (pas de nuits)
  (5, 1, '2017-04-10', NULL,         100),  -- Karim  : CDI temps plein
  (6, 3, '2022-01-15', '2026-12-31', 100),  -- Nadia  : CDD
  (7, 1, '2016-11-20', NULL,         100),  -- Omar   : CDI temps plein
  (8, 5, '2023-02-01', '2026-06-30', 100);  -- Zineb  : Stage (pas de nuits)

-- ── 10. AFFECTATION RÔLES ────────────────────────────────────
INSERT INTO api_staff_roles (staff_id, role_id) VALUES
  (1, 1),  -- Ahmed    : Médecin
  (2, 2),  -- Malak    : Infirmière
  (3, 1),  -- Youssef  : Médecin
  (4, 2),  -- Fatima   : Infirmière
  (5, 3),  -- Karim    : Aide-soignant
  (6, 2),  -- Nadia    : Infirmière
  (7, 1),  -- Omar     : Médecin
  (8, 3);  -- Zineb    : Aide-soignante

-- ── 11. AFFECTATION SPÉCIALITÉS ──────────────────────────────
INSERT INTO api_staff_specialties (staff_id, specialty_id) VALUES
  (1, 3),  -- Ahmed    : Urgences
  (1, 1),  -- Ahmed    : Cardiologie
  (2, 3),  -- Malak    : Urgences
  (3, 2),  -- Youssef  : Pédiatrie
  (3, 7),  -- Youssef  : Pédiatrie néonatale
  (4, 4),  -- Fatima   : Maternité
  (5, 3),  -- Karim    : Urgences
  (6, 2),  -- Nadia    : Pédiatrie
  (7, 5),  -- Omar     : Réanimation
  (7, 1);  -- Omar     : Cardiologie

-- ── 12. CERTIFICATIONS DU PERSONNEL ─────────────────────────
INSERT INTO api_staffcertification (staff_id, certification_id, obtained_date, expiration_date) VALUES
  -- Ahmed : RCP + AFGSU valides
  (1, 1, '2023-01-10', '2026-01-10'),
  (1, 2, '2023-03-15', '2026-03-15'),
  -- Malak : RCP valide, AFGSU
  (2, 1, '2022-06-01', '2025-06-01'),
  (2, 2, '2022-06-01', '2025-06-01'),
  -- Youssef : RCP + pédiatrie
  (3, 1, '2024-01-20', '2027-01-20'),
  (3, 3, '2024-02-10', '2027-02-10'),
  -- Fatima : soins obstétricaux
  (4, 4, '2023-09-01', '2026-09-01'),
  -- Karim : RCP
  (5, 1, '2023-05-15', '2026-05-15'),
  -- Nadia : RCP + pédiatrie
  (6, 1, '2024-03-01', '2027-03-01'),
  (6, 3, '2024-03-01', '2027-03-01'),
  -- Omar : RCP + réanimation (EXPIRÉE pour tester la contrainte)
  (7, 1, '2024-06-01', '2027-06-01'),
  (7, 5, '2021-01-01', '2023-01-01');  -- expirée !

-- ── 13. POSTES DE GARDE (créneaux à venir) ───────────────────
-- Urgences — Accueil (unité 1)
INSERT INTO api_shift (care_unit_id, shift_type_id, start_datetime, end_datetime, min_staff, max_staff) VALUES
  (1, 1, '2026-04-14 07:00:00+00', '2026-04-14 15:00:00+00', 2, 5),
  (1, 2, '2026-04-14 15:00:00+00', '2026-04-14 23:00:00+00', 2, 5),
  (1, 3, '2026-04-14 23:00:00+00', '2026-04-15 09:00:00+00', 1, 3),
  (1, 1, '2026-04-15 07:00:00+00', '2026-04-15 15:00:00+00', 2, 5),
  (1, 2, '2026-04-15 15:00:00+00', '2026-04-15 23:00:00+00', 2, 5),
  (1, 3, '2026-04-15 23:00:00+00', '2026-04-16 09:00:00+00', 1, 3),
-- Déchocage (unité 2)
  (2, 1, '2026-04-14 07:00:00+00', '2026-04-14 15:00:00+00', 1, 3),
  (2, 3, '2026-04-14 23:00:00+00', '2026-04-15 09:00:00+00', 1, 2),
-- Pédiatrie Générale (unité 5)
  (5, 1, '2026-04-14 07:00:00+00', '2026-04-14 15:00:00+00', 1, 4),
  (5, 2, '2026-04-14 15:00:00+00', '2026-04-14 23:00:00+00', 1, 4),
  (5, 1, '2026-04-15 07:00:00+00', '2026-04-15 15:00:00+00', 1, 4),
-- Réa Adulte (unité 9)
  (9, 1, '2026-04-14 07:00:00+00', '2026-04-14 15:00:00+00', 2, 4),
  (9, 3, '2026-04-14 23:00:00+00', '2026-04-15 09:00:00+00', 1, 3);

-- ── 14. CERTIFICATIONS REQUISES PAR CERTAINS POSTES ──────────
-- Déchocage nuit (shift_id=8) exige RCP
INSERT INTO api_shift_required_certifications (shift_id, certification_id) VALUES
  (8, 1),   -- Déchocage nuit : RCP obligatoire
  (3, 1),   -- Urgences nuit  : RCP obligatoire
  (6, 1),   -- Urgences nuit 15 : RCP obligatoire
  (13, 5);  -- Réa nuit       : manipulation équipements réanimation

-- ── 15. TYPES D'ABSENCES ─────────────────────────────────────
INSERT INTO api_absencetype (name, impacts_quota) VALUES
  ('Congés annuels',          true),
  ('Maladie',                 false),
  ('Formation',               true),
  ('Congé maternité',         false),
  ('Accident du travail',     false),
  ('Délégation syndicale',    true),
  ('Congé sans solde',        true);

-- ── 16. ABSENCES DÉCLARÉES ───────────────────────────────────
INSERT INTO api_absence (staff_id, absence_type_id, start_date, expected_end_date, actual_end_date, is_planned) VALUES
  -- Fatima en congés cette semaine (pour tester la contrainte d'affectation bloquée)
  (4, 1, '2026-04-13', '2026-04-18', NULL, true),
  -- Karim en formation
  (5, 3, '2026-04-14', '2026-04-14', NULL, true),
  -- Nadia maladie (imprévue)
  (6, 2, '2026-04-13', '2026-04-16', NULL, false);

-- ── 17. RÈGLES LÉGALES CONFIGURABLES ─────────────────────────
INSERT INTO api_rule (name, description, rule_type, value, unit, valid_from, valid_to) VALUES
  ('Repos après garde de nuit',   'Repos minimum obligatoire après une garde de nuit', 'RULE_MIN_REST',      11,  'heures', '2020-01-01', NULL),
  ('Max heures hebdo',            'Nombre maximum d''heures travaillées par semaine',   'RULE_MAX_WEEKLY',    48,  'heures', '2020-01-01', NULL),
  ('Max nuits consécutives',      'Nombre maximum de nuits consécutives autorisées',    'RULE_MAX_NIGHTS',    3,   'nuits',  '2020-01-01', NULL),
  ('Max week-ends par trimestre', 'Quota de week-ends travaillés sur 3 mois',           'RULE_MAX_WEEKENDS',  6,   'jours',  '2020-01-01', NULL);

-- ============================================================
--  Résumé des données insérées :
--  • 5 rôles, 7 spécialités, 5 types de contrat
--  • 5 certifications
--  • 5 services, 10 unités de soins
--  • 5 types de gardes
--  • 8 soignants (7 actifs, 1 inactif)
--  • 13 postes de garde sur les 14-15 avril 2026
--  • 7 types d'absences, 3 absences actives
--  • 4 règles légales configurables
--
--  CAS DE TEST INTÉRESSANTS :
--  → Affecter Fatima (id=4) à n'importe quel poste
--    → BLOQUÉ : elle est en congés (RULE_ABSENCE_PRIO)
--  → Affecter Fatima à une garde de nuit
--    → BLOQUÉ : son contrat mi-temps interdit les nuits (RULE_CONTRACT_ELIG)
--  → Affecter Omar (id=7) au poste Réa nuit (id=13)
--    → BLOQUÉ : certification "manipulation réanimation" expirée (RULE_CERTIF_EXP)
--  → Affecter Nadia (id=6) : elle est en maladie (RULE_ABSENCE_PRIO)
--  → Créer 2 affectations qui se chevauchent pour le même soignant
--    → BLOQUÉ : chevauchement de créneaux (RULE_NO_OVERLAP)
-- ============================================================
