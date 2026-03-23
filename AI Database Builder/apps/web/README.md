# AutoDB Web Application

Next.js 14 web interface for the AutoDB Creator workflow.

## Features

- **File Upload**: Upload CSV, JSON, or Parquet files (up to 500MB)
- **Workflow Configuration**: Select target engine and configure phases
- **Execution Monitoring**: Real-time status updates for workflow phases
- **Artifact Viewer**: Browse and download generated artifacts (DDL, ERD, reports)

## Development

```bash
# Install dependencies
pnpm install

# Run development server
pnpm dev

# Build for production
pnpm build

# Start production server
pnpm start
```

The app runs on http://localhost:3002

## Environment Variables

Create `.env.local`:

```
NEXT_PUBLIC_ORCHESTRATOR_URL=http://localhost:3001
```

## Pages

- `/` - File upload
- `/configure` - Workflow configuration
- `/execute` - Workflow execution with status
- `/artifacts/[workflowId]` - View generated artifacts

## Tech Stack

- Next.js 14 (App Router)
- TypeScript
- Tailwind CSS
- React 18
