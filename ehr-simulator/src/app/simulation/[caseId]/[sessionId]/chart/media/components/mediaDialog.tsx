'use client'

import { Clock, FileText, Image as ImageIcon, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { CaseMediaView } from "@/actions/simulation";

interface MediaDialogProps {
  media: CaseMediaView;
  previewPhase?: number;
  time: string | null;
}

export function MediaDialog({ media, previewPhase, time }: Readonly<MediaDialogProps>) {
  const title = media.title || "Untitled media";
  const description = media.description;
  const department = media.department;
  const documentedBy = media.provider || department;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          data-testid={`media-trigger-${media.id}`}
          className="flex w-full items-center justify-between gap-3 cursor-pointer rounded-xl border border-gray-200 bg-white p-4 text-left shadow-sm transition-all hover:shadow-md"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid shrink-0 place-items-center size-10 rounded-lg bg-sky-600/10 text-sky-700">
              <ImageIcon size={20} />
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-bold text-gray-900">{title}</span>
              {department && (
                <span className="truncate text-xs font-medium text-gray-600">{department}</span>
              )}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {/* Phase badge is for faculty/admin preview only; students see just the time. */}
            {previewPhase && (
              <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-gray-500 bg-gray-50 px-2.5 py-1 rounded-md border border-gray-100">
                <Send size={12} />
                <span>Faculty Released: Phase {previewPhase}</span>
              </div>
            )}
            <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-gray-500 bg-gray-50 px-2.5 py-1 rounded-md border border-gray-100">
              <Clock size={12} />
              <span>{time ?? "Unknown"}</span>
            </div>
          </div>
        </button>
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-3xl"
        {...(description ? {} : { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle className="pr-6">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={media.preview_url}
          alt={title}
          className="max-h-[70vh] w-full rounded-lg border border-gray-200 bg-gray-100 object-contain"
        />
        {(documentedBy || time) && (
          <div className="flex shrink-0 items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-medium text-gray-500">
            <FileText size={12} />
            <span>
              {documentedBy ? `Documented by ${documentedBy}` : "Documented"}
              {department && documentedBy !== department ? ` [${department}]` : ""}
              {time ? ` at ${time}` : ""}
            </span>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
