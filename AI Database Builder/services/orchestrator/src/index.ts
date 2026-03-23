/**
 * AutoDB Orchestrator Service
 * 
 * Main entry point for the Node/Express orchestrator service that coordinates
 * the entire AutoDB workflow: profiling, design, generation, apply, and verification.
 * 
 * Requirements: All (1.1-12.5)
 */

import dotenv from 'dotenv';
import { createApp, startServer } from './server';
import uploadRouter from './routes/upload';
import planRouter from './routes/plan';
import executeRouter from './routes/execute';
import artifactsRouter from './routes/artifacts';

// Load environment variables
dotenv.config();

const PORT = parseInt(process.env.PORT || '3001', 10);

// Create Express app
const app = createApp();

// Register routes
app.use('/api/upload', uploadRouter);
app.use('/api/plan', planRouter);
app.use('/api/execute', executeRouter);
app.use('/api/status', executeRouter); // Status endpoint shares the execute router
app.use('/api/artifacts', artifactsRouter);

// Start server
startServer(app, PORT);

// Export components for use in other modules
export { Profiler } from './components/profiler';
export { Designer } from './components/designer';
export { Applier, ApplyConfig, ApplyResult } from './components/applier';
export { Verifier, VerificationConfig, ExpectedRowCounts } from './components/verifier';
export { WorkflowStateManager, WorkflowState, PhaseState, PhaseStatus } from './workflow-state';
export { WorkflowExecutor } from './workflow-executor';
export { SummaryGenerator } from './summary-generator';
