import multer from "multer";
import { Request, Response, NextFunction } from "express";
import { storage } from "../config/cloudinary.config";

export const upload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

export const handleProofUpload = (req: Request, res: Response, next: NextFunction) => {
  upload.array("proofFiles")(req, res, (err: any) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ message: "File size exceeds 10MB limit. Please upload a smaller file." });
      }
      return res.status(400).json({ message: `Upload error: ${err.message}` });
    }
    if (err) {
      return res.status(400).json({ message: err.message || "File upload failed" });
    }
    next();
  });
};

export const csvUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit for CSVs
  },
});
