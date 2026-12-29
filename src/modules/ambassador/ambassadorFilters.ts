// Shared by the directory and bulk assignment so "all matching" uses the same filters.
export function ambassadorFilters(filters: { status?: unknown; class?: unknown; cohort?: unknown; search?: unknown }) {
  const { status, search } = filters;
  const classId = filters.class ?? filters.cohort;
  if ((status !== undefined && typeof status !== "string") ||
      (search !== undefined && typeof search !== "string") ||
      (classId !== undefined && typeof classId !== "string")) return null;
  const query: Record<string, any> = {};
  if (status) query.accountStatus = status;
  if (classId === "unassigned") query["cohortIds.0"] = { $exists: false };
  else if (classId) {
    if (!/^[a-f\d]{24}$/i.test(classId)) return null;
    query.cohortIds = classId;
  }
  if (search) {
    const escaped = (search as string).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.$or = ["firstName", "lastName", "email"].map(field => ({ [field]: { $regex: escaped, $options: "i" } }));
  }
  return query;
}
