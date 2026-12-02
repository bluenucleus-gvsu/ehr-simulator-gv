import Link from "next/link";
import { getCourseById } from "@/actions/courses";
import { Button } from "@/components/ui/button";
import { getSectionCaseAssignments } from "@/actions/cases";
import { getCaseByCourseId } from "@/actions/cases";
import { routes } from "@/lib/routes";
import { Database } from "../../../../../../database.types";
import CourseAssignmentsClient from "./components/courseAssignmentsClient";

interface CoursePageProps {
  params: Promise<{ id: string }>;
}

export type Course = Database['public']['Tables']['courses']['Row'];

export default async function CoursePage({ params }: CoursePageProps) {
  const resolvedParams = await params;
  const courseId = resolvedParams.id

  const [courseResult, sectionsResult, casesResult] = await Promise.all([
    getCourseById(courseId),
    getSectionCaseAssignments(courseId),
    getCaseByCourseId()
  ]);

  if (!sectionsResult.success || !casesResult.success || !courseResult.success || !courseResult.data) {
    return <div>Error loading data: {sectionsResult.message || casesResult.message || courseResult.message}</div>
  }

  const sectionsData = sectionsResult.data ?? [];
  const casesData = casesResult.data ?? [];
  const courseData = courseResult.data;

  return (
    <div className="h-screen w-full bg-gray-50/50">
      <header className="bg-white border-b px-8 py-4 pb-4 sticky top-0 z-10">
        <div className="flex justify-between items-center">
          <div className="space-y-1">
            <h1 className="text-5xl font-bold tracking-tight ">
              {courseData.code}
            </h1>
            <p className="text-xs text-gray-500">Manage assigned for cases this course.</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href={routes.workspace.courses.id.edit.getHref(courseId)}>
              <Button>Edit Course</Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-8 py-6 space-y-8">
        <CourseAssignmentsClient
          sectionsData={sectionsData}
          casesData={casesData}
        />
      </div>
    </div>
  );
}
