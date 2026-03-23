.PHONY: install build test lint format clean help

help:
	@echo "AutoDB Creator - Available commands:"
	@echo "  make install    - Install all dependencies"
	@echo "  make build      - Build all packages and services"
	@echo "  make test       - Run all tests"
	@echo "  make lint       - Run ESLint on all TypeScript files"
	@echo "  make format     - Format all files with Prettier"
	@echo "  make clean      - Remove all node_modules and dist folders"

install:
	pnpm install

build:
	pnpm run build

test:
	pnpm run test

lint:
	pnpm run lint

format:
	pnpm run format

clean:
	pnpm run clean
