-- Tall Man Lettering
UPDATE medications SET generic_name = 'DOPamine'           WHERE generic_name = 'dopamine';
UPDATE medications SET generic_name = 'methylPREDNISolone' WHERE generic_name = 'methylprednisolone';
UPDATE medications SET generic_name = 'diphenhydrAMINE'    WHERE generic_name = 'diphenhydramine';
UPDATE medications SET generic_name = 'hydrALAZINE'        WHERE generic_name = 'hydralazine';
UPDATE medications SET generic_name = 'ceFAZolin'          WHERE generic_name = 'cefazolin';
UPDATE medications SET generic_name = 'cefTRIAXone'        WHERE generic_name = 'ceftriaxone';
UPDATE medications SET generic_name = 'amLODIPine'         WHERE generic_name = 'amlodipine';
UPDATE medications SET generic_name = 'oxyCODONE'          WHERE generic_name = 'oxycodone';
UPDATE medications SET generic_name = 'EPINEPHrine'        WHERE generic_name = 'epinephrine';
UPDATE medications SET brand_name = 'SOLU-Medrol IV' WHERE brand_name = 'Solu-medrol iv';

-- Spelling Corrections
UPDATE medications SET generic_name = 'ondansetron'         WHERE generic_name = 'ondanestron';
UPDATE medications SET generic_name = 'metoprolol tartrate' WHERE generic_name = 'metoprolol tartate';

-- Unit Correction
UPDATE medications SET strength_unit = 'mg' WHERE generic_name = 'methergine' AND strength_unit = 'mcg';
UPDATE medications SET dispense_unit_id =  (SELECT id FROM dispense_units WHERE name = 'Bag') WHERE generic_name = 'oxytocin';

INSERT INTO medications (
  generic_name,
  brand_name,
  route,
  strength,
  strength_unit,
  dispense_unit_id,
  infusion_rate_unit,
  diluent,
  total_volume,
  is_variable_dose
)
VALUES
  -- OB Medications
  ('calcium gluconate', NULL, 'IV', 100, 'mg', (SELECT id FROM dispense_units WHERE name = 'Vial'), NULL, NULL, NULL, false),
  ('magnesium sulfate', NULL, 'IV', 20, 'g', (SELECT id FROM dispense_units WHERE name = 'Bag'), 'mL/hr', 'normal saline 0.9%', 500, false),
  ('acetaminophen', 'Tylenol', 'PO', 500, 'mg', (SELECT id FROM dispense_units WHERE name = 'Tablet'), NULL, NULL, NULL, false),
  ('labetalol', NULL, 'IV', 5, 'mg', (SELECT id FROM dispense_units WHERE name = 'Vial'), NULL, NULL, NULL, false),
  ('misoprostol', NULL, 'Vaginal', 25, 'mcg', (SELECT id FROM dispense_units WHERE name = 'Tablet'), NULL, NULL, NULL, false),

  -- Psych Medications
  ('escitalopram', 'Lexapro', 'PO', 10, 'mg', (SELECT id FROM dispense_units WHERE name = 'Tablet'), NULL, NULL, NULL, false),
  ('donepezil', 'Aricept', 'PO', 10, 'mg', (SELECT id FROM dispense_units WHERE name = 'Tablet'), NULL, NULL, NULL, false),
  ('memantine', 'Namenda', 'PO', 5, 'mg', (SELECT id FROM dispense_units WHERE name = 'Tablet'), NULL, NULL, NULL, false),
  ('melatonin', NULL, 'PO', 3, 'mg', (SELECT id FROM dispense_units WHERE name = 'Tablet'), NULL, NULL, NULL, false),
  ('quetiapine', 'Seroquel', 'PO', 25, 'mg', (SELECT id FROM dispense_units WHERE name = 'Tablet'), NULL, NULL, NULL, false);



