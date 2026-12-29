import Admin from "../admin.model";
import Ambassador from "../../ambassador/ambassador.model";
import { EmailService } from "../../../utils/email.service";
import { createAmbassador, resendAmbassadorWelcome } from "../admin.controller";

jest.mock("../admin.model", () => ({ findOne: jest.fn() }));
jest.mock("../../ambassador/ambassador.model", () => ({ findOne: jest.fn(), findOneAndUpdate: jest.fn(), create: jest.fn() }));
jest.mock("../../../utils/email.service", () => ({ EmailService: { sendAmbassadorWelcomeEmail: jest.fn() } }));

const response = () => {
  const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  return res;
};

describe("manual ambassador onboarding", () => {
  beforeEach(() => jest.resetAllMocks());
  it("reports email failure while retaining the created account", async () => {
    (Ambassador.findOne as jest.Mock).mockResolvedValue(null);
    (Admin.findOne as jest.Mock).mockResolvedValue(null);
    const account = { email: "ada@example.com", firstName: "Ada", lastName: "Okoro" };
    (Ambassador.create as jest.Mock).mockResolvedValue({ ...account, toObject: () => account });
    (EmailService.sendAmbassadorWelcomeEmail as jest.Mock).mockRejectedValue(new Error("unavailable"));
    const log = jest.spyOn(console, "error").mockImplementation(() => {});
    const res = response();
    await createAmbassador({ user: { id: "admin" }, body: { ...account, institution: "University", courseOfStudy: "Science" } } as any, res);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ ...account, emailSent: false });
    log.mockRestore();
  });
  it("only resends to pending accounts", async () => {
    (Ambassador.findOneAndUpdate as jest.Mock).mockResolvedValue(null);
    const res = response();
    await resendAmbassadorWelcome({ params: { id: "1".repeat(24) } } as any, res);
    expect(Ambassador.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        accountStatus: { $in: ["PRELOADED", "PASSWORD_PENDING"] }, passwordSet: false,
      }),
      expect.any(Object),
      { new: true }
    );
    expect(res.status).toHaveBeenCalledWith(404);
    expect(EmailService.sendAmbassadorWelcomeEmail).not.toHaveBeenCalled();
  });
});
