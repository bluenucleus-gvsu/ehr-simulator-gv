'use client'

import { ChevronDown, ChevronUp, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TimeOffsetInput } from "@/app/workspace/case-builder/components/timeOffsetInput";
import { specialties, timeOffsetPartsFromMinutes } from "@/utils/form";
import type { MediaItem } from "@/utils/form";
import Image from "next/image";
import { useState } from "react";

function mediaTimeOffsetLabel(media: MediaItem): string {
  if (media.phase > 1) return "Released live";
  if (media.timeOffset === null) return "Time not set";
  if (media.timeOffset === 0) return "0h 0m before simulation start";

  const { days, hours, minutes } = timeOffsetPartsFromMinutes(media.timeOffset);
  const parts = [
    days ? `${days}d` : null,
    hours ? `${hours}h` : null,
    minutes ? `${minutes}m` : null,
  ].filter(Boolean);
  const sign = media.timeOffset < 0 ? "-" : "+";
  return `${sign}${parts.join(", ")} ${media.timeOffset < 0 ? "before" : "after"} simulation start`;
}

interface MediaItemCollapsibleProps {
  media: MediaItem;
  phases: number[];
  disabled: boolean;
  onUpdate: (values: Partial<MediaItem>) => void;
  onRemove: () => void;
}

export function MediaItemCollapsible({
  media,
  phases,
  disabled,
  onUpdate,
  onRemove,
}: MediaItemCollapsibleProps) {
  const [isOpen, setIsOpen] = useState(false);
  const isPdf = new URL(media.previewUrl).pathname.toLowerCase().endsWith('.pdf')

  return (
    <Collapsible
      open={isOpen}
      onOpenChange={setIsOpen}
      className="overflow-hidden rounded-lg border bg-white shadow-sm"
    >
      <div className="flex items-start gap-2 hover:bg-slate-100/50  px-4 pt-3 pb-1">
        <CollapsibleTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            className="group grid min-w-0 flex-1 cursor-pointer grid-cols-1 text-left"
          >
            <span className="truncate font-semibold text-slate-800">
              {media.title || "Untitled media"}
            </span>
            <span className="truncate text-sm text-slate-500">
              {[mediaTimeOffsetLabel(media), media.department.trim()]
                .filter(Boolean)
                .join(" · ")}
            </span>
            <ChevronDown className="place-self-center size-4 group-data-[state=open]:text-transparent text-slate-500" />
          </button>
        </CollapsibleTrigger>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Remove ${media.title || "media"}`}
          disabled={disabled}
          onClick={onRemove}
          className="size-6 shrink-0 p-0 text-slate-400 hover:text-red-600 hover:bg-red-100"
        >
          <X className="size-5" />
        </Button>
      </div>
      <CollapsibleContent className="border-t">
        <div className="grid items-start gap-8 p-6">
          <div className="grid grid-cols-[2fr_1fr] gap-x-16 gap-y-8">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor={`media-title-${media.id}`}>Media Title</Label>
                <Input
                  id={`media-title-${media.id}`}
                  value={media.title}
                  disabled={disabled}
                  placeholder="e.g. CT Head & Neck Angiogram"
                  onChange={(event) => onUpdate({ title: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label>Department</Label>
                <Select value={media.department} onValueChange={(value) => onUpdate({ department: value })}>
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Select department..." />
                    <ChevronDown />
                  </SelectTrigger>
                  <SelectContent>
                    {specialties.map((s, i) => <SelectItem key={i} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`media-provider-${media.id}`}>Provider</Label>
                <Input
                  id={`media-provider-${media.id}`}
                  value={media.provider}
                  disabled={disabled}
                  placeholder="e.g. Jane Smith, RN"
                  onChange={(event) => onUpdate({ provider: event.target.value })}
                />
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label htmlFor={`media-description-${media.id}`}>Description</Label>
                <Textarea
                  id={`media-description-${media.id}`}
                  value={media.description}
                  disabled={disabled}
                  placeholder="Describe the findings or relevant details."
                  rows={3}
                  onChange={(event) => onUpdate({ description: event.target.value })}
                />
              </div>
            </div>
            <div className="grid gap-3 items-start">
              <div className="space-y-1.5">
                <Label htmlFor={`media-phase-${media.id}`}>Release Phase</Label>
                <Select
                  value={String(media.phase ?? 1)}
                  disabled={disabled}
                  onValueChange={(value) => {
                    const phase = Number(value);
                    onUpdate({
                      phase,
                      isInPresim: phase > 1 ? false : media.isInPresim,
                      timeOffset: phase > 1 ? null : media.timeOffset ?? 0,
                    });
                  }}
                >
                  <SelectTrigger id={`media-phase-${media.id}`}>
                    <SelectValue />
                    <ChevronDown />
                  </SelectTrigger>
                  <SelectContent>
                    {phases.map((phase) => (
                      <SelectItem key={phase} value={String(phase)}>
                        Phase {phase}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`media-presim-${media.id}`}
                  checked={!media.isInPresim}
                  disabled={(media.phase ?? 1) > 1 || disabled}
                  onCheckedChange={(checked) => onUpdate({ isInPresim: !checked })}
                />
                <Label htmlFor={`media-presim-${media.id}`} className="text-sm font-normal">
                  Exclude from Pre-Sim
                </Label>
              </div>
              <div className="space-y-1.5 w-64">
                <Label>Time Offset</Label>
                {media.phase > 1 ? (
                  <p className="rounded-md border bg-slate-50 px-3 py-2 text-sm text-slate-500">
                    Released live
                  </p>
                ) : (
                  <TimeOffsetInput
                    idPrefix={`media-offset-${media.id}`}
                    value={media.timeOffset}
                    onChange={(timeOffset) => onUpdate({ timeOffset })}
                    direction="before"
                    disabled={disabled}
                  />
                )}
              </div>
            </div>
          </div>

          {isPdf ?
            <div className="h-140 w-full overflow-hidden rounded-lg bg-slate-100/50 border">
              <iframe src={media.previewUrl} title="Clinical Document" className="h-140 w-full" />
            </div>
            :
            <div className="relative h-120 w-full overflow-hidden rounded-lg bg-slate-100/50 border">
              <Image
                src={media.previewUrl}
                alt={media.title || "Case media"}
                fill
                className="object-contain"
              />
            </div>
          }
        </div>
        <CollapsibleTrigger asChild>
          <button
            type="button"
            disabled={disabled}
            className="flex w-full cursor-pointer items-center justify-center py-1.5 text-slate-500 hover:bg-slate-100/50"
          >
            <ChevronUp className="size-4" />
          </button>
        </CollapsibleTrigger>
      </CollapsibleContent>
    </Collapsible>
  );
}
