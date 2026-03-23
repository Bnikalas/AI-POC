/**
 * Express Server Setup
 * 
 * Configures Express application with middleware for JSON parsing, CORS,
 * file uploads (multer with 500MB limit), and error handling.
 * 
 * Requirements: 1.1-1.6, 10.1-10.7
 */

import express, { Express, Request, Response, NextFunction } from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { redactCredentials } from '@autodb/db-adapters';

const MAX_FILE_SIZE_BYTES = (parseInt(process.env.MAX_FILE_SIZE_MB || '500', 10)) * 1024 * 1024;
const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';

// Ensure upload directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

/**
 * Configure multer for file uploads
 * Stores files with original names in the uploads directory
 */
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    // Use timestamp prefix to avoid collisions
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

/**
 * File filter to accept only CSV, JSON, and Parquet files
 */
const fileFilter = (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedExtensions = ['.csv', '.json', '.parquet'];
  
  if (allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file format: ${ext}. Allowed formats: CSV, JSON, Parquet`));
  }
};

/**
 * Multer upload middleware with size limit and file type validation
 */
export const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
});

/**
 * Error response interface
 */
interface ErrorResponse {
  error: string;
  phase?: string;
  component?: string;
  message: string;
  stack?: string;
}

/**
 * Create and configure Express application
 */
export function createApp(): Express {
  const app = express();

  // JSON body parser
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // CORS configuration
  app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }));

  // Request logging middleware
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.path}`);
    next();
  });

  // Health check endpoint
  app.get('/health', (_req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      service: 'orchestrator',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  // Root endpoint
  app.get('/', (_req: Request, res: Response) => {
    res.json({
      service: 'AutoDB Orchestrator',
      version: '1.0.0',
      endpoints: {
        health: 'GET /health',
        upload: 'POST /api/upload',
        plan: 'POST /api/plan',
        execute: 'POST /api/execute',
        artifacts: 'GET /api/artifacts/:workflowId/*',
      },
    });
  });

  // Error handling middleware (must be last)
  app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
    console.error('Error occurred:', err);

    // Handle multer file size errors
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(413).json({
          error: 'File too large',
          message: `File size exceeds the maximum allowed size of ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB`,
        });
      }
    }

    // Handle file filter errors (unsupported format)
    if (err.message.includes('Unsupported file format')) {
      return res.status(400).json({
        error: 'Unsupported file format',
        message: err.message,
      });
    }

    // Redact credentials from error messages
    const errorMessage = redactCredentials(err.message || 'Internal server error');
    const errorStack = process.env.NODE_ENV === 'development' 
      ? redactCredentials(err.stack || '') 
      : undefined;

    const errorResponse: ErrorResponse = {
      error: 'Internal server error',
      message: errorMessage,
      stack: errorStack,
    };

    // Add phase and component info if available
    if ('phase' in err) {
      errorResponse.phase = (err as any).phase;
    }
    if ('component' in err) {
      errorResponse.component = (err as any).component;
    }

    res.status(500).json(errorResponse);
  });

  return app;
}

/**
 * Start the Express server
 */
export function startServer(app: Express, port: number): void {
  app.listen(port, () => {
    console.log(`🚀 AutoDB Orchestrator running on port ${port}`);
    console.log(`📁 Upload directory: ${UPLOAD_DIR}`);
    console.log(`📦 Max file size: ${MAX_FILE_SIZE_BYTES / 1024 / 1024}MB`);
    console.log(`🏥 Health check: http://localhost:${port}/health`);
  });
}
