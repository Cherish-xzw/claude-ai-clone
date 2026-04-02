# Claude.ai Clone

A fully functional clone of claude.ai, Anthropic's conversational AI interface. This application provides a clean, modern chat interface for interacting with Claude via the API.

## Features

- **Chat Interface**: Clean, centered chat layout with message bubbles, streaming responses, markdown rendering, and code syntax highlighting
- **Conversation Management**: Create, rename, delete, search, pin, and archive conversations
- **Projects**: Organize conversations into projects with custom instructions
- **Artifacts**: Code artifact detection and rendering in side panel with live preview
- **Model Selection**: Switch between Claude Sonnet 4.5, Haiku 4.5, and Opus 4.1
- **Settings**: Theme (light/dark), font size, custom instructions, and more
- **Advanced Features**: Temperature control, max tokens, branching, export

## Tech Stack

- **Frontend**: React with Vite, Tailwind CSS, React Router
- **Backend**: Node.js with Express
- **Database**: SQLite with better-sqlite3
- **API**: Claude API integration with Anthropic SDK

## Getting Started

### Prerequisites

- Node.js (v18+)
- pnpm
- Anthropic API key

### Installation

Run the setup script:

```bash
./init.sh
```

Or manually:

```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../frontend
pnpm install

# Initialize Tailwind CSS
npx tailwindcss init -p
```

### Configuration

Create a `.env` file in the project root:

```env
# Backend
PORT=3001
DATABASE_PATH=./data/claude.db
ANTHROPIC_API_KEY=your-api-key-here

# Frontend
VITE_API_URL=http://localhost:3001
```

### Running the Application

1. Start the backend server:

```bash
cd server
node index.js
```

2. In another terminal, start the frontend:

```bash
cd frontend
pnpm dev
```

3. Open your browser to the URL shown (usually http://localhost:5173)

## Project Structure

```
my_project/
├── frontend/          # React frontend application
├── server/            # Express backend server
├── data/              # SQLite database
├── feature_list.json  # Feature test cases
├── init.sh           # Setup script
└── README.md          # This file
```

## API Endpoints

- `GET /api/health` - Health check
- `POST /api/claude/chat` - Send message to Claude
- `POST /api/claude/chat/stream` - Streaming chat
- `GET /api/conversations` - List conversations
- `POST /api/conversations` - Create conversation
- `GET /api/projects` - List projects
- And more...

See `app_spec.txt` for complete API documentation.

## License

MIT