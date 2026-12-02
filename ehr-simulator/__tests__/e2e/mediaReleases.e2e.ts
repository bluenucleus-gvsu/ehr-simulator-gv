import { test, expect, type Browser, type Page } from "@playwright/test";
import { routes } from "@/lib/routes";

import { authState, createServiceClient } from "../../playwright/helpers/auth";

test.describe.configure({ mode: "serial" });

// Dedicated media-release fixture case from seed.sql
const MEDIA_CASE_ID = "f1d0a110-4e1a-4a11-8110-000000000001";
const MEDIA_SECTION_ID = "f1d0a110-4e1a-4a11-8110-000000000002";
const GROUP_A_SESSION_ID = "f1d0a110-4e1a-4a11-8110-000000000003";
const GROUP_B_SESSION_ID = "f1d0a110-4e1a-4a11-8110-000000000004";
const GROUP_A_ID = "c3d4e5f6-a7b8-4c5d-0e1f-2a3b4c5d6e7f";
const GROUP_NAME = "Group A";
const FACULTY_EMAIL = "e2e.faculty@gvsu.edu";
const CASE_TITLE = "Media Release Test";
const PATIENT_NAME = "Taylor Media";

const BASELINE_XRAY_ID = "f1d0a110-4e1a-4a11-8110-000000000005";
const PHASE_2_ECG_ID = "f1d0a110-4e1a-4a11-8110-000000000006";
const PHASE_3_MRI_ID = "f1d0a110-4e1a-4a11-8110-000000000007";
const PHASE_2_ECG = "Phase 2 ECG Strip";

const TINY_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const MEDIA_FIXTURES = [
  {
    id: BASELINE_XRAY_ID,
    case_id: MEDIA_CASE_ID,
    preview_url: TINY_PNG,
    title: "Baseline Chest X-ray",
    description: "Pre-sim baseline imaging.",
    department: "Radiology",
    provider: "Jamie Rivera, RT",
    time_offset: -30,
    phase: 1,
    is_in_presim: true,
  },
  {
    id: PHASE_2_ECG_ID,
    case_id: MEDIA_CASE_ID,
    preview_url: TINY_PNG,
    title: PHASE_2_ECG,
    description: "ST elevation in leads II, III, and aVF.",
    department: "Cardiology",
    provider: "Jane Smith, RN",
    time_offset: null,
    phase: 2,
    is_in_presim: false,
  },
  {
    id: PHASE_3_MRI_ID,
    case_id: MEDIA_CASE_ID,
    preview_url: TINY_PNG,
    title: "Phase 3 MRI Brain",
    description: "Small acute infarct in the left MCA territory.",
    department: "Radiology",
    provider: "Dr. Alex Chen",
    time_offset: null,
    phase: 3,
    is_in_presim: false,
  },
];

let facultyUrl: string;

const mediaTrigger = (page: Page, id: string) => page.getByTestId(`media-trigger-${id}`);
const phaseCard = (page: Page, phase: number) => page.getByTestId(`release-phase-card-${phase}`);
const releaseItemByName = (page: Page, phase: number, name: string) =>
  phaseCard(page, phase).getByTestId(`release-item-${name}`);

const chartUrl = (sessionId: string, tab: string) =>
  routes.simulation.chart.getHref(MEDIA_CASE_ID, sessionId, tab);

const setSessionState = async (
  sessionIds: string[],
  state: { started_at: string | null; status: string },
) => {
  const service = createServiceClient();
  const { error } = await service
    .from("case_sessions")
    .update({ ...state, started_at: state.started_at ?? undefined })
    .in("id", sessionIds);
  if (error) throw new Error(`Failed to update sessions: ${error.message}`);
};

const startSession = async () =>
  setSessionState([GROUP_A_SESSION_ID, GROUP_B_SESSION_ID], {
    started_at: new Date(Date.now() - 5 * 60_000).toISOString(),
    status: "in progress",
  });

const stopSession = async () =>
  setSessionState([GROUP_A_SESSION_ID, GROUP_B_SESSION_ID], {
    started_at: null,
    status: "assigned",
  });

/** Restores the case to exactly the seeded media fixtures; cascades releases away. */
const resetMediaFixture = async () => {
  const service = createServiceClient();
  const { error } = await service.from("case_images").delete().eq("case_id", MEDIA_CASE_ID);
  if (error) throw new Error(`Failed to clear media fixtures: ${error.message}`);
  const { error: insertError } = await service
    .from("case_images")
    .upsert(MEDIA_FIXTURES, { onConflict: "id" });
  if (insertError) throw new Error(`Failed to seed media fixtures: ${insertError.message}`);
};

const newRolePage = async (browser: Browser, role: "faculty" | "student") => {
  const context = await browser.newContext({ storageState: authState(role) });
  return { context, page: await context.newPage() };
};

const openStudentChart = async (browser: Browser, sessionId: string, tab: string) => {
  const { context, page } = await newRolePage(browser, "student");
  await page.goto(chartUrl(sessionId, tab));
  await expect(page.getByText(PATIENT_NAME).first()).toBeVisible({ timeout: 15_000 });
  return { context, page };
};

const openReleasePanel = async (page: Page) => {
  await page.goto(facultyUrl);
  await expect(page.getByRole("heading", { name: CASE_TITLE })).toBeVisible();
  const groupCard = page.getByTestId(`group-card-${GROUP_A_ID}`);
  await groupCard.getByRole("button", { name: "View Releasable Items" }).click();
  await expect(page.getByText(`Release Content – ${GROUP_NAME}`)).toBeVisible();
};

test.beforeAll(async () => {
  const service = createServiceClient();
  const { data: facultyUser } = await service
    .from("users")
    .select("id")
    .eq("email", FACULTY_EMAIL)
    .single();
  if (!facultyUser) throw new Error("e2e faculty user not provisioned");
  facultyUrl = routes.workspace["sim-management"].section.getHref(MEDIA_SECTION_ID);
});

test.beforeEach(async () => {
  await resetMediaFixture();
  await startSession();
});

test.afterAll(async () => {
  await resetMediaFixture();
  await stopSession();
});

test.describe("media release lifecycle", () => {
  test("pre-release chart shows only baseline media, staged media stays hidden", async ({
    browser,
  }) => {
    const student = await openStudentChart(browser, GROUP_A_SESSION_ID, "media");
    await expect(mediaTrigger(student.page, BASELINE_XRAY_ID)).toBeVisible({ timeout: 10_000 });
    await expect(mediaTrigger(student.page, PHASE_2_ECG_ID)).toHaveCount(0);
    await expect(mediaTrigger(student.page, PHASE_3_MRI_ID)).toHaveCount(0);
    await student.context.close();
  });

  test("faculty releases phase 2 media, the student sees it live, and un-release removes it", async ({
    browser,
  }) => {
    const student = await newRolePage(browser, "student");
    await student.page.goto(chartUrl(GROUP_A_SESSION_ID, "overview"));
    await expect(student.page.getByText(PATIENT_NAME).first()).toBeVisible({ timeout: 15_000 });

    const faculty = await newRolePage(browser, "faculty");
    await openReleasePanel(faculty.page);

    await expect(phaseCard(faculty.page, 2)).toContainText("1 Media item");
    await expect(phaseCard(faculty.page, 3)).toContainText("1 Media item");

    await releaseItemByName(faculty.page, 2, PHASE_2_ECG).click();
    await expect(
      faculty.page.getByText(`${PHASE_2_ECG} released to ${GROUP_NAME}.`),
    ).toBeVisible();
    await expect(faculty.page.getByTestId("released-items-heading")).toContainText("(1)");

    // Group A's student is notified and can open the released media.
    await expect(
      student.page.getByText("New 1 media item available."),
    ).toBeVisible({ timeout: 10_000 });
    await student.page.getByRole("button", { name: "Open Media" }).click();

    await expect(mediaTrigger(student.page, PHASE_2_ECG_ID)).toBeVisible({ timeout: 10_000 });
    await expect(mediaTrigger(student.page, PHASE_3_MRI_ID)).toHaveCount(0);
    await mediaTrigger(student.page, PHASE_2_ECG_ID).click();
    await expect(student.page.getByRole("img", { name: PHASE_2_ECG })).toBeVisible();
    await expect(
      student.page.getByText("Documented by Jane Smith, RN [Cardiology]"),
    ).toBeVisible();

    // Session isolation: Group B's session has no release, so the ECG is absent
    // while baseline media still renders.
    const otherStudent = await openStudentChart(browser, GROUP_B_SESSION_ID, "media");
    await expect(mediaTrigger(otherStudent.page, BASELINE_XRAY_ID)).toBeVisible({
      timeout: 10_000,
    });
    await expect(mediaTrigger(otherStudent.page, PHASE_2_ECG_ID)).toHaveCount(0);

    // Un-release propagates live to the student chart.
    await faculty.page.getByTestId(`unrelease-item-${PHASE_2_ECG}`).click();
    await expect(faculty.page.getByText("Content removed from this group's chart.")).toBeVisible();
    await expect
      .poll(async () => mediaTrigger(student.page, PHASE_2_ECG_ID).count(), { timeout: 10_000 })
      .toBe(0);

    await faculty.context.close();
    await student.context.close();
    await otherStudent.context.close();
  });
});
