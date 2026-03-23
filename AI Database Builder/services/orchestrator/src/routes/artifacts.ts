/**
 * Artifact Retrieval Endpoints
 * 
 * Provides access to all workflow artifacts including profiling, design, DDL,
 * load scripts, procedures, views, ERD, verification, and summary.
 * 
 * Requirements: 5.16, 12.1-12.5
 */

import { Router, Request, Response } from 'express';
import { WorkflowStateManager } from '../workflow-state';

const router = Router();
const stateManager = new WorkflowStateManager();

/**
 * Artifact name mapping
 */
const ARTIFACT_FILES: Record<string, string> = {
  profiling: 'profiling-summary.json',
  design: 'model-design.json',
  ddl: 'ddl.sql',
  'load-scripts': 'load-scripts.sql',
  procedures: 'procedures.sql',
  views: 'views.sql',
  erd: 'erd.mmd',
  verification: 'verification-report.json',
  summary: 'summary.md',
};

/**
 * Content type mapping
 */
const CONTENT_TYPES: Record<string, string> = {
  json: 'application/json',
  sql: 'text/plain',
  mmd: 'text/plain',
  md: 'text/markdown',
};

/**
 * GET /api/artifacts/:workflowId/:artifactType
 * 
 * Retrieve specific artifact for a workflow
 */
router.get('/:workflowId/:artifactType', (req: Request, res: Response) => {
  const { workflowId, artifactType } = req.params;

  // Validate workflow exists
  const state = stateManager.loadState(workflowId);
  if (!state) {
    return res.status(404).json({
      error: 'Workflow not found',
      message: `No workflow found with ID: ${workflowId}`,
    });
  }

  // Validate artifact type
  const artifactFile = ARTIFACT_FILES[artifactType];
  if (!artifactFile) {
    return res.status(400).json({
      error: 'Invalid artifact type',
      message: `Artifact type must be one of: ${Object.keys(ARTIFACT_FILES).join(', ')}`,
      availableTypes: Object.keys(ARTIFACT_FILES),
    });
  }

  // Load artifact
  const content = stateManager.loadArtifact(workflowId, artifactFile);
  if (!content) {
    return res.status(404).json({
      error: 'Artifact not found',
      message: `Artifact ${artifactType} not yet generated for workflow ${workflowId}`,
    });
  }

  // Determine content type
  const ext = artifactFile.split('.').pop() || 'txt';
  const contentType = CONTENT_TYPES[ext] || 'text/plain';

  // Return artifact
  res.setHeader('Content-Type', contentType);
  res.setHeader('Content-Disposition', `inline; filename="${artifactFile}"`);
  res.status(200).send(content);
});

/**
 * GET /api/artifacts/:workflowId
 * 
 * List all available artifacts for a workflow
 */
router.get('/:workflowId', (req: Request, res: Response) => {
  const { workflowId } = req.params;

  // Validate workflow exists
  const state = stateManager.loadState(workflowId);
  if (!state) {
    return res.status(404).json({
      error: 'Workflow not found',
      message: `No workflow found with ID: ${workflowId}`,
    });
  }

  // Check which artifacts are available
  const availableArtifacts: Record<string, any> = {};
  
  for (const [artifactType, artifactFile] of Object.entries(ARTIFACT_FILES)) {
    const content = stateManager.loadArtifact(workflowId, artifactFile);
    if (content) {
      availableArtifacts[artifactType] = {
        available: true,
        url: `/api/artifacts/${workflowId}/${artifactType}`,
        filename: artifactFile,
        size: content.length,
      };
    } else {
      availableArtifacts[artifactType] = {
        available: false,
        url: `/api/artifacts/${workflowId}/${artifactType}`,
        filename: artifactFile,
      };
    }
  }

  res.status(200).json({
    success: true,
    workflowId,
    artifacts: availableArtifacts,
  });
});

export default router;
