import type { CaseBundle, CaseBundleRow } from "@/actions/case_builder/getCase";
import { buildChartingRowsFromBundle } from "@/lib/flexSheet/flexSheetRowGenerator";
import { buildLabRowsFromBundle } from "@/app/simulation/[caseId]/[sessionId]/chart/labs/components/labsFromBundle";
import { labTemplate } from "@/app/simulation/[caseId]/[sessionId]/chart/labs/components/labsData";
import { medOrderFormStateFromCaseBundle } from "@/app/simulation/[caseId]/[sessionId]/chart/mar/components/marFromBundle";
import { defaultDemographicData, defaultHistoryData } from "@/context/FormContext";
import type { DemographicFormData, FormBlob } from "@/utils/form";
import { createDefaultLabColumn, intakeOutputBlocksFromCaseRow } from "@/utils/form";
import { buildTableTemplate, CaseSpecialty } from "@/lib/flexSheet/flexSheetTemplate";

function text(row: CaseBundleRow, key: string): string {
  const value = row[key];
  return value == null ? "" : String(value);
}

function nestedName(value: unknown): string {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const name = (value as CaseBundleRow).name;
  return name == null ? "" : String(name);
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function demographicsFromCaseRow(caseRow: CaseBundleRow): DemographicFormData {

  const providerRaw = text(caseRow, "attending_provider").trim();
  const titleMatch = /^(MD|DO|NP|PA)\s+(.+)$/i.exec(providerRaw);
  const trailingTitleMatch = /^(.+?)[,\s]+(MD|DO|NP|PA)$/i.exec(providerRaw);
  const attendingProviderTitle = String(titleMatch?.[1] ?? trailingTitleMatch?.[2] ?? "").toUpperCase();
  const attendingProviderName = String(titleMatch?.[2] ?? trailingTitleMatch?.[1] ?? providerRaw)
    .replace(/,+$/, "")
    .trim();

  return {
    ...defaultDemographicData,
    admittingDiagnosis: text(caseRow, "admitting_diagnosis"),
    attendingProviderName,
    attendingProviderTitle,
    age: text(caseRow, "age"),
    codeStatus: text(caseRow, "code_status"),
    dosingWeight: text(caseRow, "weight_kg"),
    employment: text(caseRow, "employment"),
    firstName: text(caseRow, "first_name"),
    name: text(caseRow, "name"),
    heightFeet: text(caseRow, "height_ft"),
    heightInches: text(caseRow, "height_in"),
    insurance: text(caseRow, "insurance"),
    language: text(caseRow, "language"),
    needsInterpreter: Boolean(caseRow.requires_interpreter),
    lastName: text(caseRow, "last_name"),
    precautions: nestedName(caseRow.isolation_precautions),
    relationshipStatus: nestedName(caseRow.relationship_status),
    religion: text(caseRow, "religion"),
    summary: text(caseRow, "description"),
    contact: text(caseRow, "emergency_contact_name"),
    contactRelationship: text(caseRow, "emergency_contact_relationship"),
    contactPhone: text(caseRow, "emergency_contact_phone"),
    phaseCount: Math.max(1, Number(caseRow.phase_count ?? 1)),
    caseSpecialty: (Object.values(CaseSpecialty) as string[]).includes(text(caseRow, "case_specialty"))
      ? (text(caseRow, "case_specialty") as CaseSpecialty) : CaseSpecialty.MED_SURG,
  };
}

export function caseBundleToFormBlob(bundle: CaseBundle): FormBlob {
  const caseRow = bundle.caseRow ?? {};
  const hydratedLabs = buildLabRowsFromBundle(
    bundle.labResults ?? [],
    labTemplate,
  );

  const tableSections = new Set(caseRow.flexsheet_sections ?? []);
  const hydratedCharting = buildChartingRowsFromBundle(
    bundle.documentationResults ?? [],
    buildTableTemplate(tableSections),
  );

  return {
    demographics: demographicsFromCaseRow(caseRow),
    history: {
      ...defaultHistoryData,
      medicalHistory: stringArray(caseRow.medical_history),
      surgicalHistory: stringArray(caseRow.surgical_history),
      allergies: stringArray(caseRow.allergies),
      socialHistory: stringArray(caseRow.social_habits),
      livingSituation: stringArray(caseRow.living_situation),
      alerts: (bundle.safetyAlerts ?? [])
        .map((row) => nestedName(row.safety_alert))
        .filter(Boolean),
      familyHistory: (bundle.familyHistory ?? [])
        .map((row) => ({
          relation: nestedName(row.relationship),
          condition: text(row, "condition"),
        }))
        .filter((row: { relation: string; condition: string }) => row.relation && row.condition),
    },
    notes: (bundle.clinicalDocuments ?? []).map((note) => {
      const phase = Math.max(1, Number(note.phase ?? 1));
      const isStaged = phase > 1 || note.time_offset == null;
      return {
        id: note.id,
        title: `${text(note, "category") || "Progress"} Note`,
        author: text(note, "author"),
        specialty: text(note, "specialty"),
        timeOffset: isStaged ? null : Number(note.time_offset),
        excludedFromPresim: !Boolean(note.is_in_presim),
        content: text(note, "doc_text") || "<p></p>",
        phase,
        label: text(note, "label") || null,
      };
    }),
    orders: (bundle.orders ?? []).map((order) => {
      const phase = Math.max(1, Number(order.phase ?? 1));
      return {
        category: order.category,
        title: order.title,
        details: order.details,
        status: order.status || "Active",
        provider: order.provider,
        is_important: order.is_important,
        is_in_presim: phase > 1 ? false : order.is_in_presim,
        phase,
      };
    }),
    tableTemplate: caseRow.flexsheet_sections ?? [],
    labs: {
      data: hydratedLabs.rows,
      columns: hydratedLabs.columns.length ? hydratedLabs.columns : [createDefaultLabColumn()],
    },
    charting: {
      data: hydratedCharting.rows,
      timePoints: hydratedCharting.timeOffsets,
      timePointsInPreSim: hydratedCharting.timeOffsetsInPreSim,
    },
    intakeOutput: intakeOutputBlocksFromCaseRow(caseRow.intake_output_blocks),
    medOrders: medOrderFormStateFromCaseBundle(bundle),
    medAdministrationInstances: (bundle.medicationAdministrations ?? []).map(
      (administration, index) => ({
        id: text(administration, "id") || text(administration, "created_at") || `persisted-admin-${index}`,
        medicationOrderId: text(administration, "medication_order_id"),
        administratorId: text(administration, "administrator"),
        adminTimeMinuteOffset: Number(administration.time_offset ?? 0),
        status: (text(administration, "status") || "Due") as FormBlob["medAdministrationInstances"][number]["status"],
        notes: text(administration, "notes"),
        administeredDose: Number(administration.administered_dose ?? 0),
        visibleInPresim: Boolean(administration.is_in_presim),
        phase: Math.max(1, Number(administration.phase ?? 1)),
      }),
    ),
    media: (bundle.caseImages ?? []).map((image) => ({
      id: text(image, "id"),
      previewUrl: text(image, "preview_url"),
      title: text(image, "title") || "Untitled media",
      description: text(image, "description"),
      timeOffset: image.time_offset == null ? null : Number(image.time_offset),
      department: text(image, "department"),
      provider: text(image, "provider"),
      phase: Math.max(1, Number(image.phase ?? 1)),
      isInPresim: Boolean(image.is_in_presim ?? true),
      storagePath: text(image, "file_path") || undefined,
    })),
  };
}
