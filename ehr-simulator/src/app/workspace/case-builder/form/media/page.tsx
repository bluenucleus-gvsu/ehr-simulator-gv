'use client'

import { FileInput, Image as ImageIcon, Stethoscope, Upload } from "lucide-react";
import { FormShell } from "../../components/formShell";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRef, useState } from "react";
import { useFormContext } from "@/context/FormContext";
import { deleteMediaItem, upsertMediaItem } from "@/actions/case_builder/updateMedia";
import { CaseSection } from "@/lib/caseSections";
import type { MediaItem } from "@/utils/form";
import { toast } from "sonner";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { MediaItemCollapsible } from "../../components/mediaItemCollapsible";
import { routes } from "@/lib/routes";
const MAX_SIZE_MB = 10

const MediaForm = () => {
  const router = useRouter();
  const { caseId, mediaData, demographicData, onDataChange } = useFormContext();
  const [mediaItems, setMediaItems] = useState<MediaItem[]>(mediaData);
  const [isSavingMedia, setIsSavingMedia] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number; label: string } | null>(null);
  const isSavingMediaRef = useRef(false);

  const startSaving = () => {
    isSavingMediaRef.current = true;
    setIsSavingMedia(true);
  };
  const stopSaving = () => {
    isSavingMediaRef.current = false;
    setIsSavingMedia(false);
  };
  const phases = Array.from({ length: Math.max(1, demographicData.phaseCount) }, (_, index) => index + 1);

  const updateMediaInContext = (nextImages: MediaItem[]) => {
    setMediaItems(nextImages);
    onDataChange(CaseSection.MEDIA, nextImages);
  };

  const saveMediaOnNavigate = async (): Promise<boolean> => {
    if (!caseId) {
      toast.error("Please complete earlier steps.");
      return false;
    }
    if (mediaItems.length === 0) return true;

    startSaving();
    setProgress({ done: 0, total: mediaItems.length, label: "Saving changes" });
    const saved = new Map<string, MediaItem>();
    const failed: string[] = [];
    try {
      for (const [index, media] of mediaItems.entries()) {
        try {
          const result = await upsertMediaItem(caseId, media);
          if (!result?.data) throw new Error("Media save returned no data.");
          saved.set(media.id, result.data);
        } catch (err) {
          console.error(err);
          failed.push(media.title || "Untitled media");
        }
        setProgress({ done: index + 1, total: mediaItems.length, label: "Saving changes" });
      }
      if (saved.size > 0) {
        updateMediaInContext(mediaItems.map((media) => saved.get(media.id) ?? media));
      }
      if (failed.length > 0) {
        toast.error(
          `${failed.length === 1 ? `"${failed[0]}" failed` : `${failed.length} items failed`} to save. Please try again.`,
        );
        return false;
      }
      return true;
    } finally {
      stopSaving();
      setProgress(null);
    }
  };

  const addMediaItems = async (newImages: MediaItem[]): Promise<void> => {
    if (isSavingMediaRef.current) return;

    startSaving();
    setProgress({ done: 0, total: newImages.length, label: "Uploading" });
    try {
      const uploaded: MediaItem[] = [];
      const failed: MediaItem[] = [];

      for (const [index, media] of newImages.entries()) {
        try {
          const result = await upsertMediaItem(caseId, media);
          if (!result?.data) throw new Error("Media save returned no data.");
          uploaded.push(result.data);
          URL.revokeObjectURL(media.previewUrl);
        } catch (err) {
          console.error(err);
          failed.push(media);
        }
        setProgress({ done: index + 1, total: newImages.length, label: "Uploading" });
      }

      if (failed.length > 0) {
        toast.error(
          `${failed.length === 1 ? `"${failed[0].title}" failed` : `${failed.length} images failed`} to upload. They will retry when you continue.`,
        );
      }
      if (uploaded.length > 0 || failed.length > 0) {
        updateMediaInContext([...uploaded, ...failed, ...mediaItems]);
      }
    } finally {
      stopSaving();
      setProgress(null);
    }
  };

  const handleSubmit = async () => {
    if (isSavingMediaRef.current) {
      toast.error("Please wait for media to finish saving.");
      return;
    }

    if (await saveMediaOnNavigate()) {
      router.push(routes.workspace.caseBuilder.form.getHref("review", caseId));
    }
  };

  const goBack = async () => {
    if (isSavingMediaRef.current) {
      toast.error("Please wait for media to finish saving.");
      return;
    }
    if (await saveMediaOnNavigate()) {
      router.push(routes.workspace.caseBuilder.form.getHref("medication-administrations", caseId));
    }
  };

  const handleMediaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || isSavingMediaRef.current) return;

    const selectedFiles = Array.from(e.target.files).filter((file) => {
      if (!file.type.startsWith('image/') && !file.type.startsWith("application/pdf")) return false;

      if (file.size >= MAX_SIZE_MB * 1024 * 1024) {
        toast.error(`${file.name} exceeds ${MAX_SIZE_MB}MB and was skipped.`);
        return false;
      }
      return true;
    });

    e.target.value = "";
    if (selectedFiles.length === 0) return;

    if (!caseId) {
      toast.error("Please complete earlier steps.");
      return;
    }

    const newImages = selectedFiles.map((file) => ({
      id: crypto.randomUUID(),
      previewUrl: URL.createObjectURL(file),
      title: file.name.replace(/\.[^.]+$/, ""),
      description: "",
      timeOffset: 0,
      department: "",
      provider: "",
      file,
      phase: 1,
      isInPresim: true,
    }));

    await addMediaItems(newImages);
  };

  const removeMedia = async (id: string) => {
    if (isSavingMediaRef.current) return;

    const target = mediaItems.find((media) => media.id === id);
    if (!target) return;
    if (target.previewUrl.startsWith("blob:")) URL.revokeObjectURL(target.previewUrl);

    const previousImages = mediaItems;
    updateMediaInContext(mediaItems.filter((media) => media.id !== id));

    // Items that never uploaded only exist locally.
    if (target.file || !caseId) return;

    startSaving();
    try {
      const result = await deleteMediaItem(caseId, id);
      if (!result?.success) throw new Error("Media delete failed.");
    } catch (err) {
      console.error(err);
      updateMediaInContext(previousImages);
      toast.error(`Failed to remove "${target.title || "media"}" from the server.`);
    } finally {
      stopSaving();
    }
  };

  const updateMedia = (id: string, values: Partial<MediaItem>) => {
    updateMediaInContext(mediaItems.map((image) => image.id === id ? { ...image, ...values } : image));
  };

  return (
    <FormShell
      title="Add Media"
      stepDescription="Upload additional case media"
      icon={<ImageIcon className="text-slate-400" />}
      onSubmit={handleSubmit}
      goBack={goBack}
      continueButtonText="Continue"
      backButtonText="Back"
      continueButtonTooltip="Proceed to Next Page"
      backButtonTooltip="Return to Previous Page"
      actionsDisabled={isSavingMedia}
    >
      <div className="bg-slate-50/50 flex-1 overflow-y-auto p-6 md:px-8 lg:px-12">
        <div className="mx-auto max-w-6xl space-y-8 pb-20">
          <Card className="border-slate-200 shadow-sm pt-0">
            <CardHeader className="bg-slate-50 border-b border-slate-200 pt-4 pb-2! rounded-t-xl">
              <CardTitle className="text-lg flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Upload className="w-4 h-4 text-blue-600" /> New Media
                </span>
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4">
              <InputGroup className="w-fit">
                <InputGroupAddon align="inline-start">
                  <FileInput />
                </InputGroupAddon>
                <InputGroupInput
                  id="image-upload"
                  type="file"
                  multiple
                  accept="image/*,application/pdf,.pdf"
                  disabled={isSavingMedia}
                  onChange={handleMediaUpload}
                  className="pt-2"
                />
              </InputGroup>

              {isSavingMedia && (
                <p role="status" className="text-sm text-slate-500">
                  {progress
                    ? `${progress.label} ${progress.done} of ${progress.total}…`
                    : "Saving media…"}
                </p>
              )}

            </CardContent>
          </Card>
          <div className="pt-0">
            <div className="flex items-center justify-between text-slate-600 px-1">
              <h3 className="font-semibold flex items-center gap-2">
                <Stethoscope className="w-4 h-4" />
                Case Media
              </h3>
              <span className="text-xs bg-slate-200 px-2 py-1 rounded-full">{mediaItems.length} Items</span>
            </div>
            <div className="space-y-4">

              {mediaItems.length > 0 && (
                <div className="grid grid-cols-1 items-start gap-4 pt-2">
                  {mediaItems.map((media) => (
                    <MediaItemCollapsible
                      key={media.id}
                      media={media}
                      phases={phases}
                      disabled={isSavingMedia}
                      onUpdate={(values) => updateMedia(media.id, values)}
                      onRemove={() => removeMedia(media.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </FormShell>
  );
};

export default MediaForm;
