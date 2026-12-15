import { LabTableData } from "@/app/simulation/[caseId]/[sessionId]/chart/labs/components/labsData";
import { LabColumn } from "@/lib/labTypes";
import { AllMedicationTypes, MedAdministrationInstance, MedicationOrder } from "@/app/simulation/[caseId]/[sessionId]/chart/mar/components/marData";
import { OrderFormRow } from "@/lib/orders";
import { FlexSheetData } from "@/lib/flexSheet/flexSheetTypes";
import { CaseSpecialty } from "@/lib/flexSheet/flexSheetTemplate";
import { FlexSheetSection } from "@/lib/flexSheet/flexSheetSections";

export interface DemographicFormData {
  admittingDiagnosis: string;
  age: string;
  attendingProviderName: string;
  attendingProviderTitle: string;
  codeStatus: string;
  dosingWeight: string;
  employment: string;
  firstName: string;
  heightFeet: string;
  heightInches: string;
  insurance: string;
  language: string;
  needsInterpreter: boolean;
  lastName: string;
  name: string;
  precautions: string;
  relationshipStatus: string;
  religion: string;
  summary: string;
  contact: string;
  contactRelationship: string;
  contactPhone: string;
  phaseCount: number;
  caseSpecialty: CaseSpecialty;
}

export const caseSpecialtyLabels: Record<CaseSpecialty, string> = {
  [CaseSpecialty.MED_SURG]: 'Med-Surg',
  [CaseSpecialty.OB]: 'OB',
  [CaseSpecialty.MENTAL_HEALTH]: 'Mental Health',
  [CaseSpecialty.PUBLIC_HEALTH]: 'Public Health',
};

export interface HistoryFormData {
  medicalHistory: string[]
  surgicalHistory: string[]
  allergies: string[]
  socialHistory: string[]
  livingSituation: string[]
  alerts: string[]
  familyHistory: { relation: string, condition: string }[]
}

export interface TableFormData<T> {
  data: T[];
  timePoints: number[];
  timePointsInPreSim: Set<number>;
}

export interface LabTableFormData {
  data: LabTableData[];
  columns: LabColumn[];
}

export interface ChartingFormData {
  data: FlexSheetData[];
  timePoints: number[];
  timePointsInPresim: Set<number>
}

export interface IntakeOutputFormData {
  blockId: number,
  intake: number,
  output: number
}

export interface MedOrderFormData {
  createdOrders: MedicationOrder[];
  selectedMeds: AllMedicationTypes[];
}

export interface ClinicalNote {
  id: string;
  title: string;
  author: string;
  specialty: string;
  timeOffset: number | null;
  excludedFromPresim: boolean;
  content: string;
  phase?: number;
  label?: string | null;
}

export interface MediaItem {
  id: string;
  previewUrl: string;
  title: string;
  description: string;
  timeOffset: number | null;
  department: string;
  provider: string;
  phase: number;
  isInPresim: boolean;
  file?: File;
  storagePath?: string;
}

export interface FormBlob {
  demographics: DemographicFormData;
  history: HistoryFormData;
  notes: ClinicalNote[];
  orders: OrderFormRow[];
  tableTemplate: FlexSheetSection[];
  labs: LabTableFormData;
  charting: TableFormData<FlexSheetData>;
  intakeOutput: IntakeOutputFormData[];
  medOrders: MedOrderFormData;
  medAdministrationInstances: MedAdministrationInstance[];
  media: MediaItem[];
}


export type CompleteFormType = DemographicFormData | HistoryFormData | ClinicalNote[] | OrderFormRow[] | TableFormData<FlexSheetData> | LabTableFormData | IntakeOutputFormData[] | FlexSheetSection[] | MedOrderFormData | MedAdministrationInstance[] | MediaItem[]

export const formatTimeOffset = (minuteOffset: number) => {
  const sign = minuteOffset < 0 ? -1 : 1;
  const absoluteMinutes = Math.abs(minuteOffset);
  const days = Math.floor(absoluteMinutes / 1440) * sign;
  const hours = Math.floor((absoluteMinutes % 1440) / 60) * sign;
  const minutes = (absoluteMinutes % 60) * sign;

  return { days, hours, minutes };
}

export type TimeOffsetParts = {
  days: number | '';
  hours: number | '';
  minutes: number | '';
}

export function timeOffsetPartsFromMinutes(minuteOffset: number | null): TimeOffsetParts {
  if (minuteOffset === null) {
    return { days: '', hours: '', minutes: '' };
  }
  return formatTimeOffset(Math.abs(minuteOffset));
}

export function timeOffsetMinutesFromParts(
  parts: TimeOffsetParts,
  direction: 'before' | 'after',
): number {
  const minutes = (Number(parts.days) || 0) * 1440
    + (Number(parts.hours) || 0) * 60
    + (Number(parts.minutes) || 0);
  return direction === 'before' ? -minutes : minutes;
}

export function createDefaultLabColumn(phase = 1): LabColumn {
  return {
    id: crypto.randomUUID(),
    time_offset: phase === 1 ? 0 : null,
    is_in_presim: false,
    phase,
    label: null,
  };
}

export const nursingAlerts = [
  "Seizure Risk",
  "Aspiration Risk",
  "Bleeding Precautions",
  "NPO Status",
  "Suicide / Self-Harm Risk",
  "Violence / Aggression Risk",
  "Elopement Risk",
  "Restraint Order Active",
  "Continuous Observation",
  "Hearing Impaired",
  "Vision Impaired",
  "High Risk for Falls - Morse score > 45",
  "Orthostatic Hypotension Risk",
  "Confused / Impulsive Behavior",
  "Delirium / Cognitive Impairment Risk",
  "Head Injury Precautions",
  "Increased Intracranial Pressure (ICP) Precautions",
  "IV Line / Central Line / PICC in Place",
  "Tracheostomy / Airway Precautions",
  "Chest Tube Precautions",
  "Pacemaker / ICD Precautions",
  "Anticoagulant Therapy - Bleeding Precautions",
  "Pressure Injury Risk (Braden <18)",
  "Immunocompromised Precautions",
  "Chemotherapy Precautions / Cytotoxic Drugs",
  "Advanced Directive on File",
  "Court-Ordered Observation / Police Hold",
];

export const categories = [
  "Admission",
  "Consent",
  "Consult",
  "Discharge",
  "History & Physical",
  "Nursing",
  "Post-op",
  "Pre-op",
  "Progress",
  "Rapid Response",
  "Telehealth"
];

export const specialties = [
  "Cardiology",
  "Care Management",
  "Critical Care",
  "Dermatology",
  "ENT",
  "Emergency Medicine",
  "Family Medicine",
  "Gastroenterology",
  "General Surgery",
  "Geriatrics",
  "Hematology",
  "Infectious Disease",
  "Internal Medicine",
  "Microbiology",
  "Neurology",
  "Nursing",
  "Obstetrics",
  "Occupational Therapy",
  "Oncology",
  "Orthopedics",
  "Pathology",
  "Pediatrics",
  "Physical Therapy",
  "Psychiatry",
  "Pulmonology",
  "Radiology",
  "Respiratory Therapy",
  "SLP",
  "Social Work",
  "Spiritual Care",
  "Urology"
];

export const relationshipStatuses = [
  "Married",
  "Single",
  "Divorced",
  "Engaged",
  "Widowed",
  "Separated",
  "Domestic Partner",
  "Unknown / Undetermined"
]

export const precautions = [
  "Contact",
  "Contact-Enteric",
  "Airborne",
  "Droplet",
  "Neutropenic",
  "None"
]

export const codeStatuses = [
  "Full",
  "DNR",
  "Partial"
]

export const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December"
]

export const days = Array.from({ length: 31 }, (_, i) => i + 1);

export const insuranceOptions = [
  "Medicare",
  "Medicaid",
  "Private",
  "Uninsured"
]

export const defaultIoData = [
  { blockId: 1, intake: 0, output: 0 },
  { blockId: 2, intake: 0, output: 0 },
  { blockId: 3, intake: 0, output: 0 },
  { blockId: 4, intake: 0, output: 0 }
]

/** Normalize `cases.intake_output_blocks` jsonb for the case builder / sim. */
export function intakeOutputBlocksFromCaseRow(raw: unknown): IntakeOutputFormData[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return defaultIoData.map((b) => ({ ...b }))
  }
  const byBlock = new Map<number, { intake: number; output: number }>()
  for (const row of raw) {
    if (!row || typeof row !== "object") continue
    const o = row as Record<string, unknown>
    const blockId = Number(o.blockId)
    if (!Number.isFinite(blockId)) continue
    byBlock.set(blockId, {
      intake: Number(o.intake) || 0,
      output: Number(o.output) || 0,
    })
  }
  return [1, 2, 3, 4].map((blockId) => ({
    blockId,
    intake: byBlock.get(blockId)?.intake ?? 0,
    output: byBlock.get(blockId)?.output ?? 0,
  }))
}

export const soapTemplateNote = `
  <h2><u>Subjective</u></h2>
  <p></p><h2><u>Objective</u></h2>
  <p></p><h2><u>Assessment</u></h2>
  <p></p><h2><u>Plan</u></h2>
  <p></p>
`
