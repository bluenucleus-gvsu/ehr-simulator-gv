import { beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { getMedia } from "@/actions/simulation";

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(),
}));

const CASE_ID = "11111111-1111-4111-8111-111111111111";
const SESSION_ID = "22222222-2222-4222-8222-222222222222";

function createBuilder(result: { data?: unknown; error?: { message: string } | null }) {
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "eq"]) {
    builder[method] = vi.fn(() => builder);
  }
  builder.maybeSingle = vi.fn(async () => result);
  builder.then = (
    resolve: (value: typeof result) => unknown,
    reject: (reason: unknown) => unknown,
  ) => Promise.resolve(result).then(resolve, reject);
  return builder;
}

function setClient(results: Record<string, { data?: unknown; error?: { message: string } | null }>) {
  const client = {
    from: vi.fn((table: string) => createBuilder(results[table] ?? { data: [], error: null })),
  };
  vi.mocked(createClient).mockReturnValue(client as never);
}

describe("getMedia", () => {
  beforeEach(() => vi.mocked(createClient).mockReset());

  it("returns phase 1 and this session's released media only", async () => {
    setClient({
      case_images: {
        data: [
          { id: "baseline", preview_url: "baseline.png", title: "CT Chest", description: "Findings", department: "Radiology", provider: "Jane Smith, RN", time_offset: -30, phase: 1, is_in_presim: true },
          { id: "released", preview_url: "released.png", title: "MRI Brain", description: null, department: null, provider: null, time_offset: null, phase: 2, is_in_presim: false },
          { id: "pending", preview_url: "pending.png", title: null, description: null, department: null, provider: null, time_offset: null, phase: 3, is_in_presim: false },
        ],
        error: null,
      },
      case_media_releases: { data: [{ item_id: "released" }], error: null },
    });

    const result = await getMedia(CASE_ID, SESSION_ID, false);

    expect(result.success).toBe(true);
    expect(result.data?.map((image) => image.id)).toEqual(["baseline", "released"]);
    // Authored metadata flows through to the student view.
    expect(result.data?.[0]).toMatchObject({
      title: "CT Chest",
      description: "Findings",
      department: "Radiology",
      provider: "Jane Smith, RN",
      time_offset: -30,
    });
  });

  it("does not let a release bypass presimulation visibility", async () => {
    setClient({
      case_images: {
        data: [{ id: "staged", preview_url: "staged.png", phase: 2, is_in_presim: false }],
        error: null,
      },
      case_media_releases: { data: [{ item_id: "staged" }], error: null },
    });

    const result = await getMedia(CASE_ID, SESSION_ID, true);

    expect(result.success).toBe(true);
    expect(result.data).toEqual([]);
  });

  it("stage-releases every media item for preview sessions", async () => {
    setClient({
      case_images: {
        data: [
          { id: "baseline", preview_url: "baseline.png", phase: 1, is_in_presim: true },
          { id: "staged2", preview_url: "staged2.png", phase: 2, is_in_presim: false },
          { id: "staged3", preview_url: "staged3.png", phase: 3, is_in_presim: false },
        ],
        error: null,
      },
    });

    const result = await getMedia(CASE_ID, "preview", false);

    expect(result.success).toBe(true);
    expect(result.data?.map((image) => image.id)).toEqual(["baseline", "staged2", "staged3"]);
  });
});
