import { Request, Response } from "express";
import { generateResetToken } from "../../utils/resetToken";
import Ambassador, { IAmbassador } from "../ambassador/ambassador.model";
import Admin, { IAdmin } from "../admin/admin.model";
import { generateToken } from "../../utils/jwt";
import { comparePassword, hashPassword } from "../../utils/password";
import { Model } from "mongoose";
import crypto from "crypto";

/**
 * AMBASSADOR FIRST LOGIN
 */

export const ambassadorFirstLoginController = async (
  req: Request,
  res: Response
) => {
  const { email, lastName } = req.body;
  console.log(`[FirstLogin] Ambassador first-time login attempt. Email: ${email}, LastName: ${lastName}`);

  const ambassador = await Ambassador.findOne({
    email: email.toLowerCase(),
  });

  if (!ambassador) {
    console.log(`[FirstLogin] Ambassador NOT found in database for email: ${email}`);
    return res.status(401).json({
      message: "Invalid credentials",
    });
  }

  console.log(`[FirstLogin] Ambassador found. accountStatus: ${ambassador.accountStatus}, passwordSet: ${ambassador.passwordSet}, dbLastName: ${ambassador.lastName}`);

  if (ambassador.accountStatus === "SUSPENDED") {
    console.log(`[FirstLogin] Login rejected: Account suspended.`);
    return res.status(403).json({
      message: "Account suspended",
    });
  }

  if (ambassador.passwordSet) {
    console.log(`[FirstLogin] Login rejected: Password already set.`);
    return res.status(400).json({
      message: "Password already set. Please login normally",
    });
  }

  if (ambassador.lastName.toLowerCase() !== lastName.toLowerCase()) {
    console.log(`[FirstLogin] Login rejected: Last name mismatch. Expected: ${ambassador.lastName}, Got: ${lastName}`);
    return res.status(401).json({
      message: "Invalid credentials",
    });
  }

  ambassador.accountStatus = "PASSWORD_PENDING";
  await ambassador.save();

  const tempToken = generateToken({
    id: ambassador._id.toString(),
    role: "AMBASSADOR",
  });

  return res.json({
    requiresPasswordReset: true,
    token: tempToken,
    user: {
      id: ambassador._id.toString(),
      email: ambassador.email,
      role: "ambassador",
      firstName: ambassador.firstName,
      lastName: ambassador.lastName,
      profile: ambassador.profile,
      isFirstLogin: true,
    },
  });
};

export const ambassadorLoginController = async (
  req: Request,
  res: Response
) => {
  const { email, password } = req.body;
  console.log(`[Login] Ambassador login attempt. Email: ${email}`);

  const ambassador = await Ambassador.findOne({
    email: email.toLowerCase(),
  }).select("+password");

  if (!ambassador) {
    console.log(`[Login] Ambassador NOT found in database for email: ${email}`);
    return res.status(401).json({
      message: "Invalid credentials",
    });
  }

  console.log(`[Login] Ambassador found. accountStatus: ${ambassador.accountStatus}, passwordSet: ${ambassador.passwordSet}, hasPasswordInDb: ${!!ambassador.password}`);

  if (ambassador.accountStatus === "SUSPENDED") {
    console.log(`[Login] Login rejected: Account suspended.`);
    return res.status(403).json({
      message: "Account suspended",
    });
  }

  if (!ambassador.passwordSet) {
    console.log(`[Login] Login rejected: Password not set.`);
    return res.status(400).json({
      message:
        "Password not set. Use first login (your email and lastname as password)",
    });
  }

  const isMatch = await comparePassword(
    password,
    ambassador.password as string
  );
  console.log(`[Login] Password comparison result: ${isMatch}`);

  if (!isMatch) {
    return res.status(401).json({
      message: "Invalid credentials",
    });
  }

  const token = generateToken({
    id: ambassador._id.toString(),
    role: "AMBASSADOR",
  });

  return res.json({
    token,
    user: {
      id: ambassador._id.toString(),
      email: ambassador.email,
      role: "ambassador",
      firstName: ambassador.firstName,
      lastName: ambassador.lastName,
      profile: ambassador.profile,
      isFirstLogin: !ambassador.passwordSet,
    },
  });
};

export const resetAmbassadorPassword = async (req: Request, res: Response) => {
  const { password } = req.body;
  const user = req.user;

  if (!user || user.role !== "AMBASSADOR") {
    return res.status(401).json({
      message: "Unauthorized",
    });
  }

  const ambassador = await Ambassador.findById(user.id).select("+password");

  if (!ambassador) {
    return res.status(404).json({
      message: "Account not found",
    });
  }

  const hashedPassword = await hashPassword(password);

  ambassador.password = hashedPassword;
  ambassador.passwordSet = true;
  ambassador.accountStatus = "ACTIVE";

  await ambassador.save();

  const token = generateToken({
    id: ambassador._id.toString(),
    role: "AMBASSADOR",
  });

  res.json({
    message: "Password set successfully",
    token,
    user: {
      id: ambassador._id.toString(),
      email: ambassador.email,
      role: "ambassador",
      firstName: ambassador.firstName,
      lastName: ambassador.lastName,
      profile: ambassador.profile,
      isFirstLogin: false,
    },
  });
};

export const adminLogin = async (req: Request, res: Response) => {
  const { email, password } = req.body;
  console.log(`[AdminLogin] Admin login attempt. Email: ${email}`);

  const admin = await Admin.findOne({
    email: email.toLowerCase(),
  }).select("+password");

  if (!admin) {
    console.log(`[AdminLogin] Admin NOT found in database for email: ${email}`);
    return res.status(401).json({
      message: "Invalid credentials",
    });
  }

  console.log(`[AdminLogin] Admin found. accountStatus: ${admin.accountStatus}, passwordSet: ${admin.passwordSet}, hasPasswordInDb: ${!!admin.password}`);

  // Check if password is set
  if (!admin.passwordSet) {
    console.log(`[AdminLogin] Login rejected: Password not set.`);
    return res.status(400).json({
      message: "Password not set. Please use first-time login.",
    });
  }

  const isMatch = await comparePassword(password, admin.password);
  console.log(`[AdminLogin] Password comparison result: ${isMatch}`);

  if (!isMatch) {
    return res.status(401).json({
      message: "Invalid credentials",
    });
  }

  const token = generateToken({
    id: admin._id.toString(),
    role: "ADMIN",
  });

  res.json({
    token,
    user: {
      id: admin._id.toString(),
      email: admin.email,
      role: "admin",
      firstName: admin.firstName,
      lastName: admin.lastName,
      title: admin.title,
      avatar: admin.avatar,
      isFirstLogin: !admin.passwordSet,
    },
  });
};

/**
 * ADMIN FIRST LOGIN
 */
export const adminFirstLoginController = async (
  req: Request,
  res: Response
) => {
  const { email, lastName } = req.body;
  console.log(`[AdminFirstLogin] Admin first-time login attempt. Email: ${email}, LastName: ${lastName}`);

  const admin = await Admin.findOne({ email: email.toLowerCase() });

  if (!admin) {
    console.log(`[AdminFirstLogin] Admin NOT found in database for email: ${email}`);
    return res.status(401).json({ message: "Invalid credentials" });
  }

  console.log(`[AdminFirstLogin] Admin found. accountStatus: ${admin.accountStatus}, passwordSet: ${admin.passwordSet}, dbLastName: ${admin.lastName}`);

  if (admin.accountStatus === "SUSPENDED") {
    console.log(`[AdminFirstLogin] Login rejected: Account suspended.`);
    return res.status(403).json({ message: "Account suspended" });
  }

  if (admin.passwordSet) {
    console.log(`[AdminFirstLogin] Login rejected: Password already set.`);
    return res
      .status(400)
      .json({ message: "Password already set. Please login normally." });
  }

  // Check last name
  if (admin.lastName.toLowerCase() !== lastName.toLowerCase()) {
    console.log(`[AdminFirstLogin] Login rejected: Last name mismatch. Expected: ${admin.lastName}, Got: ${lastName}`);
    return res.status(401).json({ message: "Invalid credentials" });
  }

  // Generate temp token
  const tempToken = generateToken({
    id: admin._id.toString(),
    role: "ADMIN",
  });

  res.json({
    requiresPasswordReset: true,
    token: tempToken,
    user: {
      id: admin._id.toString(),
      email: admin.email,
      role: "admin",
      firstName: admin.firstName,
      lastName: admin.lastName,
      title: admin.title,
      avatar: admin.avatar,
      isFirstLogin: true,
    },
  });
};

export const setupAdminPassword = async (req: Request, res: Response) => {
  const { password, firstName, title } = req.body;
  const user = req.user; // Attached by protect middleware

  if (!user || user.role !== "ADMIN") {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const admin = await Admin.findById(user.id).select("+password");
  if (!admin) {
    return res.status(404).json({ message: "Admin not found" });
  }

  if (admin.passwordSet) {
    return res.status(400).json({ message: "Password already set" });
  }

  const hashedPassword = await hashPassword(password);
  admin.password = hashedPassword;
  admin.passwordSet = true;
  admin.accountStatus = "ACTIVE";
  if (firstName) admin.firstName = firstName;
  if (title) admin.title = title;

  await admin.save();

  const token = generateToken({
    id: admin._id.toString(),
    role: "ADMIN",
  });

  res.json({
    message: "Password set successfully",
    token,
    user: {
      id: admin._id.toString(),
      email: admin.email,
      role: "admin",
      firstName: admin.firstName,
      lastName: admin.lastName,
      title: admin.title,
      avatar: admin.avatar,
      isFirstLogin: false,
    },
  });
};

export const requestPasswordReset = async (req: Request, res: Response) => {
  const { email, role } = await req.body;

  const Model = (role === "ADMIN" ? Admin : Ambassador) as Model<
    IAdmin | IAmbassador
  >;

  const user = await Model.findOne({
    email: email.toLowerCase(),
  });

  if (!user) {
    return res.json({
      message: "If the email exists, a reset link will be sent",
    });
  }

  const { rawToken, hashedToken, expiresAt } = generateResetToken();

  user.passwordResetToken = hashedToken;
  user.passwordResetExpires = expiresAt;

  await user.save();
  // 🔔 Email integration comes here later
  // sendEmail(rawToken)

  res.json({
    message: "Password reset instructions sent",
  });
};

export const resetPassword = async (req: Request, res: Response) => {
  const { token, password, role } = req.body;

  const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

  const Model = (role === "ADMIN" ? Admin : Ambassador) as Model<
    IAdmin | IAmbassador
  >;

  const user = await Model.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: new Date() },
  }).select("+password");

  if (!user) {
    return res.status(400).json({
      message: "Invalid or expired token",
    });
  }

  user.password = await hashPassword(password);
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  if (role === "AMBASSADOR") {
    (user as IAmbassador).passwordSet = true;
  }

  await user.save();

  res.json({
    message: "Password reset successful",
  });
};
