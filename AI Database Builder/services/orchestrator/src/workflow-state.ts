/**
 * Workflow State Management
 * 
 * Maintains workflow state across phases and supports phase re-execution.
 * 
 * Requirements: 9.1-9.5
 */

import fs from 'fs';
import path from 'path';
import {
  ExecutionPlan,
  ProfilingSummary,
  ModelDesign,
  VerificationReport,
} from '@autodb/shared';

/**
 * Phase execution status
 */
export type PhaseStatus = 'pending' | 'running' | 'completed' | 'failed' | 'skipped';

/**
 * Workflow phase state
 */
export interface PhaseState {
  phase: 'profiling' | 'design' | 'generation' | 'apply' | 'verification';
  status: PhaseStatus;
  startedAt?: string;
  completedAt?: string;
  error?: string;
}

/**
 * Complete workflow state
 */
export interface WorkflowState {
  workflowId: string;
  executionPlan: ExecutionPlan;
  uploadedFiles: string[];
  phases: PhaseState[];
  artifacts: {
    profilingSummary?: ProfilingSummary;
    modelDesign?: ModelDesign;
    ddl?: string;
    loadScripts?: string;
    procedures?: string;
    views?: string;
    erd?: string;
    verificationReport?: VerificationReport;
    humanSummary?: string;
  };
  createdAt: string;
  updatedAt: string;
}

/**
 * Workflow state manager
 */
export class WorkflowStateManager {
  private stateDir: string;

  constructor(stateDir?: string) {
    this.stateDir = stateDir || process.env.WORKFLOW_STATE_DIR || './workflow-state';
    this.ensureStateDir();
  }

  /**
   * Ensure state directory exists
   */
  private ensureStateDir(): void {
    if (!fs.existsSync(this.stateDir)) {
      fs.mkdirSync(this.stateDir, { recursive: true });
    }
  }

  /**
   * Get state file path for workflow
   */
  private getStatePath(workflowId: string): string {
    return path.join(this.stateDir, `${workflowId}.json`);
  }

  /**
   * Get artifacts directory for workflow
   */
  private getArtifactsDir(workflowId: string): string {
    const dir = path.join(this.stateDir, workflowId);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
  }

  /**
   * Initialize workflow state
   */
  initializeWorkflow(plan: ExecutionPlan, uploadedFiles: string[]): WorkflowState {
    const phases: PhaseState[] = [
      { phase: 'profiling', status: plan.profiling.enabled ? 'pending' : 'skipped' },
      { phase: 'design', status: plan.design.enabled ? 'pending' : 'skipped' },
      { phase: 'generation', status: plan.generation.enabled ? 'pending' : 'skipped' },
      { phase: 'apply', status: plan.apply.enabled ? 'pending' : 'skipped' },
      { phase: 'verification', status: plan.verification.enabled ? 'pending' : 'skipped' },
    ];

    const state: WorkflowState = {
      workflowId: plan.workflowId,
      executionPlan: plan,
      uploadedFiles,
      phases,
      artifacts: {},
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    this.saveState(state);
    return state;
  }

  /**
   * Load workflow state
   */
  loadState(workflowId: string): WorkflowState | null {
    const statePath = this.getStatePath(workflowId);
    if (!fs.existsSync(statePath)) {
      return null;
    }

    const content = fs.readFileSync(statePath, 'utf-8');
    return JSON.parse(content) as WorkflowState;
  }

  /**
   * Save workflow state
   */
  saveState(state: WorkflowState): void {
    state.updatedAt = new Date().toISOString();
    const statePath = this.getStatePath(state.workflowId);
    fs.writeFileSync(statePath, JSON.stringify(state, null, 2), 'utf-8');
  }

  /**
   * Update phase status
   */
  updatePhaseStatus(
    workflowId: string,
    phase: PhaseState['phase'],
    status: PhaseStatus,
    error?: string
  ): void {
    const state = this.loadState(workflowId);
    if (!state) {
      throw new Error(`Workflow not found: ${workflowId}`);
    }

    const phaseState = state.phases.find(p => p.phase === phase);
    if (!phaseState) {
      throw new Error(`Phase not found: ${phase}`);
    }

    phaseState.status = status;
    
    if (status === 'running' && !phaseState.startedAt) {
      phaseState.startedAt = new Date().toISOString();
    }
    
    if (status === 'completed' || status === 'failed') {
      phaseState.completedAt = new Date().toISOString();
    }
    
    if (error) {
      phaseState.error = error;
    }

    this.saveState(state);
  }

  /**
   * Store artifact
   */
  storeArtifact(workflowId: string, artifactName: string, content: string): void {
    const artifactsDir = this.getArtifactsDir(workflowId);
    const artifactPath = path.join(artifactsDir, artifactName);
    fs.writeFileSync(artifactPath, content, 'utf-8');

    // Update state with artifact reference
    const state = this.loadState(workflowId);
    if (state) {
      const key = artifactName.replace(/\.(json|sql|md|mmd)$/, '') as keyof WorkflowState['artifacts'];
      if (artifactName.endsWith('.json')) {
        (state.artifacts as any)[key] = JSON.parse(content);
      } else {
        (state.artifacts as any)[key] = content;
      }
      this.saveState(state);
    }
  }

  /**
   * Load artifact
   */
  loadArtifact(workflowId: string, artifactName: string): string | null {
    const artifactsDir = this.getArtifactsDir(workflowId);
    const artifactPath = path.join(artifactsDir, artifactName);
    
    if (!fs.existsSync(artifactPath)) {
      return null;
    }

    return fs.readFileSync(artifactPath, 'utf-8');
  }

  /**
   * List all workflows
   */
  listWorkflows(): string[] {
    const files = fs.readdirSync(this.stateDir);
    return files
      .filter(f => f.endsWith('.json'))
      .map(f => f.replace('.json', ''));
  }
}
