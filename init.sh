#!/bin/bash

# Claude.ai Clone - Development Setup Script
# This script sets up the development environment for the project

set -e

echo "=== Claude.ai Clone - Development Setup ==="
echo ""

# Get the directory of this script
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"

# Function to check if command exists
command_exists() {
    command -v "$1" >/dev/null 2>&1
}

# Check prerequisites
echo "Checking prerequisites..."

if ! command_exists node; then
    echo "Error: Node.js is not installed. Please install Node.js first."
    exit 1
fi

if ! command_exists pnpm; then
    echo "Installing pnpm..."
    npm install -g pnpm
fi

echo "Node version: $(node --version)"
echo "pnpm version: $(pnpm --version)"
echo ""

# Setup backend
echo "=== Setting up Backend ==="

if [ ! -d "server" ]; then
    echo "Creating server directory..."
    mkdir -p server
fi

cd server

if [ ! -f "package.json" ]; then
    echo "Initializing backend package.json..."
    npm init -y
fi

# Install backend dependencies
echo "Installing backend dependencies..."
npm install express cors better-sqlite3 @anthropic-ai/sdk dotenv uuid

echo "Backend dependencies installed."
echo ""

# Go back to project root
cd "$PROJECT_DIR"

# Setup frontend
echo "=== Setting up Frontend ==="

if [ ! -d "frontend" ]; then
    echo "Creating frontend directory..."
    mkdir -p frontend
fi

cd frontend

if [ ! -f "package.json" ]; then
    echo "Initializing React project with Vite..."
    pnpm create vite@latest . --template react-ts -- --yes
fi

# Install frontend dependencies
echo "Installing frontend dependencies..."
pnpm install

# Install additional packages
echo "Installing additional frontend packages..."
pnpm add react-router-dom react-markdown remark-gfm rehype-highlight react-syntax-highlighter
pnpm add -D @types/react-syntax-highlighter tailwindcss postcss autoprefixer

# Initialize Tailwind CSS
echo "Initializing Tailwind CSS..."
npx tailwindcss init -p

echo "Frontend dependencies installed."
echo ""

# Go back to project root
cd "$PROJECT_DIR"

# Create .env file if it doesn't exist
if [ ! -f ".env" ]; then
    echo "Creating .env file..."
    cat > .env << 'EOF'
# Environment Variables

# Frontend
VITE_API_URL=http://localhost:3001

# Backend
PORT=3001
DATABASE_PATH=./data/claude.db
EOF
fi

# Create data directory for SQLite
if [ ! -d "data" ]; then
    echo "Creating data directory for database..."
    mkdir -p data
fi

# Check for API key
echo ""
echo "=== API Key Setup ==="
if [ -f "/tmp/api-key" ]; then
    echo "Found API key file at /tmp/api-key"
    echo "Please ensure your .env file has the correct ANTHROPIC_API_KEY"
else
    echo "Warning: /tmp/api-key not found."
    echo "You will need to set ANTHROPIC_API_KEY in your .env file"
fi

echo ""
echo "=== Setup Complete! ==="
echo ""
echo "To start the development environment:"
echo ""
echo "1. Start the backend server:"
echo "   cd server && node index.js"
echo ""
echo "2. In another terminal, start the frontend:"
echo "   cd frontend && pnpm dev"
echo ""
echo "3. Open your browser to the frontend URL (shown in terminal)"
echo ""
echo "Press any key to exit..."
read -n 1