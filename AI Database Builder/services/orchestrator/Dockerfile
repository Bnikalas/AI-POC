# Build stage
FROM node:18-alpine AS builder

# Install pnpm
RUN npm install -g pnpm@8

WORKDIR /app

# Copy workspace configuration
COPY pnpm-workspace.yaml package.json pnpm-lock.yaml ./

# Copy shared package
COPY packages/shared ./packages/shared

# Copy service packages
COPY services/db_adapters ./services/db_adapters
COPY services/generators ./services/generators
COPY services/orchestrator ./services/orchestrator

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build shared package and dependencies
RUN pnpm --filter @autodb/shared build
RUN pnpm --filter @autodb/db-adapters build
RUN pnpm --filter @autodb/generators build

# Build orchestrator
RUN pnpm --filter @autodb/orchestrator build

# Production stage
FROM node:18-alpine

# Install pnpm
RUN npm install -g pnpm@8

WORKDIR /app

# Copy workspace configuration
COPY pnpm-workspace.yaml package.json ./

# Copy built packages from builder
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/packages/shared/package.json ./packages/shared/

COPY --from=builder /app/services/db_adapters/dist ./services/db_adapters/dist
COPY --from=builder /app/services/db_adapters/package.json ./services/db_adapters/

COPY --from=builder /app/services/generators/dist ./services/generators/dist
COPY --from=builder /app/services/generators/package.json ./services/generators/

COPY --from=builder /app/services/orchestrator/dist ./services/orchestrator/dist
COPY --from=builder /app/services/orchestrator/package.json ./services/orchestrator/

# Install production dependencies only
RUN pnpm install --prod --frozen-lockfile

# Create upload directory
RUN mkdir -p /app/uploads

# Expose port
EXPOSE 3001

# Set environment
ENV NODE_ENV=production
ENV PORT=3001
ENV UPLOAD_DIR=/app/uploads

# Start orchestrator
CMD ["node", "services/orchestrator/dist/index.js"]
