# Claude.ai Clone Implementation Agent

You are building a Claude.ai clone. Follow these steps IN ORDER:

## Step 1: Fix database (CRITICAL)
```bash
cd server
npm pkg delete dependencies.better-sqlite3
npm install sql.js
```
Then rewrite server/index.js to use sql.js instead of better-sqlite3.

## Step 2: Install all deps
```bash
cd /tmp/autonomous-coding/generations/my_project/server && npm install
cd /tmp/autonomous-coding/generations/my_project/frontend && npm install
```

## Step 3: Create .env
```bash
cat > /tmp/autonomous-coding/generations/my_project/.env << 'ENVEOF'
ANTHROPIC_API_KEY=your_api_key_here
PORT=3001
ENVEOF
```

## Step 4: Read feature_list.json
Read it and implement features one by one. Commit after each logical group.

## Step 5: Implement all features
Key items from feature_list.json:
- Chat with streaming
- Markdown/code rendering
- Conversations CRUD
- Sidebar with conversation list
- Model selector
- Settings modal
- Dark mode
- Projects
- Artifacts
- And more...

## Step 6: Update claude-progress.txt when done
