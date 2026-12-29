import { Request, Response } from "express";
import { generateResetToken } from "../../utils/resetToken";
import Ambassador, { IAmbassador } from "../ambassador/ambassador.model";
import Admin, { IAdmin } from "../admin/admin.model";
import { generateToken } from "../../utils/jwt";
import { comparePassword, hashPassword } from "../../utils/password";
import { Model } from "mongoose";
import crypto from "crypto";
import { EmailService } from "../../utils/email.service";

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

  if (admin.inviteRequired) {
    return res.status(403).json({ message: "Use the invitation link sent to your email to set your password." });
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

export const unifiedLogin = async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase();

  const [admin, ambassador] = await Promise.all([
    Admin.findOne({ email: normalizedEmail }).select("+password"),
    Ambassador.findOne({ email: normalizedEmail }).select("+password"),
  ]);

  if (!admin && !ambassador) {
    return res.status(401).json({ message: "Invalid credentials" });
  }

  if (admin) {
    if (admin.accountStatus === "SUSPENDED") {
      return res.status(403).json({ message: "Account suspended" });
    }
    if (!admin.passwordSet) {
      return res.status(400).json({ message: "Password not set. Please use the link sent to your email." });
    }
    const isMatch = await comparePassword(password, admin.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    const token = generateToken({ id: admin._id.toString(), role: "ADMIN" });
    return res.json({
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
  }

  const amb = ambassador!;
  if (amb.accountStatus === "SUSPENDED") {
    return res.status(403).json({ message: "Account suspended" });
  }
  if (!amb.passwordSet) {
    return res.status(400).json({ message: "Password not set. Please use the link sent to your email." });
  }
  const isMatch = await comparePassword(password, amb.password as string);
  if (!isMatch) {
    return res.status(401).json({ message: "Invalid credentials" });
  }
  const token = generateToken({ id: amb._id.toString(), role: "AMBASSADOR" });
  return res.json({
    token,
    user: {
      id: amb._id.toString(),
      email: amb.email,
      role: "ambassador",
      firstName: amb.firstName,
      lastName: amb.lastName,
      profile: amb.profile,
      isFirstLogin: false,
    },
  });
};

export const requestPasswordReset = async (req: Request, res: Response) => {
  const { email, role } = req.body;
  const normalizedEmail = email.toLowerCase();

  let user: (IAdmin & { save: () => Promise<any> }) | (IAmbassador & { save: () => Promise<any> }) | null = null;
  if (role === "ADMIN") {
    user = await Admin.findOne({ email: normalizedEmail });
  } else if (role === "AMBASSADOR") {
    user = await Ambassador.findOne({ email: normalizedEmail });
  } else {
    const [admin, ambassador] = await Promise.all([
      Admin.findOne({ email: normalizedEmail }),
      Ambassador.findOne({ email: normalizedEmail }),
    ]);
    user = admin || ambassador;
  }

  if (!user) {
    console.log(`[PasswordReset] User not found: ${email}`);
    return res.json({
      message: "If the email exists, an OTP will be sent",
    });
  }

  // Generate 6-digit OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  // Hash the OTP using sha256 to store in the DB
  const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");

  user.passwordResetToken = hashedOtp;
  // OTP is valid for 10 minutes
  user.passwordResetExpires = new Date(Date.now() + 10 * 60 * 1000);

  await user.save();

  try {
    await EmailService.sendPasswordResetOtpEmail(
      user.email,
      user.firstName,
      otp
    );
    console.log(`[PasswordReset] OTP email sent successfully to: ${user.email}`);
  } catch (error) {
    console.error(`[PasswordReset] Failed to send OTP email to: ${user.email}`, error);
    return res.status(500).json({
      message: "Failed to send reset email. Please try again later.",
    });
  }

  res.json({
    message: "OTP sent successfully to your email",
  });
};

export const resetPassword = async (req: Request, res: Response) => {
  const { email, otp, password, role } = req.body;

  if (!email || !otp || !password) {
    return res.status(400).json({
      message: "Missing required fields",
    });
  }

  const normalizedEmail = email.toLowerCase();
  const hashedOtp = crypto.createHash("sha256").update(otp).digest("hex");
  const filter = {
    email: normalizedEmail,
    passwordResetToken: hashedOtp,
    passwordResetExpires: { $gt: new Date() },
  };

  let user: (IAdmin & { save: () => Promise<any> }) | (IAmbassador & { save: () => Promise<any> }) | null = null;
  let isAmbassador = role === "AMBASSADOR";

  if (role === "ADMIN") {
    user = await Admin.findOne(filter).select("+password");
  } else if (role === "AMBASSADOR") {
    user = await Ambassador.findOne(filter).select("+password");
  } else {
    const [admin, ambassador] = await Promise.all([
      Admin.findOne(filter).select("+password"),
      Ambassador.findOne(filter).select("+password"),
    ]);
    if (admin) {
      user = admin;
      isAmbassador = false;
    } else if (ambassador) {
      user = ambassador;
      isAmbassador = true;
    }
  }

  if (!user) {
    console.log(`[PasswordReset] Invalid or expired OTP for: ${email}`);
    return res.status(400).json({
      message: "Invalid or expired OTP",
    });
  }

  user.password = await hashPassword(password);
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  if (isAmbassador) {
    (user as IAmbassador).passwordSet = true;
  }

  await user.save();
  console.log(`[PasswordReset] Password updated successfully for: ${email}`);

  res.json({
    message: "Password reset successful",
  });
};
