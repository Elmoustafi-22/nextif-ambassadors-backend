import { listCohorts, createCohort, concludeCohort, assignCohort, bulkAssignClass } from "../cohort/cohort.controller";
import { Router } from "express";
import { inviteAdmin, resendAdminInvite } from "./adminInvitations";
import { protect } from "../../middlewares/auth.middleware";
import { role } from "../../middlewares/roles.middleware";
import { upload, csvUpload } from "../../middlewares/upload.middleware";
import { validate } from "../../middlewares/validation.middleware";
import { createAmbassadorSchema } from "../../utils/validation.schemas";
import {
  resendAmbassadorWelcome,
  getAdminProfile,
  updateAdminProfile,
  getAllAmbassadors,
  createAmbassador,
  getAmbassadorById,
  updateAmbassadorStatus,
  updateAmbassador,
  bulkOnboardAmbassadors,
  sendMessage,
  sendAnnouncement,
  forceResetAmbassadorPassword,
  getDashboardStats,
  changeAdminPassword,
  deleteAmbassador,
  getAllAdmins,
  getAdminById,
  sendAdminMessage,
} from "./admin.controller";

const adminRouter = Router();

// Protect all routes with Auth and Admin Role
adminRouter.use(protect);
adminRouter.use(role(["ADMIN"]));

// Admin Profile
adminRouter.get("/me", getAdminProfile);
adminRouter.patch("/me", updateAdminProfile);
adminRouter.patch("/change-password", changeAdminPassword);

// Dashboard Stats
adminRouter.get("/stats", getDashboardStats);

// Messaging / Announcements
adminRouter.post("/messages", sendMessage); // To Ambassador
adminRouter.post("/announcements", sendAnnouncement);

// Admin Directory & Internal Messaging
adminRouter.get("/list", getAllAdmins); // /api/v1/admin/list
adminRouter.get("/list/:id", getAdminById);
adminRouter.post("/invitations", inviteAdmin);
adminRouter.post("/invitations/:id/resend", resendAdminInvite);
adminRouter.post("/internal-messages", sendAdminMessage);

adminRouter.get("/cohorts", listCohorts);
adminRouter.post("/cohorts", createCohort);
adminRouter.patch("/cohorts/:id/conclude", concludeCohort);
adminRouter.post("/ambassadors/:id/cohorts", assignCohort);
adminRouter.get("/ambassador-classes", listCohorts);
adminRouter.post("/ambassador-classes", createCohort);
adminRouter.patch("/ambassador-classes/:id/conclude", concludeCohort);
adminRouter.post("/ambassadors/:id/ambassador-classes", assignCohort);
adminRouter.post("/ambassadors/assign-class", bulkAssignClass);

// Ambassador Management (Admin View)
adminRouter.post(
  "/ambassadors/bulk",
  csvUpload.single("file"),
  bulkOnboardAmbassadors
); // Bulk Import
adminRouter.get("/ambassadors", getAllAmbassadors);
adminRouter.post(
  "/ambassadors",
  validate(createAmbassadorSchema),
  createAmbassador
);
adminRouter.get("/ambassadors/:id", getAmbassadorById);
adminRouter.patch("/ambassadors/:id", updateAmbassador);
adminRouter.patch("/ambassadors/:id/status", updateAmbassadorStatus);
adminRouter.post("/ambassadors/:id/force-reset", forceResetAmbassadorPassword);
adminRouter.post("/ambassadors/:id/resend-welcome", resendAmbassadorWelcome);
adminRouter.delete("/ambassadors/:id", deleteAmbassador);

export default adminRouter;
