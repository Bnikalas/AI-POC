/**
 * Execution Plan Endpoint
 * 
 * Generates ExecutionPlan JSON from workflow configuration.
 * 
 * Requirements: 2.1-2.8
 */

import { Router, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  ExecutionPlan,
  TargetEngine,
  isValidTargetEngine,
} from '@autodb/shared';

const router = Router();

/**
 * Request body for plan generation
 */
interface PlanRequest {
  targetEngine: TargetEngine;
  enableProfiling?: boolean;
  enableDesign?: boolean;
  enableGeneration?: boolean;
  enableApply?: boolean;
  enableVerification?: boolean;
  allowDestructive?: boolean;
  generateProcedures?: boolean;
  generateViews?: boolean;
}

/**
 * POST /api/plan
 * 
 * Accepts workflow configuration and generates ExecutionPlan JSON
 */
router.post('/', (req: Request, res: Response) => {
  const body = req.body as PlanRequest;

  // Validate target engine
  if (!body.targetEngine) {
    return res.status(400).json({
      error: 'Missing target engine',
      message: 'Request body must include targetEngine (athena, snowflake, or sqlserver)',
    });
  }

  if (!isValidTargetEngine(body.targetEngine)) {
    return res.status(400).json({
      error: 'Invalid target engine',
      message: `Target engine must be one of: athena, snowflake, sqlserver. Got: ${body.targetEngine}`,
    });
  }

  // Generate execution plan with defaults
  const workflowId = uuidv4();
  const enforceConstraints = body.targetEngine === 'sqlserver';

  const plan: ExecutionPlan = {
    workflowId,
    targetEngine: body.targetEngine,
    createdAt: new Date().toISOString(),
    profiling: {
      enabled: body.enableProfiling !== false, // default true
      detectPrimaryKeys: true,
      detectForeignKeys: true,
      calculateStatistics: true,
    },
    design: {
      enabled: body.enableDesign !== false, // default true
      targetEngine: body.targetEngine,
      normalizeIdentifiers: true,
      avoidReservedWords: true,
      enforceConstraints,
    },
    generation: {
      enabled: body.enableGeneration !== false, // default true
      generateDdl: true,
      generateLoadScripts: true,
      generateProcedures: body.generateProcedures || false,
      generateViews: body.generateViews || false,
      generateErd: true,
      includeIfNotExists: true, // for idempotency
    },
    apply: {
      enabled: body.enableApply || false, // default false (safer)
      executeDdl: true,
      executeLoadScripts: true,
      allowDestructive: body.allowDestructive || false,
      haltOnError: true,
    },
    verification: {
      enabled: body.enableVerification !== false, // default true
      verifyTableDefinitions: true,
      verifyRowCounts: true,
      rowCountTolerancePercent: 1.0,
    },
  };

  console.log(`📋 Generated execution plan: ${workflowId} (${body.targetEngine})`);

  res.status(200).json({
    success: true,
    plan,
  });
});

export default router;
