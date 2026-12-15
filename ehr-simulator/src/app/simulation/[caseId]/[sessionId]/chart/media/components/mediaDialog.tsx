'use client'

import { Clock, FileText, Send } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { CaseMediaView } from "@/actions/simulation";
import Image from "next/image";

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
  const isPdf = new URL(media.preview_url).pathname.toLowerCase().endsWith('.pdf')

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
              <FileText size={20} />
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
        {...(description ? {} : { "aria-describedby": undefined })}
        className="sm:max-w-4xl"
      >
        <DialogHeader>
          <DialogTitle className="pr-6">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {isPdf ?
          <div className="h-140 w-full overflow-hidden rounded-lg bg-slate-100/50 border">
            <iframe src={media.preview_url} title="Clinical Document" className="h-140 w-full" />
          </div>
          :
          <div className="relative h-120 w-full rounded-lg border border-gray-200 bg-gray-100">
            <Image
              src={media.preview_url}
              alt={media.title || "Case media"}
              fill
              className="object-contain"
            />
          </div>
        }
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
