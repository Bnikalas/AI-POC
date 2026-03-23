# Contributing to AutoDB Creator

Thank you for your interest in contributing to AutoDB Creator! This document provides guidelines for development setup, coding standards, and the contribution process.

## Development Setup

### Prerequisites

- **Node.js**: >= 18.0.0
- **pnpm**: >= 8.0.0
- **Git**: Latest version

### Initial Setup

```bash
# Clone the repository
git clone https://github.com/your-org/autodb-creator.git
cd autodb-creator

# Install dependencies
make install

# Build all packages
make build

# Run tests to verify setup
make test
```

### Environment Configuration

```bash
# Copy environment template
cp .env.example .env

# Edit .env with your database credentials
# At minimum, configure one target engine for testing
```

## Monorepo Structure

AutoDB Creator uses pnpm workspaces for monorepo management:

```
autodb-creator/
├── apps/
│   └── web/                    # Next.js web application
├── services/
│   ├── orchestrator/           # Express API coordinator
│   ├── db_adapters/            # Database connection adapters
│   └── generators/             # SQL and artifact generators
├── packages/
│   └── shared/                 # Shared types and schemas
├── .kiro/                      # Kiro AI specs and steering
├── Makefile                    # Common development commands
├── pnpm-workspace.yaml         # Workspace configuration
└── package.json                # Root package configuration
```

### Workspace Dependencies

- **packages/shared**: Used by all services and apps
- **services/db_adapters**: Used by orchestrator
- **services/generators**: Used by orchestrator

When making changes to shared packages, rebuild them before testing dependent services:

```bash
cd packages/shared
pnpm build
```

## Development Commands

### Root-Level Commands

```bash
make install    # Install all dependencies
make build      # Build all packages and services
make test       # Run all tests
make lint       # Run ESLint on all TypeScript files
make format     # Format all files with Prettier
make clean      # Remove node_modules and dist folders
```

### Service-Level Commands

```bash
cd services/orchestrator  # or any service/app

pnpm dev        # Start development server with hot reload
pnpm build      # Build for production
pnpm test       # Run tests for this service
pnpm lint       # Lint this service
```

### Docker Commands

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f orchestrator
docker-compose logs -f web

# Rebuild after code changes
docker-compose up -d --build

# Stop all services
docker-compose down

# Include SQL Server for testing
docker-compose --profile with-sqlserver up -d

# Clean up volumes
docker-compose down -v
```

## Coding Standards

### TypeScript

- **Strict Mode**: All projects use TypeScript strict mode
- **Type Safety**: Avoid `any` types; use proper type definitions
- **Interfaces**: Prefer interfaces over type aliases for object shapes
- **Exports**: Use named exports, avoid default exports

### Naming Conventions

- **Files**: kebab-case (e.g., `athena-adapter.ts`)
- **Classes**: PascalCase (e.g., `AthenaAdapter`)
- **Functions**: camelCase (e.g., `generateDdl`)
- **Constants**: UPPER_SNAKE_CASE (e.g., `MAX_FILE_SIZE`)
- **Database Identifiers**: snake_case (e.g., `user_id`, `order_date`)

### SQL Standards

- **Keywords**: UPPERCASE (e.g., `SELECT`, `FROM`, `WHERE`)
- **Identifiers**: snake_case (e.g., `customer_orders`, `total_amount`)
- **Reserved Words**: Never use SQL reserved words as identifiers
- **Indentation**: 2 spaces for nested clauses
- **Idempotency**: Include IF NOT EXISTS where supported

### Code Style

We use ESLint and Prettier for consistent code formatting:

```bash
# Check formatting
make lint

# Auto-fix formatting issues
make format
```

**Key Rules**:
- 2-space indentation
- Single quotes for strings
- Semicolons required
- Trailing commas in multi-line objects/arrays
- Max line length: 100 characters

## Testing Requirements

### Unit Tests

- **Coverage**: Aim for >80% code coverage
- **Framework**: Use the testing framework specified in each service
- **Naming**: `*.test.ts` files co-located with source
- **Structure**: Arrange-Act-Assert pattern

```typescript
describe('AthenaAdapter', () => {
  it('should connect successfully with valid credentials', async () => {
    // Arrange
    const adapter = new AthenaAdapter(config);
    
    // Act
    await adapter.connect();
    
    // Assert
    expect(adapter.isConnected()).toBe(true);
  });
});
```

### Property-Based Tests

For universal correctness properties, use property-based testing:

```typescript
// Example: Credential redaction idempotence
fc.assert(
  fc.property(fc.string(), (input) => {
    const once = redactCredentials(input);
    const twice = redactCredentials(once);
    return once === twice;
  })
);
```

### Integration Tests

- Mock external database connections
- Test complete workflows end-to-end
- Verify artifact generation and validation

### Running Tests

```bash
# All tests
make test

# Specific service
cd services/orchestrator
pnpm test

# Watch mode
pnpm test --watch

# Coverage report
pnpm test --coverage
```

## Credential Management

**NEVER commit credentials or secrets to the repository.**

- Use `.env` files (gitignored) for local development
- Use AWS Secrets Manager for production
- Redact credentials in logs and error messages
- Test credential redaction in all new code paths

## Pull Request Process

### Before Submitting

1. **Create a feature branch**: `git checkout -b feature/your-feature-name`
2. **Make your changes**: Follow coding standards
3. **Write tests**: Ensure new code is tested
4. **Run tests**: `make test` must pass
5. **Run linter**: `make lint` must pass
6. **Build**: `make build` must succeed
7. **Update docs**: Update README if adding features

### PR Guidelines

- **Title**: Clear, descriptive title (e.g., "Add Snowflake CLUSTER BY support")
- **Description**: Explain what and why, not just how
- **Link Issues**: Reference related issues (e.g., "Fixes #123")
- **Small PRs**: Keep changes focused and reviewable
- **Tests**: Include tests for new functionality
- **Documentation**: Update relevant README files

### PR Template

```markdown
## Description
Brief description of changes

## Type of Change
- [ ] Bug fix
- [ ] New feature
- [ ] Breaking change
- [ ] Documentation update

## Testing
- [ ] Unit tests added/updated
- [ ] Integration tests added/updated
- [ ] Manual testing performed

## Checklist
- [ ] Code follows style guidelines
- [ ] Tests pass locally
- [ ] Documentation updated
- [ ] No credentials committed
```

### Review Process

1. **Automated Checks**: CI runs tests and linting
2. **Code Review**: At least one approval required
3. **Address Feedback**: Make requested changes
4. **Merge**: Squash and merge to main branch

## Architecture Guidelines

### Adding New Database Engines

1. Implement `IDbAdapter` interface in `services/db_adapters`
2. Create DDL generator in `services/generators`
3. Create load script generator in `services/generators`
4. Add engine type to `TargetEngine` enum in `packages/shared`
5. Update type mapping utilities
6. Add tests for new adapter and generators
7. Update documentation

### Adding New Workflow Phases

1. Define phase configuration in `packages/shared`
2. Implement phase component in `services/orchestrator/src/components`
3. Update workflow executor to include new phase
4. Add artifact storage and retrieval endpoints
5. Update web UI to display phase status
6. Add tests for new phase
7. Update documentation

## Error Handling

- **Descriptive Messages**: Include context (phase, component, operation)
- **Credential Redaction**: Always redact sensitive data
- **Stack Traces**: Capture for debugging, redact before logging
- **HTTP Status Codes**: Use appropriate codes (400, 413, 500)
- **Graceful Degradation**: Handle errors without crashing services

## Documentation Standards

- **README**: Each service/package must have a README
- **Code Comments**: Explain why, not what
- **JSDoc**: Document public APIs and complex functions
- **Examples**: Include usage examples in READMEs
- **Architecture Diagrams**: Update when structure changes

## Getting Help

- **Issues**: Open an issue for bugs or feature requests
- **Discussions**: Use GitHub Discussions for questions
- **Documentation**: Check service READMEs and design docs

## License

By contributing, you agree that your contributions will be licensed under the MIT License.
