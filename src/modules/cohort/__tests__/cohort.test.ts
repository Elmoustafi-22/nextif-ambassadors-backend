import { cohortStatus } from "../cohort.model";
import Ambassador from "../../ambassador/ambassador.model";
import { Types } from "mongoose";

describe("yearly cohorts", () => {
  const cohort = {
    startDate: new Date("2027-01-01T00:00:00.000Z"),
    endDate: new Date("2027-12-31T23:59:59.999Z"),
  };
  it("moves from planned to active to concluded at the date boundaries", () => {
    expect(cohortStatus(cohort, new Date("2026-12-31T23:59:59.999Z"))).toBe("PLANNED");
    expect(cohortStatus(cohort, cohort.startDate)).toBe("ACTIVE");
    expect(cohortStatus(cohort, cohort.endDate)).toBe("ACTIVE");
    expect(cohortStatus(cohort, new Date("2028-01-01T00:00:00.000Z"))).toBe("CONCLUDED");
  });
  it("honors early conclusion", () => {
    expect(cohortStatus({ ...cohort, concludedAt: new Date("2027-06-01") }, new Date("2027-06-02"))).toBe("CONCLUDED");
  });
  it("retains memberships across multiple years", () => {
    const ids = [new Types.ObjectId(), new Types.ObjectId()];
    const ambassador = new Ambassador({ firstName: "Ada", lastName: "Okoro", email: "ada@example.com", cohortIds: ids });
    expect(ambassador.validateSync()).toBeUndefined();
    expect(ambassador.cohortIds?.map(String)).toEqual(ids.map(String));
  });
});
