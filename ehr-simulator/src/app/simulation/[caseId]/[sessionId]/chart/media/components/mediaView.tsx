"use client";

import { useEffect, useMemo, useState } from "react";
import { addMinutes, format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { CaseMediaView, getMedia } from "@/actions/simulation";
import { useSimSessionContext } from "@/context/SimSessionContext";
import { MediaDialog } from "./mediaDialog";
import { displayOffsetFor, resolveDisplayOffset } from "@/lib/item-release/itemRelease";

interface MediaViewProps {
  caseId: string;
  sessionId: string;
}

const formatMediaTime = (startTime: number | null, offset: number): string | null => {
  if (!startTime || !Number.isFinite(offset)) {
    return null;
  }
  return format(addMinutes(startTime, offset), "Pp");
};

export default function MediaView({ caseId, sessionId }: Readonly<MediaViewProps>) {
  const { isPresim, releasedItems, simStartTime, isAdminPreview } = useSimSessionContext();
  const mediaReleases = releasedItems.case_media_releases;
  const [media, setMedia] = useState<CaseMediaView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    const loadMedia = async () => {
      setLoading(true);
      setError("");
      try {
        const result = await getMedia(caseId, sessionId, Boolean(isPresim));
        if (!active) return;
        if (!result.success) {
          setMedia([]);
          setError(result.message || "Error loading media.");
        } else {
          setMedia(result.data ?? []);
        }
      } catch (loadError) {
        console.error("Failed to load session media:", loadError);
        if (active) {
          setMedia([]);
          setError(loadError instanceof Error ? loadError.message : "Error loading media.");
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadMedia();
    return () => {
      active = false;
    };
  }, [caseId, sessionId, isPresim, mediaReleases]);

  // Phase > 1 media has no time_offset, so its timestamp derives from the item's release time.
  const sortedMedia = useMemo(
    () =>
      [...media]
        .map((item) => ({
          item,
          displayOffset: resolveDisplayOffset(
            displayOffsetFor(item.phase, item.time_offset),
            mediaReleases.get(item.id),
            simStartTime,
          ),
        }))
        .sort((a, b) => b.displayOffset - a.displayOffset),
    [media, mediaReleases, simStartTime],
  );

  if (loading) {
    return (
      <div className="w-full bg-gray-100 p-8 pb-0">
        <div className="flex h-full w-full flex-col gap-4 overflow-y-auto rounded-t-lg border bg-gray-100 p-4 inset-shadow-sm">
          <Skeleton className="h-16 w-full rounded-xl bg-gray-200" />
          <Skeleton className="h-16 w-full rounded-xl bg-gray-200" />
          <Skeleton className="h-16 w-full rounded-xl bg-gray-200" />
        </div>
      </div>
    );
  }
  if (error) {
    return <div role="alert" className="flex h-full min-h-0 w-full items-center justify-center bg-gray-100 px-4 text-red-600">{error}</div>;
  }
  if (sortedMedia.length === 0) {
    return <div className="h-full w-full overflow-y-auto bg-gray-100 p-8 pb-0">
      <div className=" h-full flex flex-col gap-4 items-center overflow-y-auto rounded-t-lg border bg-gray-100 p-4 inset-shadow-sm">
        <p className="p-4 w-full text-center text-muted-foreground">No media exists for this patient.</p>
      </div>
    </div>;

  }

  return (
    <div className="h-full w-full overflow-y-auto bg-gray-100 p-8 pb-0">
      <div className="flex h-full flex-col gap-4 overflow-y-auto rounded-t-lg border bg-gray-100 p-4 inset-shadow-sm">
        {sortedMedia.map(({ item, displayOffset }) => {
          const previewPhase = isAdminPreview && item.phase > 1 ? item.phase : undefined;
          return (
            <MediaDialog
              key={item.id}
              media={item}
              previewPhase={previewPhase}
              // In preview the phase badge replaces the timestamp (phase > 1 items
              // have no real time offset; the preview release time is synthetic).
              time={previewPhase ? null : formatMediaTime(simStartTime, displayOffset)}
            />
          );
        })}
      </div>
    </div>
  );
}
