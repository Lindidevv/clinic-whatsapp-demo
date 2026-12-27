import { describe, expect, it } from "vitest";
import {
  getCandidateTimeSlots,
  getClinicConfig,
  getUpcomingWorkingDates,
  listClinics,
} from "./clinics";

describe("clinic registry", () => {
  it("loads EDS dental clinic and a second preset clinic", () => {
    const eds = getClinicConfig("eds");
    expect(eds).not.toBeNull();
    expect(eds?.name).toContain("EDS");
    expect(eds?.services.length).toBeGreaterThanOrEqual(4);
    expect(listClinics().length).toBeGreaterThanOrEqual(2);
    expect(getClinicConfig("unknown-slug")).toBeNull();
  });

  it("generates upcoming working dates skipping Sundays", () => {
    const eds = getClinicConfig("eds")!;
    // 2026-12-27 is Sunday
    const dates = getUpcomingWorkingDates(eds, new Date("2026-12-27T10:00:00Z"), 4);
    expect(dates).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31"]);
  });

  it("returns clinic slots within working hours", () => {
    const eds = getClinicConfig("eds")!;
    const slots = getCandidateTimeSlots(eds, "2026-12-28");
    expect(slots[0]).toBe("09:00");
    expect(slots).toContain("10:00");
    expect(slots).toContain("16:30");
    expect(slots).not.toContain("19:00");
  });
});
