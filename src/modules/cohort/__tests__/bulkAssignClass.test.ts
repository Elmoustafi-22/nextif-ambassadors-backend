import { bulkAssignClass } from "../cohort.controller";
import Cohort from "../cohort.model";
import Ambassador from "../../ambassador/ambassador.model";
import { ambassadorFilters } from "../../ambassador/ambassadorFilters";

jest.mock("../cohort.model", () => ({ __esModule: true, default: { exists: jest.fn() } }));
jest.mock("../../ambassador/ambassador.model", () => ({ __esModule: true, default: { updateMany: jest.fn() } }));

const classId = "1".repeat(24);
const id = "2".repeat(24);
const response = () => ({ status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() });

describe("bulk class assignment", () => {
  beforeEach(() => {
    jest.resetAllMocks();
    (Cohort.exists as jest.Mock).mockResolvedValue({ _id: classId });
    (Ambassador.updateMany as jest.Mock).mockResolvedValue({ matchedCount: 2, modifiedCount: 1 });
  });
  it("adds the class to selected accounts and reports existing memberships", async () => {
    const res = response();
    await bulkAssignClass({ body: { classId, ids: [id] } } as any, res as any);
    expect(Ambassador.updateMany).toHaveBeenCalledWith({ _id: { $in: [id] } }, { $addToSet: { cohortIds: classId } });
    expect(res.json).toHaveBeenCalledWith({ matchedCount: 2, assignedCount: 1 });
  });
  it("uses directory filters and exclusions for all matching", async () => {
    const res = response();
    const filters = { search: "Ada", status: "ACTIVE", class: "unassigned" };
    await bulkAssignClass({ body: { classId, allMatching: true, filters, excludedIds: [id] } } as any, res as any);
    expect(Ambassador.updateMany).toHaveBeenCalledWith(
      { ...ambassadorFilters(filters), _id: { $nin: [id] } }, { $addToSet: { cohortIds: classId } }
    );
  });
  it("rejects an empty explicit selection", async () => {
    const res = response();
    await bulkAssignClass({ body: { classId, ids: [] } } as any, res as any);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(Ambassador.updateMany).not.toHaveBeenCalled();
  });
});
