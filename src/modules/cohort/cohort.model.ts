import { Schema, model } from "mongoose";

interface ICohort {
  name: string;
  startDate: Date;
  endDate: Date;
  concludedAt?: Date;
}

const cohortSchema = new Schema<ICohort>({
  name: { type: String, required: true, trim: true, unique: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  concludedAt: Date,
}, { timestamps: true });

export function cohortStatus(cohort: { startDate: Date; endDate: Date; concludedAt?: Date }, now = new Date()) {
  if (cohort.concludedAt || now > cohort.endDate) return "CONCLUDED";
  if (now < cohort.startDate) return "PLANNED";
  return "ACTIVE";
}

export default model<ICohort>("Cohort", cohortSchema);
