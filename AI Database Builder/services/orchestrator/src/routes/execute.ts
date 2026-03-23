/**
 * Workflow Execution Endpoint
 * 
 * Executes workflow phases sequentially: profiling → design → generation → apply → verification
 * Maintains workflow state and supports phase re-execution.
 * 
 * Requirements: 9.1-9.5
 */

import { Router, Request, Response } from 'express';
import { ExecutionPlan, parseExecutionPlan } from '@autodb/shared';
import { WorkflowStateManager } from '../workflow-state';
import { Profiler } from '../components/profiler';
import { Designer } from '../components/designer';
import { Applier } from '../components/applier';
import { Verifier } from '../components/verifier';
import { WorkflowExecutor } from '../workflow-executor';

const router = Router();
const stateManager = new WorkflowStateManager();

/**
 * Request body for workflow execution
 */
interface ExecuteRequest {
  plan: ExecutionPlan;
  uploadedFiles: string[]; // Paths to uploaded files
  retryPhase?: 'profiling' | 'design' | 'generation' | 'apply' | 'verification';
}

/**
 * POST /api/execute
 * 
 * Accepts ExecutionPlan and file references, executes phases sequentially
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = req.body as ExecuteRequest;

    // Validate execution plan
    if (!body.plan) {
      return res.status(400).json({
        error: 'Missing execution plan',
        message: 'Request body must include a valid execution plan',
      });
    }

    let plan: ExecutionPlan;
    try {
      plan = parseExecutionPlan(body.plan);
    } catch (error) {
      return res.status(400).json({
        error: 'Invalid execution plan',
        message: error instanceof Error ? error.message : 'Plan validation failed',
      });
    }

    // Validate uploaded files
    if (!body.uploadedFiles || body.uploadedFiles.length === 0) {
      return res.status(400).json({
        error: 'Missing uploaded files',
        message: 'Request body must include at least one uploaded file path',
      });
    }

    console.log(`🚀 Starting workflow execution: ${plan.workflowId}`);

    // Initialize or load workflow state
    let state = stateManager.loadState(plan.workflowId);
    if (!state) {
      state = stateManager.initializeWorkflow(plan, body.uploadedFiles);
    }

    // Create workflow executor
    const executor = new WorkflowExecutor(stateManager);

    // Execute workflow (async, don't wait)
    executor.executeWorkflow(plan, body.uploadedFiles, body.retryPhase)
      .catch(error => {
        console.error(`❌ Workflow execution failed: ${error.message}`);
      });

    // Return immediately with workflow ID
    res.status(202).json({
      success: true,
      message: 'Workflow execution started',
      workflowId: plan.workflowId,
      statusUrl: `/api/status/${plan.workflowId}`,
      artifactsUrl: `/api/artifacts/${plan.workflowId}`,
    });

  } catch (error) {
    console.error('Error starting workflow execution:', error);
    res.status(500).json({
      error: 'Workflow execution failed',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /api/status/:workflowId
 * 
 * Get workflow execution status
 */
router.get('/:workflowId', (req: Request, res: Response) => {
  const { workflowId } = req.params;

  const state = stateManager.loadState(workflowId);
  if (!state) {
    return res.status(404).json({
      error: 'Workflow not found',
      message: `No workflow found with ID: ${workflowId}`,
    });
  }

  res.status(200).json({
    success: true,
    workflowId,
    phases: state.phases,
    createdAt: state.createdAt,
    updatedAt: state.updatedAt,
  });
});

export default router;
