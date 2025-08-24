#!/bin/bash

# Migration management script for Kontinue API
# Usage: ./migrate.sh [command] [args...]

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if migrate binary exists
if ! command -v cargo &> /dev/null; then
    print_error "cargo is not installed or not in PATH"
    exit 1
fi

# Build the migrate binary if it doesn't exist or is outdated
if [[ ! -f "target/debug/migrate" ]] || [[ "src/bin/migrate.rs" -nt "target/debug/migrate" ]]; then
    print_info "Building migrate binary..."
    cargo build --bin migrate
fi

# Parse arguments
case "${1:-help}" in
    "up")
        if [[ -n "$2" ]]; then
            print_info "Running migrations up to version $2..."
            ./target/debug/migrate up "$2"
        else
            print_info "Running all pending migrations..."
            ./target/debug/migrate up
        fi
        ;;
    "down")
        if [[ -z "$2" ]]; then
            print_error "down command requires a target version"
            echo "Usage: $0 down <version>"
            exit 1
        fi
        print_warn "Rolling back to version $2..."
        ./target/debug/migrate down "$2"
        ;;
    "status")
        print_info "Checking migration status..."
        ./target/debug/migrate status
        ;;
    "create")
        if [[ -z "$2" ]]; then
            print_error "create command requires a migration name"
            echo "Usage: $0 create <name>"
            exit 1
        fi
        print_info "Creating new migration: $2"
        ./target/debug/migrate create "$2"
        ;;
    "reset")
        print_warn "This will drop all tables and re-run migrations from scratch!"
        read -p "Are you sure? (y/N): " -n 1 -r
        echo
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            print_warn "Dropping all tables..."
            ./target/debug/migrate down 0 || true
            print_info "Running all migrations from scratch..."
            ./target/debug/migrate up
        else
            print_info "Reset cancelled."
        fi
        ;;
    "help"|"-h"|"--help"|*)
        echo "Kontinue API Migration Tool"
        echo ""
        echo "Usage: $0 [command] [args...]"
        echo ""
        echo "Commands:"
        echo "  up [version]     Apply pending migrations (up to optional version)"
        echo "  down <version>   Rollback migrations to specified version"
        echo "  status           Show current migration status"
        echo "  create <name>    Create a new migration file"
        echo "  reset            Drop all tables and re-run migrations (destructive!)"
        echo "  help             Show this help message"
        echo ""
        echo "Examples:"
        echo "  $0 status                    # Show current status"
        echo "  $0 up                        # Apply all pending migrations"
        echo "  $0 up 5                      # Apply up to migration 5"
        echo "  $0 down 3                    # Rollback to migration 3"
        echo "  $0 create add_user_settings  # Create new migration"
        echo "  $0 reset                     # Reset database (careful!)"
        ;;
esac