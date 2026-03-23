# Build stage
FROM node:18-alpine AS builder

# Install pnpm
RUN npm install -g pnpm@8

WORKDIR /app

# Copy workspace configuration
COPY ../../pnpm-workspace.yaml ../../package.json ../../pnpm-lock.yaml ./

# Copy shared package
COPY ../../packages/shared ../packages/shared

# Copy web app
COPY . .

# Install dependencies
RUN pnpm install --frozen-lockfile

# Build shared package
RUN pnpm --filter @autodb/shared build

# Build web app
RUN pnpm --filter @autodb/web build

# Production stage
FROM node:18-alpine

WORKDIR /app

# Copy built app
COPY --from=builder /app/apps/web/.next ./.next
COPY --from=builder /app/apps/web/public ./public
COPY --from=builder /app/apps/web/package.json ./
COPY --from=builder /app/apps/web/next.config.js ./

# Install production dependencies
RUN npm install --production

# Expose port
EXPOSE 3000

# Set environment
ENV NODE_ENV=production
ENV PORT=3000

# Start Next.js
CMD ["npm", "start"]
