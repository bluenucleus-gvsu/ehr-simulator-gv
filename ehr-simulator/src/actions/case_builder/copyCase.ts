"use server"

import { randomUUID } from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../../../database.types";
import { createRoleGatedClient } from "../roleGatedClient"
import { ActionResponse } from "../cases";
import { assertUuid } from "@/lib/caseBuilder/validation";

const CASE_MEDIA_BUCKET = "case-media";

const CHILD_TABLES = [
  "lab_results",
  "clinical_documents",
  "orders",
  "documentation_results",
  "case_family_history",
] as const;

type ChildTable = (typeof CHILD_TABLES)[number];

function newCaseName(name: string): string {
  const match = name.match(/^(.*?)(\d+)\s*$/);
  if (!match) {
    return `${name} [COPY]`;
  }
  const [, prefix, digits] = match;
  const next = Number(digits) + 1;
  return `${prefix}${String(next).padStart(digits.length, "0")}`;
}

async function copyChildRows(
  supabase: SupabaseClient<Database>,
  table: ChildTable,
  sourceCaseId: string,
  newCaseId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from(table)
    .select("*")
    .eq("case_id", sourceCaseId);
  if (error) throw new Error(`Failed to read ${table}: ${error.message}`);

  const rows = (data ?? []).map((row) => {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, created_at, ...fields } = row;
    return { ...fields, case_id: newCaseId };
  });
  if (rows.length === 0) return;

  const { error: insertError } = await supabase.from(table).insert(rows);

  if (insertError) throw new Error(`Failed to copy ${table}: ${insertError.message}`);
}

async function copySafetyAlerts(
  supabase: SupabaseClient<Database>,
  sourceCaseId: string,
  newCaseId: string,
): Promise<void> {
  const { data, error } = await supabase
    .from("case_safety_alerts")
    .select("safety_alert_id")
    .eq("case_id", sourceCaseId);
  if (error) throw new Error(`Failed to read case_safety_alerts: ${error.message}`);

  const rows = (data ?? []).map((row) => ({
    case_id: newCaseId,
    safety_alert_id: row.safety_alert_id,
  }));
  if (rows.length === 0) return;

  const { error: insertError } = await supabase.from("case_safety_alerts").insert(rows);
  if (insertError) throw new Error(`Failed to copy case_safety_alerts: ${insertError.message}`);
}

async function copyMedications(
  supabase: SupabaseClient<Database>,
  sourceCaseId: string,
  newCaseId: string,
): Promise<void> {
  const { data: orders, error: ordersError } = await supabase
    .from("medication_orders")
    .select("*")
    .eq("case_id", sourceCaseId);
  if (ordersError) throw new Error(`Failed to read medication_orders: ${ordersError.message}`);

  const newOrderIdByOldId = new Map<string, string>();
  const orderRows = (orders ?? []).map((order) => {
    const newId = randomUUID();
    newOrderIdByOldId.set(order.id, newId);
    return { ...order, id: newId, case_id: newCaseId };
  });
  if (orderRows.length > 0) {
    const { error: insertError } = await supabase
      .from("medication_orders")
      .insert(orderRows);
    if (insertError) throw new Error(`Failed to copy medication_orders: ${insertError.message}`);
  }

  const { data: administrations, error: administrationsError } = await supabase
    .from("medication_administrations")
    .select("*")
    .eq("case_id", sourceCaseId);
  if (administrationsError) throw new Error(`Failed to read medication_administrations: ${administrationsError.message}`);

  const administrationRows = (administrations ?? []).map((administration) => {
    const oldOrderId = administration.medication_order_id;
    if (oldOrderId && !newOrderIdByOldId.has(oldOrderId)) {
      throw new Error(
        `medication_administrations row ${administration.id} references medication_order ` +
        `${oldOrderId}, which does not belong to case ${sourceCaseId}`,
      );
    }
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { created_at, ...administrationFields } = administration;
    return {
      ...administrationFields,
      id: randomUUID(),
      case_id: newCaseId,
      medication_order_id: oldOrderId ? (newOrderIdByOldId.get(oldOrderId) ?? null) : null,
    };
  });
  if (administrationRows.length > 0) {
    const { error: insertError } = await supabase
      .from("medication_administrations")
      .insert(administrationRows);
    if (insertError) throw new Error(`Failed to copy medication_administrations: ${insertError.message}`);
  }
}

async function copyCaseImages(
  supabase: SupabaseClient<Database>,
  sourceCaseId: string,
  newCaseId: string,
): Promise<string[]> {
  const { data: images, error } = await supabase
    .from("case_images")
    .select("preview_url, file_path")
    .eq("case_id", sourceCaseId);

  if (error) throw new Error(`Failed to read case_images: ${error.message}`);
  if (!images || images.length === 0) return [];

  const storage = supabase.storage.from(CASE_MEDIA_BUCKET);
  const copiedPaths: string[] = [];
  const rows: Database["public"]["Tables"]["case_images"]["Insert"][] = [];

  for (const image of images) {
    let previewUrl = image.preview_url;
    let filePath: string | null = null;

    if (image.file_path) {
      const fileName = image.file_path.substring(image.file_path.indexOf("/") + 1);
      const newPath = `${newCaseId}/${fileName}`;

      const { error: copyError } = await storage.copy(image.file_path, newPath);

      if (copyError) throw new Error(`Failed to copy case image ${image.file_path}: ${copyError.message}`);
      copiedPaths.push(newPath);
      previewUrl = storage.getPublicUrl(newPath).data.publicUrl;
      filePath = newPath;
    }

    rows.push({ id: randomUUID(), case_id: newCaseId, preview_url: previewUrl, file_path: filePath });
  }

  const { error: insertError } = await supabase.from("case_images").insert(rows);
  if (insertError) throw new Error(`Failed to copy case_images: ${insertError.message}`);
  return copiedPaths;
}

export async function copyCase(caseId: string): Promise<ActionResponse<string>> {
  const { supabase } = await createRoleGatedClient(["admin"]);

  const newCaseId = randomUUID();
  let copiedImagePaths: string[] = [];

  try {
    assertUuid(caseId, "Case ID");

    const { data: sourceCase, error: fetchError } = await supabase
      .from("cases")
      .select("*")
      .eq("id", caseId)
      .single();
    if (fetchError) throw new Error(`Failed to load case: ${fetchError.message}`);
    if (!sourceCase) throw new Error(`Case ${caseId} was not found.`);

    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { mrn, created_at, updated_at, ...caseFields } = sourceCase;
    const caseInsertPayload = {
      ...caseFields,
      id: newCaseId,
      name: newCaseName(sourceCase.name)
    };

    const { error: insertCaseError } = await supabase
      .from("cases")
      .insert(caseInsertPayload);
    if (insertCaseError) throw new Error(`Failed to insert copied case: ${insertCaseError.message}`);

    for (const table of CHILD_TABLES) {
      await copyChildRows(supabase, table, caseId, newCaseId);
    }
    await copySafetyAlerts(supabase, caseId, newCaseId);
    await copyMedications(supabase, caseId, newCaseId);
    copiedImagePaths = await copyCaseImages(supabase, caseId, newCaseId);

    return { success: true, message: "Case copied successfully", data: newCaseId };
  } catch (error) {

    // Roll back: deleting the case row cascades to every copied child table.
    const { error: deleteError } = await supabase
      .from("cases")
      .delete()
      .eq("id", newCaseId);

    if (deleteError) console.error("Failed to roll back copied case rows", deleteError);

    if (copiedImagePaths.length > 0) {
      const { error: removeError } = await supabase
        .storage
        .from(CASE_MEDIA_BUCKET)
        .remove(copiedImagePaths);
      if (removeError) console.error("Failed to roll back copied case media", removeError);
    }

    return {
      success: false,
      message: error instanceof Error ? `Failed to copy case: ${error.message}` : "Failed to copy case",
    };
  }
}
