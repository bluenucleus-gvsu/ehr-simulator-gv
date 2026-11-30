"use client"
import { Student } from "./courseForm"
import { cn } from "@/lib/utils"
import { User } from "lucide-react"

interface StudentBlockProps {
  student: Student
}

export const StudentBlock = ({
  student,
}: StudentBlockProps) => {
  return (
    <div
      className={cn(
        `flex w-full items-center gap-2 p-2 bg-white rounded border border-slate-200 hover:bg-slate-100 cursor-move transition-all select-none`,
      )}
    >
      <User className="size-4 text-slate-400 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-slate-900 truncate">
          {student.full_name ?? "Unknown"}
        </p>
        <p className="text-xs text-slate-500 truncate">
          {student.email ?? ""}
        </p>
      </div>
    </div>
  )
}

export default StudentBlock