import Admin from "../admin.model";
import Ambassador from "../../ambassador/ambassador.model";
import { EmailService } from "../../../utils/email.service";
import { acceptAdminInvite, inviteAdmin, resendAdminInvite } from "../adminInvitations";

jest.mock("../admin.model", () => ({ findOne: jest.fn(), create: jest.fn(), findOneAndUpdate: jest.fn() }));
jest.mock("../../ambassador/ambassador.model", () => ({ findOne: jest.fn() }));
jest.mock("../../../utils/password", () => ({ hashPassword: jest.fn(async () => "password-hash") }));
jest.mock("../../../utils/email.service", () => ({ EmailService: { sendAdminInvitation: jest.fn() } }));

const response = () => {
  const res: any = { status: jest.fn().mockReturnThis(), json: jest.fn().mockReturnThis() };
  return res;
};
const form = { firstName: "Ada", lastName: "Okoro", email: "ADA@example.com", title: "Manager" };

describe("admin invitations", () => {
  beforeEach(() => jest.resetAllMocks());

  it("rejects duplicate addresses", async () => {
    (Admin.findOne as jest.Mock).mockResolvedValue({ _id: "existing" });
    (Ambassador.findOne as jest.Mock).mockResolvedValue(null);
    const res = response();
    await inviteAdmin({ body: form } as any, res);
    expect(res.status).toHaveBeenCalledWith(409);
    expect(Admin.create).not.toHaveBeenCalled();
  });

  it("stores only a hash of the invitation token and reports email failures", async () => {
    (Admin.findOne as jest.Mock).mockResolvedValue(null);
    (Ambassador.findOne as jest.Mock).mockResolvedValue(null);
    (EmailService.sendAdminInvitation as jest.Mock).mockRejectedValue(new Error("provider unavailable"));
    const res = response();
    await inviteAdmin({ body: form } as any, res);
    const token = (EmailService.sendAdminInvitation as jest.Mock).mock.calls[0][1];
    const record = (Admin.create as jest.Mock).mock.calls[0][0];
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(record.inviteTokenHash).not.toBe(token);
    expect(record.email).toBe("ada@example.com");
    expect(record.passwordSet).toBe(false);
    expect(res.json).toHaveBeenCalledWith({ emailSent: false });
  });

  it("rejects invalid tokens and only accepts pending unexpired invitations", async () => {
    const res = response();
    await acceptAdminInvite({ body: { token: "bad", password: "password123" } } as any, res);
    expect(res.status).toHaveBeenCalledWith(400);
    (Admin.findOneAndUpdate as jest.Mock).mockResolvedValue(null);
    await acceptAdminInvite({ body: { token: "a".repeat(64), password: "password123" } } as any, res);
    const filter = (Admin.findOneAndUpdate as jest.Mock).mock.calls[0][0];
    expect(filter).toEqual(expect.objectContaining({ inviteRequired: true, passwordSet: false, accountStatus: "PRELOADED", inviteExpires: { $gt: expect.any(Date) } }));
    expect(res.status).toHaveBeenCalledWith(400);
  });

  it("does not resend invitations for active accounts", async () => {
    (Admin.findOneAndUpdate as jest.Mock).mockResolvedValue(null);
    const res = response();
    await resendAdminInvite({ params: { id: "1".repeat(24) } } as any, res);
    expect((Admin.findOneAndUpdate as jest.Mock).mock.calls[0][0]).toEqual(expect.objectContaining({ passwordSet: false, accountStatus: "PRELOADED" }));
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
