'use server'

import { createClient, type PostgrestError } from "@supabase/supabase-js";
import { Database } from "../../database.types";
import { ActionResponse, ExtractData } from "./cases";
import { UUID } from "crypto";
import { revalidatePath } from "next/cache";
import { routes } from "@/lib/routes";
import { assertStudentActiveSessionWrite } from "@/actions/simulation/assertStudentActiveSessionWrite";

import { createRoleGatedClient } from "./roleGatedClient";
import { isVisibleInSim, PREVIEW_SESSION_ID, resolvePreviewSessionId } from "@/lib/item-release/itemRelease";

export type EditableStudentNoteUpsert = Database['public']['Tables']['editable_clinical_documents']['Insert'];
export type EditableStudentNote = Database['public']['Tables']['editable_clinical_documents']['Row'];
export type ClinicalDocument = Database['public']['Tables']['clinical_documents']['Row'];
export type CaseImage = Database['public']['Tables']['case_images']['Row'];
export type CaseMediaView = Pick<
  CaseImage,
  'id' | 'preview_url' | 'title' | 'description' | 'department' | 'provider' | 'time_offset' | 'phase' | 'is_in_presim'
>;
export type DatabaseMedicationOrder = Database['public']['Tables']['medication_orders'];
export type DatabaseMedAdministration = Database['public']['Views']['all_medication_administrations']['Row'];
export type CaseDocumentationInsert = Database['public']['Tables']['documentation_results']['Insert'];
export type StudentMedicationAdministration = Database['public']['Tables']['student_medication_administrations']['Insert'];
export type StudentMedicationAdministrationRow = Database['public']['Tables']['student_medication_administrations']['Row'];
export type StudentDocumentationInsert = Database['public']['Tables']['editable_documentation_results']['Insert'];

export type ClinicalDocumentView = {
  id: UUID,
  case_id: UUID,
  case_session_id: UUID | null,
  is_in_presim: boolean,
  phase: number | null,
  category: string,
  specialty: string,
  author: string,
  time_offset: number | null,
  doc_text: string
  source_type: string
}

export async function submitStudentNote(note: EditableStudentNoteUpsert): Promise<ActionResponse<EditableStudentNote | ClinicalDocument>> {
  const writeGuard = await assertStudentActiveSessionWrite(note.case_session_id);
  if (!writeGuard.allowed) {
    return { success: false, message: writeGuard.message };
  }

  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data, error } = await supabase
    .from('editable_clinical_documents')
    .insert(note)
    .select()
    .single()

  if ((error as { code?: string } | null)?.code === 'PGRST205') {
    const { data: fallbackData, error: fallbackError } = await supabase
      .from('clinical_documents')
      .insert({
        case_id: note.case_id,
        is_in_presim: note.is_in_presim ?? false,
        phase: 1,
        category: note.category,
        specialty: note.specialty,
        author: note.author,
        time_offset: note.time_offset,
        doc_text: note.doc_text,
      })
      .select()
      .single();

    if (!fallbackError) {
      revalidatePath(routes.simulation.chart.getHref(note.case_id, note.case_session_id, "notes"));
      return {
        success: true,
        data: fallbackData,
        message: 'Successfully recorded note.'
      }
    }

    return {
      success: false,
      message: `Failed to submit note, please try again (${fallbackError.message})`,
      error: fallbackError
    }
  }

  if (error) {
    return {
      success: false,
      message: `Failed to submit note, please try again (${error.message})`,
      error: error
    };
  }
  revalidatePath(routes.simulation.chart.getHref(note.case_id, note.case_session_id, "notes"));

  return {
    success: true,
    data,
    message: 'Successfully recorded note.'
  }
}

export async function getAllClinicalDocuments(caseId: string, sessionId: string): Promise<ActionResponse<ClinicalDocumentView[]>> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  sessionId = resolvePreviewSessionId(sessionId);

  const { data, error } = await supabase
    .from('all_clinical_documents')
    .select('*')
    .eq('case_id', caseId)
    .or(`case_session_id.eq.${sessionId},case_session_id.is.null`);

  if (!error) {
    return {
      success: true,
      data,
      message: 'Successfully retrieved clinical documents'
    }
  }

  if ((error as { code?: string }).code === 'PGRST205') {
    const [caseDocsRes, studentDocsRes] = await Promise.all([
      supabase
        .from('clinical_documents')
        .select('id, case_id, is_in_presim, phase, category, specialty, author, time_offset, doc_text')
        .eq('case_id', caseId),
      supabase
        .from('editable_clinical_documents')
        .select('id, case_id, case_session_id, is_in_presim, category, specialty, author, time_offset, doc_text')
        .eq('case_id', caseId)
        .eq('case_session_id', sessionId),
    ])

    const studentDocsMissing = (studentDocsRes.error as { code?: string } | null)?.code === 'PGRST205'

    if (caseDocsRes.error || (studentDocsRes.error && !studentDocsMissing)) {
      return {
        success: false,
        message: 'Failed to retrieve clinical documents',
        error: caseDocsRes.error ?? studentDocsRes.error ?? error
      }
    }

    const merged: ClinicalDocumentView[] = [
      ...(caseDocsRes.data ?? []).map((row) => ({
        ...row,
        case_session_id: null,
        source_type: 'case_document',
      })),
      ...((studentDocsMissing ? [] : (studentDocsRes.data ?? [])).map((row) => ({
        ...row,
        phase: 1,
        source_type: 'student_document',
      }))),
    ]

    return {
      success: true,
      data: merged,
      message: 'Successfully retrieved clinical documents'
    }
  }

  if (error) {
    return {
      success: false,
      message: 'Failed to retrieve clinical documents',
      error
    }
  }

  return {
    success: true,
    data,
    message: 'Successfully retrieved clinical documents'
  }
}
export async function getAllMedications() {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data, error } = await supabase
    .from('medications')
    .select(`*,
        dispense_units(
          name
        )
      `)
    .order('generic_name')

  if (error) {
    return {
      success: false,
      message: 'Failed to retrieve medications',
      error
    }
  }

  return {
    success: true,
    data,
    message: 'Successfully retrieved medications'
  }
}

export async function getMedicationOrders(caseId: string) {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  const { data, error } = await supabase
    .from('medication_orders')
    .select(`

    *,
    medications (
      id,
      generic_name,
      brand_name,
      route,
      strength,
      strength_unit,
      dispense_units (
        name
      ),
      infusion_rate_unit,
      diluent,
      total_volume,
      is_variable_dose 
    )
  `)
    .eq('case_id', caseId);

  if (error) {
    return {
      success: false,
      message: 'Failed to retrieve medication orders',
      error
    }
  }

  return {
    success: true,
    data,
    message: 'Successfully retrieved medication orders'
  }
}

export async function getMedicationAdministrations(caseId: string, sessionId: string) {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )

  sessionId = resolvePreviewSessionId(sessionId);

  const { data, error } = await supabase
    .from('all_medication_administrations')
    .select('*')
    .eq('case_id', caseId)
    .or(`case_session_id.eq.${sessionId},case_session_id.is.null`);

  if (!error) {
    return {
      success: true,
      data: data ?? [],
      message: 'Successfully retrieved medication administrations'
    }
  }

  return {
    success: false,
    message: 'Failed to retrieve medication administrations',
    error
  }
}

export async function getMedia(caseId: string, sessionId: string, isPresim: boolean) {
  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  )
  const resolvedSessionId = resolvePreviewSessionId(sessionId);

  const { data, error } = await supabase
    .from('case_images')
    .select('id, preview_url, title, description, department, provider, time_offset, phase, is_in_presim')
    .eq('case_id', caseId)

  if (error) {
    return { success: false, message: "Failed to retrieve media.", error };
  }

  // Preview sessions have no releases to pull from - must set to null.
  const isPreviewSession = sessionId === PREVIEW_SESSION_ID;
  const releases = isPreviewSession
    ? null
    : await supabase
      .from("case_media_releases")
      .select("item_id")
      .eq("session_id", resolvedSessionId);

  if (releases?.error) {
    return { success: false, message: "Failed to retrieve media releases.", error: releases.error };
  }

  const releasedIds = isPreviewSession
    ? new Set((data ?? []).filter((image) => image.phase > 1).map((image) => image.id))
    : new Set((releases?.data ?? []).map((release) => release.item_id));
  const visible: CaseMediaView[] = (data ?? []).filter((image) =>
    isVisibleInSim(
      { id: image.id, phase: image.phase, isInPresim: image.is_in_presim },
      isPresim,
      releasedIds,
    ),
  );

  return { success: true, data: visible, message: "Successfully retrieved media." };
}

type OrderAndMedicationType = ExtractData<typeof getMedicationOrders>;
export type DatabaseMedication = OrderAndMedicationType[number]["medications"]

export async function submitMedicationAdministrations(
  medAdministrations: StudentMedicationAdministration[],
  caseId: string,
  sessionId: string
) {
  const writeGuard = await assertStudentActiveSessionWrite(sessionId);
  if (!writeGuard.allowed) {
    return {
      success: false,
      message: writeGuard.message,
    };
  }

  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
  const { data, error } = await supabase
    .from('student_medication_administrations')
    .upsert(medAdministrations)
    .select()

  if ((error as { code?: string } | null)?.code === 'PGRST205') {
    return {
      success: false,
      message: 'Failed to document medications (student medication administration table is missing; simulation writes are blocked to protect case baseline data)',
      error
    }
  }

  if (error) {
    return {
      success: false,
      message: `Failed to document medications (${error.message})`,
      error
    }
  }

  revalidatePath(routes.simulation.chart.getHref(caseId, sessionId, "mar"));

  return {
    success: true,
    data: data,
    message: 'Medications successfully documented'
  }
}


export async function upsertDocumentationRows(payload: StudentDocumentationInsert[]) {
  const sessionId = payload[0]?.case_session_id;
  if (sessionId) {
    const writeGuard = await assertStudentActiveSessionWrite(sessionId);
    if (!writeGuard.allowed) {
      return { data: null, error: { message: writeGuard.message } as PostgrestError };
    }
  }

  const supabase = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const { data, error } = await supabase
    .from('editable_documentation_results')
    .upsert(payload, {
      onConflict: 'case_session_id, time_offset'
    });

  if (!error) {
    return { data, error: null };
  }

  return { data, error };
}


export async function markSessionInProgress(sessionId: string) {
  // Compatibility wrapper for existing callers.
  return startSession(sessionId);
}

export type SessionStatus = "assigned" | "in progress" | "completed" | "archived";

type SessionTransitionResult = {
  success: boolean;
  error?: unknown;
  message?: string;
};

function createServiceSupabase() {
  return createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );
}

async function getSessionTransitionContext(sessionId: string) {
  const supabase = createServiceSupabase();
  const { data, error } = await supabase
    .from("case_sessions")
    .select("status, started_at, completed_at")
    .eq("id", sessionId)
    .single();

  if (error) throw error;

  return {
    supabase,
    session: data as { status: SessionStatus; started_at: string | null; completed_at: string | null },
  };
}

export async function startSession(sessionId: string): Promise<SessionTransitionResult> {
  try {
    const { supabase, session } = await getSessionTransitionContext(sessionId);
    const currentStatus = session.status;

    if (currentStatus === "completed" || currentStatus === "archived") {
      return {
        success: false,
        message: `Cannot start session from status "${currentStatus}".`,
      };
    }

    const updates: { status: SessionStatus; started_at?: string } = {
      status: "in progress",
    };

    if (!session.started_at) {
      updates.started_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("case_sessions")
      .update(updates)
      .eq("id", sessionId);

    if (error) throw error;

    return { success: true };
  } catch (error) {
    console.error("Failed to start session:", error);
    return { success: false, error };
  }
}

export async function completeSessionAssignments(assignmentIds: string[]): Promise<SessionTransitionResult> {
  try {
    const { supabase } = await createRoleGatedClient(["admin"]);
    const now = new Date().toISOString();

    const { error: backfillError } = await supabase
      .from("case_sessions")
      .update({ started_at: now })
      .in("section_assignment_id", assignmentIds)
      .is("started_at", null)
      .not("status", "in", "('completed','archived')");

    if (backfillError) throw backfillError;

    const { error } = await supabase
      .from("case_sessions")
      .update({
        status: "completed" satisfies SessionStatus,
        completed_at: now,
      })
      .in("section_assignment_id", assignmentIds)
      .not("status", "in", "('completed','archived')");

    if (error) throw error;

    revalidatePath(routes.workspace.courses.getHref(), "layout");
    return { success: true };
  } catch (error) {
    console.error("Failed to complete sessions:", error);
    return { success: false, error };
  }
}

