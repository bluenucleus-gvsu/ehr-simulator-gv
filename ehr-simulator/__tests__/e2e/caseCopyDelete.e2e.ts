import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";

import { authState, createServiceClient } from "@/../playwright/helpers/auth";
import { routes } from "@/lib/routes";

test.use({ storageState: authState("admin") });
test.describe.configure({ mode: "serial" });

const service = createServiceClient();
const RUN = randomUUID().slice(0, 8);
const SOURCE_NAME = `Case E2E CopyDelete ${RUN} Alpha`;

let sourceId = "";
let sourceMedOrderId = "";
let sourceImagePath = "";
let copiedId: string | null = null;

async function countRows(table: string, caseId: string): Promise<number> {
  const { count, error } = await service
    .from(table)
    .select("*", { count: "exact", head: true })
    .eq("case_id", caseId);
  if (error) throw new Error(`count ${table}: ${error.message}`);
  return count ?? 0;
}

test.beforeAll(async () => {
  const { data, error } = await service
    .from("cases")
    .insert({
      name: SOURCE_NAME,
      first_name: "E2E",
      last_name: "CopyDelete",
      case_specialty: "med_surg",
      code_status: "Full",
      requires_interpreter: false,
      age: 50,
      description: `E2E fixture ${RUN} for copy/delete flows`,
    })
    .select("id")
    .single();
  if (error) throw new Error(`Failed to seed fixture case: ${error.message}`);
  sourceId = data!.id;

  const { error: labError } = await service
    .from("lab_results")
    .insert({ case_id: sourceId, label: "E2E BMP", time_offset: 0, phase: 1, is_in_presim: true, sodium: "140" });
  if (labError) throw new Error(`Failed to seed lab_results: ${labError.message}`);

  const { error: noteError } = await service
    .from("clinical_documents")
    .insert({
      case_id: sourceId,
      category: "Admission",
      specialty: "",
      author: "Dr. E2E",
      time_offset: 15,
      doc_text: `Admission note for ${RUN}.`,
      phase: 1,
      is_in_presim: true,
    });
  if (noteError) throw new Error(`Failed to seed clinical_documents: ${noteError.message}`);

  const { data: unit } = await service.from("dispense_units").select("id").limit(1).maybeSingle();
  const unitId = unit?.id
    ?? (await service.from("dispense_units").insert({ name: `vial ${RUN}` }).select("id").single()).data!.id;
  const { data: medication, error: medicationError } = await service
    .from("medications")
    .insert({
      generic_name: `E2E Med ${RUN}`,
      dispense_unit_id: unitId,
      is_variable_dose: false,
      route: "IV",
      strength: 10,
      strength_unit: "mg",
    })
    .select("id")
    .single();
  if (medicationError) throw new Error(`Failed to seed medications: ${medicationError.message}`);
  const { data: medOrder, error: medOrderError } = await service
    .from("medication_orders")
    .insert({
      case_id: sourceId,
      medication_id: medication!.id,
      frequency: "QD",
      priority: "Routine",
      phase: 1,
      is_in_presim: false,
    })
    .select("id")
    .single();
  if (medOrderError) throw new Error(`Failed to seed medication_orders: ${medOrderError.message}`);
  sourceMedOrderId = medOrder!.id;
  const { error: administrationError } = await service
    .from("medication_administrations")
    .insert({
      case_id: sourceId,
      medication_order_id: sourceMedOrderId,
      time_offset: 30,
      administrator: "System",
      status: "Given",
      phase: 1,
      is_in_presim: false,
    });
  if (administrationError) throw new Error(`Failed to seed medication_administrations: ${administrationError.message}`);

  sourceImagePath = `${sourceId}/fixture.png`;
  const { error: uploadError } = await service.storage
    .from("case-media")
    .upload(sourceImagePath, new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), {
      contentType: "image/png",
      upsert: true,
    });
  if (uploadError) throw new Error(`Failed to upload fixture image: ${uploadError.message}`);
  const { data: publicUrl } = service.storage.from("case-media").getPublicUrl(sourceImagePath);
  const { error: imageError } = await service.from("case_images").insert({
    case_id: sourceId,
    preview_url: publicUrl!.publicUrl,
    file_path: sourceImagePath,
  });
  if (imageError) throw new Error(`Failed to seed case_images: ${imageError.message}`);
});

test.afterAll(async () => {
  const ids = [sourceId, copiedId].filter(Boolean) as string[];
  if (ids.length > 0) {
    const { error } = await service.from("cases").delete().in("id", ids);
    if (error) throw new Error(`Failed to clean up fixture cases: ${error.message}`);
  }
  for (const id of ids) {
    const { data: files } = await service.storage.from("case-media").list(id);
    if (files && files.length > 0) {
      await service.storage
        .from("case-media")
        .remove(files.map((file: { name: string }) => `${id}/${file.name}`));
    }
  }
  const { error: sweepError } = await service
    .from("cases")
    .delete()
    .ilike("name", `%Case E2E CopyDelete ${RUN}%`);
  if (sweepError) throw new Error(`Failed to sweep fixture cases: ${sweepError.message}`);
});

test("copies a case from the list and navigates to the copy", async ({ page }) => {
  await page.goto(routes.workspace.cases.getHref());
  const item = page.getByTestId(`case-list-item-${sourceId}`);
  await expect(item).toBeVisible();

  await item.getByTestId(`copy-case-${sourceId}`).click();
  await page.getByTestId(`copy-confirm-${sourceId}`).click();
  await page.waitForURL(/form\/demographics\?caseId=/, { timeout: 30_000 });
  copiedId = new URL(page.url()).searchParams.get("caseId");
  expect(copiedId).toBeTruthy();

  const { data: copiedCase, error } = await service
    .from("cases")
    .select("name")
    .eq("id", copiedId!)
    .single();
  expect(error).toBeNull();
  expect(copiedCase!.name).toBe(`${SOURCE_NAME} [COPY]`);

  await page.goto(routes.workspace.cases.getHref());
  await expect(page.getByTestId(`case-list-item-${copiedId!}`)).toBeVisible();
});

test("copy carries over content with remapped medication references", async () => {
  // Source content untouched
  for (const table of ["lab_results", "clinical_documents", "medication_orders", "medication_administrations", "case_images"]) {
    expect(await countRows(table, sourceId), `${table} source untouched`).toBe(1);
    expect(await countRows(table, copiedId!), `${table} copied`).toBe(1);
  }

  // Lab content carried over
  const { data: copiedLab, error: labError } = await service
    .from("lab_results")
    .select("label, time_offset, sodium")
    .eq("case_id", copiedId!)
    .single();
  expect(labError).toBeNull();
  expect(copiedLab!.label).toBe("E2E BMP");
  expect(copiedLab!.time_offset).toBe(0);
  expect(copiedLab!.sodium).toBe("140");

  // Note content carried over
  const { data: copiedNote, error: noteError } = await service
    .from("clinical_documents")
    .select("author, doc_text, time_offset")
    .eq("case_id", copiedId!)
    .single();
  expect(noteError).toBeNull();
  expect(copiedNote!.author).toBe("Dr. E2E");
  expect(copiedNote!.doc_text).toBe(`Admission note for ${RUN}.`);
  expect(copiedNote!.time_offset).toBe(15);

  // Medication remap: the copied administration references the copied order.
  const { data: copiedOrders, error: ordersError } = await service
    .from("medication_orders")
    .select("id")
    .eq("case_id", copiedId!);
  expect(ordersError).toBeNull();
  const copiedOrderIds = copiedOrders!.map((order: { id: string }) => order.id);
  expect(copiedOrderIds).not.toContain(sourceMedOrderId);
  const { data: copiedAdministrations, error: administrationsError } = await service
    .from("medication_administrations")
    .select("medication_order_id, time_offset, status")
    .eq("case_id", copiedId!);
  expect(administrationsError).toBeNull();
  expect(copiedAdministrations).toHaveLength(1);
  expect(copiedOrderIds).toContain(copiedAdministrations![0].medication_order_id);
  expect(copiedAdministrations![0].time_offset).toBe(30);
  expect(copiedAdministrations![0].status).toBe("Given");

  // Image copied under the new case prefix, source file intact.
  const { data: copiedImage } = await service
    .from("case_images")
    .select("preview_url, file_path")
    .eq("case_id", copiedId!)
    .single();
  expect(copiedImage!.file_path).toMatch(new RegExp(`^${copiedId!}/`));
  const { data: copiedFiles } = await service.storage.from("case-media").list(copiedId!);
  expect(copiedFiles!.map((file: { name: string }) => file.name)).toEqual(["fixture.png"]);
  const { data: sourceFiles } = await service.storage.from("case-media").list(sourceId);
  expect(sourceFiles!.map((file: { name: string }) => file.name)).toEqual(["fixture.png"]);
});

test("deletes a case after confirmation and removes it from the list", async ({ page }) => {
  await page.goto(routes.workspace.cases.getHref());
  const item = page.getByTestId(`case-list-item-${copiedId!}`);
  await expect(item).toBeVisible();

  await item.getByTestId(`delete-case-${copiedId!}`).click();
  await page.getByTestId(`delete-confirm-${copiedId!}`).click();

  await expect(item).toHaveCount(0, { timeout: 30_000 });

  const { data: deletedCase } = await service
    .from("cases")
    .select("id")
    .eq("id", copiedId!)
    .maybeSingle();
  expect(deletedCase).toBeNull();

  // Cascade removed every copied child row.
  for (const table of ["lab_results", "clinical_documents", "medication_orders", "medication_administrations", "case_images"]) {
    expect(await countRows(table, copiedId!), `${table} cascaded away`).toBe(0);
  }

  // Bucket files for the deleted case are gone; the original case's file remains.
  const { data: remainingFiles } = await service.storage.from("case-media").list(copiedId!);
  expect(remainingFiles ?? []).toHaveLength(0);
  const { data: sourceFiles } = await service.storage.from("case-media").list(sourceId);
  expect(sourceFiles!.map((file: { name: string }) => file.name)).toEqual(["fixture.png"]);
});