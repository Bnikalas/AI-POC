/**
 * Workflow Executor
 * 
 * Orchestrates execution of all workflow phases in sequence.
 * Handles phase execution, error handling, and artifact generation.
 * 
 * Requirements: 9.1-9.5, 5.1-5.16
 */

import { ExecutionPlan, ProfilingSummary, ModelDesign } from '@autodb/shared';
import { WorkflowStateManager, PhaseState } from './workflow-state';
import { Profiler } from './components/profiler';
import { Designer } from './components/designer';
import { Applier } from './components/applier';
import { Verifier } from './components/verifier';
import {
  AthenaDdlGenerator,
  SnowflakeDdlGenerator,
  SqlServerDdlGenerator,
  AthenaLoadGenerator,
  SnowflakeLoadGenerator,
  SqlServerLoadGenerator,
  ProcedureGenerator,
  ViewGenerator,
  ErdGenerator,
} from '@autodb/generators';
import { SummaryGenerator } from './summary-generator';

/**
 * Workflow executor class
 */
export class WorkflowExecutor {
  private stateManager: WorkflowStateManager;

  constructor(stateManager: WorkflowStateManager) {
    this.stateManager = stateManager;
  }

  /**
   * Execute complete workflow
   */
  async executeWorkflow(
    plan: ExecutionPlan,
    uploadedFiles: string[],
    retryPhase?: PhaseState['phase']
  ): Promise<void> {
    const { workflowId } = plan;

    try {
      console.log(`📋 Executing workflow: ${workflowId}`);

      // Phase 1: Profiling
      let profilingSummaries: ProfilingSummary[] = [];
      if (plan.profiling.enabled) {
        profilingSummaries = await this.executeProfiling(workflowId, uploadedFiles, plan);
      }

      // Phase 2: Design
      let modelDesign: ModelDesign | null = null;
      if (plan.design.enabled && profilingSummaries.length > 0) {
        modelDesign = await this.executeDesign(workflowId, profilingSummaries, plan);
      }

      // Phase 3: Generation
      if (plan.generation.enabled && modelDesign) {
        await this.executeGeneration(workflowId, modelDesign, plan);
      }

      // Phase 4: Apply
      if (plan.apply.enabled && modelDesign) {
        await this.executeApply(workflowId, plan);
      }

      // Phase 5: Verification
      if (plan.verification.enabled && modelDesign) {
        await this.executeVerification(workflowId, modelDesign, plan);
      }

      // Generate human summary
      await this.generateHumanSummary(workflowId);

      console.log(`✅ Workflow completed: ${workflowId}`);

    } catch (error) {
      console.error(`❌ Workflow failed: ${error instanceof Error ? error.message : error}`);
      throw error;
    }
  }

  /**
   * Execute profiling phase
   */
  private async executeProfiling(
    workflowId: string,
    uploadedFiles: string[],
    plan: ExecutionPlan
  ): Promise<ProfilingSummary[]> {
    this.stateManager.updatePhaseStatus(workflowId, 'profiling', 'running');

    try {
      console.log(`📊 Phase 1: Profiling ${uploadedFiles.length} files`);
      
      const profiler = new Profiler();
      const summaries: ProfilingSummary[] = [];

      for (const filePath of uploadedFiles) {
        const summary = await profiler.profileFile(filePath);
        summaries.push(summary);
      }

      // Store profiling summary
      const combinedSummary = summaries.length === 1 
        ? summaries[0] 
        : this.combineProfilingSummaries(summaries);
      
      this.stateManager.storeArtifact(
        workflowId,
        'profiling-summary.json',
        JSON.stringify(combinedSummary, null, 2)
      );

      this.stateManager.updatePhaseStatus(workflowId, 'profiling', 'completed');
      return summaries;

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.stateManager.updatePhaseStatus(workflowId, 'profiling', 'failed', errorMsg);
      throw error;
    }
  }

  /**
   * Execute design phase
   */
  private async executeDesign(
    workflowId: string,
    summaries: ProfilingSummary[],
    plan: ExecutionPlan
  ): Promise<ModelDesign> {
    this.stateManager.updatePhaseStatus(workflowId, 'design', 'running');

    try {
      console.log(`🎨 Phase 2: Designing data model`);
      
      const designer = new Designer(plan.targetEngine);
      const modelDesign = summaries.length === 1
        ? designer.designModel(summaries[0])
        : designer.designMultiTableModel(summaries);

      // Store model design
      this.stateManager.storeArtifact(
        workflowId,
        'model-design.json',
        JSON.stringify(modelDesign, null, 2)
      );

      this.stateManager.updatePhaseStatus(workflowId, 'design', 'completed');
      return modelDesign;

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.stateManager.updatePhaseStatus(workflowId, 'design', 'failed', errorMsg);
      throw error;
    }
  }

  /**
   * Execute generation phase
   */
  private async executeGeneration(
    workflowId: string,
    modelDesign: ModelDesign,
    plan: ExecutionPlan
  ): Promise<void> {
    this.stateManager.updatePhaseStatus(workflowId, 'generation', 'running');

    try {
      console.log(`⚙️  Phase 3: Generating artifacts`);

      // Generate DDL
      if (plan.generation.generateDdl) {
        const ddl = this.generateDdl(modelDesign, plan);
        this.stateManager.storeArtifact(workflowId, 'ddl.sql', ddl);
      }

      // Generate load scripts
      if (plan.generation.generateLoadScripts) {
        const loadScripts = this.generateLoadScripts(modelDesign, plan);
        this.stateManager.storeArtifact(workflowId, 'load-scripts.sql', loadScripts);
      }

      // Generate procedures
      if (plan.generation.generateProcedures) {
        const procedures = this.generateProcedures(modelDesign, plan);
        this.stateManager.storeArtifact(workflowId, 'procedures.sql', procedures);
      }

      // Generate views
      if (plan.generation.generateViews) {
        const views = this.generateViews(modelDesign, plan);
        this.stateManager.storeArtifact(workflowId, 'views.sql', views);
      }

      // Generate ERD
      if (plan.generation.generateErd) {
        const erd = this.generateErd(modelDesign);
        this.stateManager.storeArtifact(workflowId, 'erd.mmd', erd);
      }

      this.stateManager.updatePhaseStatus(workflowId, 'generation', 'completed');

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.stateManager.updatePhaseStatus(workflowId, 'generation', 'failed', errorMsg);
      throw error;
    }
  }

  /**
   * Execute apply phase
   */
  private async executeApply(
    workflowId: string,
    plan: ExecutionPlan
  ): Promise<void> {
    this.stateManager.updatePhaseStatus(workflowId, 'apply', 'running');

    try {
      console.log(`🔧 Phase 4: Applying changes to database`);

      const applier = new Applier({
        targetEngine: plan.targetEngine,
        allowDestructive: plan.apply.allowDestructive,
        dryRun: false,
      });
      
      // Connect to database
      await applier.connect();

      try {
        // Load DDL and load scripts
        const ddl = this.stateManager.loadArtifact(workflowId, 'ddl.sql');
        const loadScripts = this.stateManager.loadArtifact(workflowId, 'load-scripts.sql');

        if (!ddl) {
          throw new Error('DDL not found. Run generation phase first.');
        }

        // Execute DDL
        if (plan.apply.executeDdl) {
          const ddlResult = await applier.applyDdl(ddl);
          if (!ddlResult.success && plan.apply.haltOnError) {
            throw new Error(`DDL execution failed: ${ddlResult.errors.join(', ')}`);
          }
        }

        // Execute load scripts
        if (plan.apply.executeLoadScripts && loadScripts) {
          const loadResult = await applier.applyLoadScript(loadScripts);
          if (!loadResult.success && plan.apply.haltOnError) {
            throw new Error(`Load script execution failed: ${loadResult.errors.join(', ')}`);
          }
        }
      } finally {
        // Always disconnect
        await applier.disconnect();
      }

      this.stateManager.updatePhaseStatus(workflowId, 'apply', 'completed');

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.stateManager.updatePhaseStatus(workflowId, 'apply', 'failed', errorMsg);
      throw error;
    }
  }

  /**
   * Execute verification phase
   */
  private async executeVerification(
    workflowId: string,
    modelDesign: ModelDesign,
    plan: ExecutionPlan
  ): Promise<void> {
    this.stateManager.updatePhaseStatus(workflowId, 'verification', 'running');

    try {
      console.log(`✓ Phase 5: Verifying database state`);

      const verifier = new Verifier({
        targetEngine: plan.targetEngine,
        rowCountTolerancePercent: plan.verification.rowCountTolerancePercent,
      });
      
      // Connect to database
      await verifier.connect();

      try {
        // Get expected row counts from profiling summary
        const profilingSummaryJson = this.stateManager.loadArtifact(workflowId, 'profiling-summary.json');
        const expectedRowCounts: Record<string, number> = {};
        
        if (profilingSummaryJson) {
          const profilingSummary = JSON.parse(profilingSummaryJson);
          for (const table of modelDesign.tables) {
            expectedRowCounts[table.tableName] = profilingSummary.rowCount || 0;
          }
        }

        const report = await verifier.verify(
          workflowId,
          modelDesign,
          expectedRowCounts
        );

        // Store verification report
        this.stateManager.storeArtifact(
          workflowId,
          'verification-report.json',
          JSON.stringify(report, null, 2)
        );
      } finally {
        // Always disconnect
        await verifier.disconnect();
      }

      this.stateManager.updatePhaseStatus(workflowId, 'verification', 'completed');

    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      this.stateManager.updatePhaseStatus(workflowId, 'verification', 'failed', errorMsg);
      throw error;
    }
  }

  /**
   * Generate human-readable summary
   */
  private async generateHumanSummary(workflowId: string): Promise<void> {
    try {
      const state = this.stateManager.loadState(workflowId);
      if (!state) return;

      const generator = new SummaryGenerator();
      const summary = generator.generateSummary(state);

      this.stateManager.storeArtifact(workflowId, 'summary.md', summary);

    } catch (error) {
      console.error('Failed to generate human summary:', error);
      // Don't fail the workflow for summary generation
    }
  }

  /**
   * Generate DDL for target engine
   */
  private generateDdl(modelDesign: ModelDesign, plan: ExecutionPlan): string {
    const includeIfNotExists = plan.generation.includeIfNotExists;

    switch (plan.targetEngine) {
      case 'athena':
        const athenaGen = new AthenaDdlGenerator({
          database: process.env.ATHENA_DATABASE || 'autodb',
          s3Location: process.env.ATHENA_S3_LOCATION || 's3://autodb-data/raw',
          s3OutputLocation: process.env.ATHENA_S3_OUTPUT || 's3://autodb-data/processed',
          includeIfNotExists,
        });
        return athenaGen.generateDdl(modelDesign);
      
      case 'snowflake':
        const snowflakeGen = new SnowflakeDdlGenerator({
          database: process.env.SNOWFLAKE_DATABASE || 'AUTODB',
          schema: process.env.SNOWFLAKE_SCHEMA || 'PUBLIC',
          includeIfNotExists,
        });
        return snowflakeGen.generateDdl(modelDesign);
      
      case 'sqlserver':
        const sqlserverGen = new SqlServerDdlGenerator({
          database: process.env.SQLSERVER_DATABASE || 'AutoDB',
          schema: process.env.SQLSERVER_SCHEMA || 'dbo',
          stagingSchema: process.env.SQLSERVER_STAGING_SCHEMA || 'staging',
          includeIfNotExists,
        });
        return sqlserverGen.generateDdl(modelDesign);
      
      default:
        throw new Error(`Unsupported target engine: ${plan.targetEngine}`);
    }
  }

  /**
   * Generate load scripts for target engine
   */
  private generateLoadScripts(modelDesign: ModelDesign, plan: ExecutionPlan): string {
    switch (plan.targetEngine) {
      case 'athena':
        const athenaGen = new AthenaLoadGenerator({
          database: process.env.ATHENA_DATABASE || 'autodb',
          s3Location: process.env.ATHENA_S3_LOCATION || 's3://autodb-data/raw',
          s3OutputLocation: process.env.ATHENA_S3_OUTPUT || 's3://autodb-data/processed',
        });
        return athenaGen.generateLoadScripts(modelDesign);
      
      case 'snowflake':
        const snowflakeGen = new SnowflakeLoadGenerator({
          database: process.env.SNOWFLAKE_DATABASE || 'AUTODB',
          schema: process.env.SNOWFLAKE_SCHEMA || 'PUBLIC',
          stageName: process.env.SNOWFLAKE_STAGE || 'autodb_stage',
          fileFormat: process.env.SNOWFLAKE_FILE_FORMAT || 'autodb_csv_format',
        });
        return snowflakeGen.generateLoadScripts(modelDesign);
      
      case 'sqlserver':
        const sqlserverGen = new SqlServerLoadGenerator({
          database: process.env.SQLSERVER_DATABASE || 'AutoDB',
          schema: process.env.SQLSERVER_SCHEMA || 'dbo',
          stagingSchema: process.env.SQLSERVER_STAGING_SCHEMA || 'staging',
          dataPath: process.env.SQLSERVER_DATA_PATH || 'C:\\Data\\',
        });
        return sqlserverGen.generateLoadScripts(modelDesign);
      
      default:
        throw new Error(`Unsupported target engine: ${plan.targetEngine}`);
    }
  }

  /**
   * Generate stored procedures
   */
  private generateProcedures(modelDesign: ModelDesign, plan: ExecutionPlan): string {
    const generator = new ProcedureGenerator({
      targetEngine: plan.targetEngine,
      database: this.getDatabaseName(plan.targetEngine),
      schema: this.getSchemaName(plan.targetEngine),
    });
    return generator.generateProcedures(modelDesign);
  }

  /**
   * Generate views
   */
  private generateViews(modelDesign: ModelDesign, plan: ExecutionPlan): string {
    const generator = new ViewGenerator({
      targetEngine: plan.targetEngine,
      database: this.getDatabaseName(plan.targetEngine),
      schema: this.getSchemaName(plan.targetEngine),
    });
    return generator.generateViews(modelDesign);
  }

  /**
   * Generate ERD
   */
  private generateErd(modelDesign: ModelDesign): string {
    const generator = new ErdGenerator();
    return generator.generateErd(modelDesign);
  }

  /**
   * Get database name from environment
   */
  private getDatabaseName(targetEngine: string): string {
    switch (targetEngine) {
      case 'athena':
        return process.env.ATHENA_DATABASE || 'autodb';
      case 'snowflake':
        return process.env.SNOWFLAKE_DATABASE || 'AUTODB';
      case 'sqlserver':
        return process.env.SQLSERVER_DATABASE || 'AutoDB';
      default:
        return 'autodb';
    }
  }

  /**
   * Get schema name from environment
   */
  private getSchemaName(targetEngine: string): string {
    switch (targetEngine) {
      case 'athena':
        return 'default';
      case 'snowflake':
        return process.env.SNOWFLAKE_SCHEMA || 'PUBLIC';
      case 'sqlserver':
        return process.env.SQLSERVER_SCHEMA || 'dbo';
      default:
        return 'public';
    }
  }

  /**
   * Combine multiple profiling summaries into one
   */
  private combineProfilingSummaries(summaries: ProfilingSummary[]): ProfilingSummary {
    const totalRows = summaries.reduce((sum, s) => sum + s.rowCount, 0);
    const totalColumns = summaries.reduce((sum, s) => sum + s.columnCount, 0);
    
    return {
      fileName: `combined_${summaries.length}_files`,
      fileFormat: 'multiple',
      fileSizeBytes: summaries.reduce((sum, s) => sum + s.fileSizeBytes, 0),
      rowCount: totalRows,
      columnCount: totalColumns,
      columns: summaries.flatMap(s => s.columns),
      detectedForeignKeys: summaries.flatMap(s => s.detectedForeignKeys),
      profiledAt: new Date().toISOString(),
      parseErrors: summaries.flatMap(s => s.parseErrors || []),
    };
  }
}
