"use server"

import type { SupabaseClient } from "@supabase/supabase-js";
import { createRoleGatedClient } from "@/actions/roleGatedClient";
import { assertUuid, assertValidSaveRequest } from "@/lib/caseBuilder/validation";
import { CaseSection } from "@/lib/caseSections";
import type { MediaItem } from "@/utils/form";

const MEDIA_BUCKET = "case-media";

function toRow(item: MediaItem, previewUrl: string, filePath: string | null) {
  const phase = item.phase ?? 1;
  return {
    preview_url: previewUrl,
    file_path: filePath,
    title: item.title?.trim() || null,
    description: item.description?.trim() || null,
    // Faculty-released media (phase > 1) is not tied to the pre-sim timeline.
    time_offset: phase > 1 ? null : item.timeOffset ?? null,
    department: item.department?.trim() || null,
    provider: item.provider?.trim() || null,
    phase,
    is_in_presim: item.isInPresim ?? true,
  };
}

function toSavedItem(id: string, row: ReturnType<typeof toRow>): MediaItem {
  return {
    id,
    previewUrl: row.preview_url,
    title: row.title ?? "Untitled media",
    description: row.description ?? "",
    timeOffset: row.time_offset,
    department: row.department ?? "",
    provider: row.provider ?? "",
    phase: row.phase,
    isInPresim: row.is_in_presim,
    storagePath: row.file_path ?? undefined,
  };
}

async function uploadMediaFile(
  supabase: SupabaseClient,
  caseId: string,
  file: File,
): Promise<{ path: string; publicUrl: string }> {
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${caseId}/${crypto.randomUUID()}-${safeName}`;

  const { error } = await supabase.storage
    .from(MEDIA_BUCKET)
    .upload(path, file, { cacheControl: "3600", upsert: false });
  if (error) throw new Error(error.message);

  const { data } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(path);

  if (!data?.publicUrl) throw new Error("Failed to resolve the uploaded media URL.");

  return { path, publicUrl: data.publicUrl };
}

export async function upsertMediaItem(caseId: string | null | undefined, item: MediaItem) {
  assertValidSaveRequest(CaseSection.MEDIA, [item], caseId);
  if (!caseId) throw new Error("Case ID is required");
  if (!item.id) throw new Error("Media item is missing an id.");
  assertUuid(item.id, "media.id");

  const { supabase } = await createRoleGatedClient(["admin"]);

  const { data, error: existingError } = await supabase
    .from("case_images")
    .select("file_path")
    .eq("id", item.id)
    .eq("case_id", caseId)
    .maybeSingle();
  if (existingError) throw new Error(existingError.message);

  let uploadedPath: string | null = null;
  try {
    let previewUrl = item.previewUrl?.trim() || null;
    let filePath = item.storagePath?.trim() || data?.file_path || null;

    if (item.file) {
      const upload = await uploadMediaFile(supabase, caseId, item.file);
      uploadedPath = upload.path;
      previewUrl = upload.publicUrl;
      filePath = upload.path;
    }

    if (!previewUrl) throw new Error("Media item must include a file, preview URL, or storage path.");

    const row = { case_id: caseId, ...toRow(item, previewUrl, filePath) };

    if (data) {
      const { error } = await supabase
        .from("case_images")
        .update(row)
        .eq("id", item.id)
        .eq("case_id", caseId);
      if (error) throw new Error(error.message);
    } else {
      const { error } = await supabase.from("case_images").insert({ id: item.id, ...row });
      if (error) throw new Error(error.message);
    }

    if (item.file && data?.file_path && data.file_path !== uploadedPath) {
      const cleanup = await supabase.storage.from(MEDIA_BUCKET).remove([data.file_path]);

      if (cleanup.error) console.error("Failed to remove replaced case media", cleanup.error);
    }

    return { success: true as const, data: toSavedItem(item.id, row) };
  } catch (err) {
    if (uploadedPath) {
      const cleanup = await supabase.storage.from(MEDIA_BUCKET).remove([uploadedPath]);
      if (cleanup.error) console.error("Failed to roll back case media upload", cleanup.error);
    }
    throw err;
  }
}

export async function deleteMediaItem(caseId: string | null | undefined, itemId: string) {
  if (!caseId) throw new Error("Case ID is required");
  assertUuid(itemId, "media.id");

  const { supabase } = await createRoleGatedClient(["admin"]);

  const { data, error } = await supabase
    .from("case_images")
    .select("file_path")
    .eq("id", itemId)
    .eq("case_id", caseId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) throw new Error("Media item was not found for this case.");

  const { error: deleteError } = await supabase
    .from("case_images")
    .delete()
    .eq("id", itemId)
    .eq("case_id", caseId);
  if (deleteError) throw new Error(deleteError.message);

  if (data.file_path) {
    const cleanup = await supabase.storage.from(MEDIA_BUCKET).remove([data.file_path]);
    if (cleanup.error) console.error("Failed to remove case media file", cleanup.error);
  }

  return { success: true as const };
}
