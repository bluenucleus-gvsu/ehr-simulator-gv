"use client"

import { Keyboard, Search, UserRoundPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

const shortcutKeyClassName =
  "inline-flex min-w-8 items-center justify-center rounded-md border border-slate-300 bg-white px-2 py-1 font-mono text-xs font-semibold text-slate-700 shadow-sm"

export default function SearchInstructionDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-1.5">
          <Keyboard className="size-4" />
          Search Instructions
        </Button>
      </DialogTrigger>
      <DialogContent className="h-[80vh] sm:max-w-xl overflow-y-auto">
        <DialogHeader className="text-left">
          <DialogTitle className="text-xl">Search and assign students</DialogTitle>
          <DialogDescription>
            Find unassigned students and add them to a group with your mouse or keyboard.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3">
          <section className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
              <Search className="size-4" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-900">Find a student</h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Type part of a student&apos;s name or email in a group search. Matching unassigned
                students appear as you type, with up to 8 results.
              </p>
            </div>
          </section>

          <section className="flex gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <UserRoundPlus className="size-4" />
            </div>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold text-slate-900">Assign a match</h3>
              <p className="text-sm leading-relaxed text-slate-600">
                Click a student in the results, or press <kbd className={shortcutKeyClassName}>Enter</kbd>
                {" "}to assign the first match.
              </p>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 p-4">
            <h3 className="mb-3 text-sm font-semibold text-slate-900">Keyboard shortcuts</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <div className="flex shrink-0 items-center gap-1">
                  <kbd className={shortcutKeyClassName}>Alt</kbd>
                  <span className="text-slate-400">+</span>
                  <kbd className={shortcutKeyClassName}>S</kbd>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  Jump to the first group search. If no groups exist, one is created in the first
                  section.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <kbd className={shortcutKeyClassName}>Tab</kbd>
                <p className="text-sm leading-relaxed text-slate-600">
                  Move to the next group search when available.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <div className="flex shrink-0 items-center gap-1">
                  <kbd className={shortcutKeyClassName}>Shift</kbd>
                  <span className="text-slate-400">+</span>
                  <kbd className={shortcutKeyClassName}>Tab</kbd>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">
                  Move to the previous group search when available.
                </p>
              </div>
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
