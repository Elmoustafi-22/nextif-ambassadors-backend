import { Request, Response } from "express";
import { isValidObjectId } from "mongoose";
import Cohort, { cohortStatus } from "./cohort.model";
import Ambassador from "../ambassador/ambassador.model";

export async function listCohorts(_req: Request, res: Response) {
  const cohorts = await Cohort.find().sort({ startDate: -1 }).lean();
  const data = await Promise.all(cohorts.map(async cohort => ({
    ...cohort, status: cohortStatus(cohort),
    ambassadorCount: await Ambassador.countDocuments({ cohortIds: cohort._id }),
  })));
  res.json(data);
}

export async function createCohort(req: Request, res: Response) {
  const { name, startDate, endDate } = req.body;
  const validDate = (value: unknown): value is string =>
    typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (typeof name !== "string" || !name.trim() || name.trim().length > 100 ||
      !validDate(startDate) || !validDate(endDate) || endDate < startDate)
    return res.status(400).json({ message: "Enter a cohort name and valid dates, with the end on or after the start." });
  try {
    const cohort = await Cohort.create({
      name: name.trim(), startDate: new Date(startDate), endDate: new Date(endDate + "T23:59:59.999Z"),
    });
    res.status(201).json({ ...cohort.toObject(), status: cohortStatus(cohort), ambassadorCount: 0 });
  } catch (error: any) {
    if (error.code === 11000) return res.status(409).json({ message: "A cohort with this name already exists." });
    throw error;
  }
}

export async function concludeCohort(req: Request, res: Response) {
  if (!isValidObjectId(req.params.id)) return res.status(400).json({ message: "Invalid cohort." });
  const cohort = await Cohort.findByIdAndUpdate(req.params.id, { $set: { concludedAt: new Date() } }, { new: true });
  if (!cohort) return res.status(404).json({ message: "Cohort not found." });
  res.json({ ...cohort.toObject(), status: cohortStatus(cohort) });
}

// Supports historical backfill as well as membership in a later year.
export async function assignCohort(req: Request, res: Response) {
  const cohortId = req.body.classId ?? req.body.cohortId;
  if (!isValidObjectId(req.params.id) || typeof cohortId !== "string" || !isValidObjectId(cohortId))
    return res.status(400).json({ message: "Invalid ambassador or cohort." });
  if (!await Cohort.exists({ _id: cohortId })) return res.status(404).json({ message: "Cohort not found." });
  const ambassador = await Ambassador.findByIdAndUpdate(req.params.id, { $addToSet: { cohortIds: cohortId } }, { new: true });
  if (!ambassador) return res.status(404).json({ message: "Ambassador not found." });
  res.json({ message: "Cohort assigned." });
}

export async function resolveCohort(value: unknown): Promise<string | undefined | null> {
  if (value === undefined || value === "") return undefined;
  if (typeof value !== "string" || !isValidObjectId(value)) return null;
  return await Cohort.exists({ _id: value }) ? value : null;
}
