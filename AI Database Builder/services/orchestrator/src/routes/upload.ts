/**
 * File Upload Endpoint
 * 
 * Handles CSV, JSON, and Parquet file uploads with validation.
 * Returns 413 for files exceeding 500MB, 400 for unsupported formats.
 * 
 * Requirements: 1.1-1.6
 */

import { Router, Request, Response } from 'express';
import { upload } from '../server';
import path from 'path';

const router = Router();

/**
 * Upload response interface
 */
interface UploadResponse {
  success: boolean;
  file: {
    originalName: string;
    storedName: string;
    path: string;
    size: number;
    format: string;
  };
  message: string;
}

/**
 * POST /api/upload
 * 
 * Accepts CSV, JSON, or Parquet file uploads
 * Stores files in temporary location
 * Returns file metadata on success
 */
router.post('/', upload.single('file'), (req: Request, res: Response) => {
  if (!req.file) {
    return res.status(400).json({
      success: false,
      error: 'No file uploaded',
      message: 'Please provide a file in the request body with key "file"',
    });
  }

  const ext = path.extname(req.file.originalname).toLowerCase();
  let format: string;
  
  switch (ext) {
    case '.csv':
      format = 'csv';
      break;
    case '.json':
      format = 'json';
      break;
    case '.parquet':
      format = 'parquet';
      break;
    default:
      // This should not happen due to fileFilter, but handle it anyway
      return res.status(400).json({
        success: false,
        error: 'Unsupported file format',
        message: `File format ${ext} is not supported. Allowed formats: .csv, .json, .parquet`,
      });
  }

  const response: UploadResponse = {
    success: true,
    file: {
      originalName: req.file.originalname,
      storedName: req.file.filename,
      path: req.file.path,
      size: req.file.size,
      format,
    },
    message: 'File uploaded successfully',
  };

  console.log(`✅ File uploaded: ${req.file.originalname} (${req.file.size} bytes)`);

  res.status(200).json(response);
});

export default router;
