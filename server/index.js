require('dotenv').config();
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const Anthropic = require('@anthropic-ai/sdk');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Database setup
const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '..', 'data', 'claude.db');
const db = new Database(dbPath);

// Initialize database schema
function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT,
      name TEXT,
      avatar_url TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME,
      preferences TEXT DEFAULT '{}',
      custom_instructions TEXT DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      name TEXT NOT NULL,
      description TEXT,
      color TEXT DEFAULT '#CC785C',
      custom_instructions TEXT DEFAULT '',
      knowledge_base_path TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_archived INTEGER DEFAULT 0,
      is_pinned INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      project_id TEXT,
      title TEXT DEFAULT 'New Conversation',
      model TEXT DEFAULT 'claude-sonnet-4-5-20250929',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_message_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      is_archived INTEGER DEFAULT 0,
      is_pinned INTEGER DEFAULT 0,
      is_deleted INTEGER DEFAULT 0,
      settings TEXT DEFAULT '{}',
      token_count INTEGER DEFAULT 0,
      message_count INTEGER DEFAULT 0,
      FOREIGN KEY (project_id) REFERENCES projects(id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      edited_at DATETIME,
      tokens INTEGER DEFAULT 0,
      finish_reason TEXT,
      images TEXT DEFAULT '[]',
      parent_message_id TEXT,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    );

    CREATE TABLE IF NOT EXISTS artifacts (
      id TEXT PRIMARY KEY,
      message_id TEXT,
      conversation_id TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT,
      identifier TEXT,
      language TEXT,
      content TEXT NOT NULL,
      version INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (message_id) REFERENCES messages(id),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    );

    CREATE TABLE IF NOT EXISTS shared_conversations (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      share_token TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      expires_at DATETIME,
      view_count INTEGER DEFAULT 0,
      is_public INTEGER DEFAULT 0,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    );

    CREATE TABLE IF NOT EXISTS prompt_library (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT NOT NULL,
      description TEXT,
      prompt_template TEXT NOT NULL,
      category TEXT,
      tags TEXT DEFAULT '[]',
      is_public INTEGER DEFAULT 0,
      usage_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS conversation_folders (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      project_id TEXT,
      name TEXT NOT NULL,
      parent_folder_id TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      position INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS conversation_folder_items (
      id TEXT PRIMARY KEY,
      folder_id TEXT NOT NULL,
      conversation_id TEXT NOT NULL,
      FOREIGN KEY (folder_id) REFERENCES conversation_folders(id),
      FOREIGN KEY (conversation_id) REFERENCES conversations(id)
    );

    CREATE TABLE IF NOT EXISTS usage_tracking (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      conversation_id TEXT,
      message_id TEXT,
      model TEXT NOT NULL,
      input_tokens INTEGER DEFAULT 0,
      output_tokens INTEGER DEFAULT 0,
      cost_estimate REAL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      key_name TEXT NOT NULL,
      api_key_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_used_at DATETIME,
      is_active INTEGER DEFAULT 1
    );
  `);

  // Create default user if not exists
  const defaultUser = db.prepare('SELECT * FROM users WHERE id = ?').get('default-user');
  if (!defaultUser) {
    db.prepare('INSERT INTO users (id, name) VALUES (?, ?)').run('default-user', 'User');
  }

  console.log('Database initialized successfully');
}

initializeDatabase();

// Anthropic client setup
const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY || process.env.VITE_ANTHROPIC_API_KEY,
});

// Available models
const MODELS = {
  'claude-sonnet-4-5-20250929': {
    name: 'Claude Sonnet 4.5',
    contextWindow: 200000,
    inputPrice: 3.0,
    outputPrice: 15.0
  },
  'claude-haiku-4-5-20251001': {
    name: 'Claude Haiku 4.5',
    contextWindow: 200000,
    inputPrice: 0.8,
    outputPrice: 4.0
  },
  'claude-opus-4-1-20250805': {
    name: 'Claude Opus 4.1',
    contextWindow: 200000,
    inputPrice: 15.0,
    outputPrice: 75.0
  }
};

// Helper function to extract artifacts from message
function extractArtifacts(content) {
  const artifacts = [];
  const artifactRegex = /<artifact\s+([^>]+)>([\s\S]*?)<\/artifact>/gi;
  let match;

  while ((match = artifactRegex.exec(content)) !== null) {
    const attrs = match[1];
    const body = match[2];

    const typeMatch = attrs.match(/type="([^"]+)"/);
    const languageMatch = attrs.match(/language="([^"]+)"/);
    const titleMatch = attrs.match(/title="([^"]+)"/);
    const identifierMatch = attrs.match(/identifier="([^"]+)"/);

    if (typeMatch) {
      artifacts.push({
        type: typeMatch[1],
        language: languageMatch ? languageMatch[1] : null,
        title: titleMatch ? titleMatch[1] : null,
        identifier: identifierMatch ? identifierMatch[1] : null,
        content: body
      });
    }
  }

  return artifacts;
}

// Helper to clean content of artifact tags for display
function cleanContent(content) {
  return content.replace(/<artifact\s+[^>]*>[\s\S]*?<\/artifact>/gi, '').trim();
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Get available models
app.get('/api/claude/models', (req, res) => {
  res.json({
    models: Object.entries(MODELS).map(([id, model]) => ({
      id,
      ...model
    }))
  });
});

// Conversations CRUD
app.get('/api/conversations', (req, res) => {
  const { projectId, search, archived } = req.query;
  let query = 'SELECT * FROM conversations WHERE is_deleted = 0';
  const params = [];

  if (projectId) {
    query += ' AND project_id = ?';
    params.push(projectId);
  }

  if (archived === 'true') {
    query = query.replace('is_deleted = 0', 'is_archived = 1');
  } else {
    query += ' AND is_archived = 0';
  }

  if (search) {
    query += ' AND title LIKE ?';
    params.push(`%${search}%`);
  }

  query += ' ORDER BY updated_at DESC';

  const conversations = db.prepare(query).all(...params);
  res.json({ conversations });
});

app.post('/api/conversations', (req, res) => {
  const { projectId, title, model } = req.body;
  const id = uuidv4();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO conversations (id, user_id, project_id, title, model, created_at, updated_at, last_message_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, 'default-user', projectId || null, title || 'New Conversation', model || 'claude-sonnet-4-5-20250929', now, now, now);

  const conversation = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
  res.status(201).json({ conversation });
});

app.get('/api/conversations/:id', (req, res) => {
  const conversation = db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id);
  if (!conversation) {
    return res.status(404).json({ error: 'Conversation not found' });
  }
  res.json({ conversation });
});

app.put('/api/conversations/:id', (req, res) => {
  const { title, is_pinned, is_archived } = req.body;
  const updates = [];
  const params = [];

  if (title !== undefined) {
    updates.push('title = ?');
    params.push(title);
  }
  if (is_pinned !== undefined) {
    updates.push('is_pinned = ?');
    params.push(is_pinned ? 1 : 0);
  }
  if (is_archived !== undefined) {
    updates.push('is_archived = ?');
    params.push(is_archived ? 1 : 0);
  }

  updates.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(req.params.id);

  db.prepare(`UPDATE conversations SET ${updates.join(', ')} WHERE id = ?`).run(...params);

  const conversation = db.prepare('SELECT * FROM conversations WHERE id = ?').get(req.params.id);
  res.json({ conversation });
});

app.delete('/api/conversations/:id', (req, res) => {
  db.prepare('UPDATE conversations SET is_deleted = 1, updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), req.params.id);
  res.json({ success: true });
});

// Messages
app.get('/api/conversations/:id/messages', (req, res) => {
  const messages = db.prepare(`
    SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC
  `).all(req.params.id);
  res.json({ messages });
});

app.post('/api/conversations/:id/messages', async (req, res) => {
  const { content, images } = req.body;
  const conversationId = req.params.id;

  // Get conversation to know the model
  const conversation = db.prepare('SELECT * FROM conversations WHERE id = ?').get(conversationId);
  if (!conversation) {
    return res.status(404).json({ error: 'Conversation not found' });
  }

  // Save user message
  const userMessageId = uuidv4();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO messages (id, conversation_id, role, content, created_at, images)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userMessageId, conversationId, 'user', content, now, JSON.stringify(images || []));

  // Update conversation
  db.prepare(`
    UPDATE conversations SET last_message_at = ?, message_count = message_count + 1, updated_at = ?
    WHERE id = ?
  `).run(now, now, conversationId);

  // Get conversation history for context
  const messages = db.prepare(`
    SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC
  `).all(conversationId);

  const claudeMessages = messages.map(m => ({
    role: m.role,
    content: m.content
  }));

  // Get custom instructions
  const user = db.prepare('SELECT custom_instructions FROM users WHERE id = ?').get('default-user');
  const systemPrompt = user?.custom_instructions || 'You are Claude, a helpful AI assistant.';

  try {
    // Call Claude API
    const response = await anthropic.messages.create({
      model: conversation.model,
      max_tokens: 4096,
      system: systemPrompt,
      messages: claudeMessages
    });

    // Save assistant message
    const assistantMessageId = uuidv4();
    const assistantContent = response.content[0].text;

    db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, created_at, tokens, finish_reason)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(assistantMessageId, conversationId, 'assistant', assistantContent, now, response.usage.output_tokens, response.stop_reason);

    // Extract and save artifacts
    const artifacts = extractArtifacts(assistantContent);
    artifacts.forEach(artifact => {
      const artifactId = uuidv4();
      db.prepare(`
        INSERT INTO artifacts (id, message_id, conversation_id, type, title, identifier, language, content)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(artifactId, assistantMessageId, conversationId, artifact.type, artifact.title, artifact.identifier, artifact.language, artifact.content);
    });

    // Update token count
    db.prepare(`
      UPDATE conversations SET token_count = token_count + ? WHERE id = ?
    `).run(response.usage.input_tokens + response.usage.output_tokens, conversationId);

    // Track usage
    const modelInfo = MODELS[conversation.model];
    const cost = ((response.usage.input_tokens * modelInfo.inputPrice) + (response.usage.output_tokens * modelInfo.outputPrice)) / 1000000;

    db.prepare(`
      INSERT INTO usage_tracking (id, user_id, conversation_id, message_id, model, input_tokens, output_tokens, cost_estimate, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), 'default-user', conversationId, assistantMessageId, conversation.model, response.usage.input_tokens, response.usage.output_tokens, cost, now);

    res.json({
      message: {
        id: assistantMessageId,
        role: 'assistant',
        content: cleanContent(assistantContent),
        tokens: response.usage.output_tokens,
        finish_reason: response.stop_reason
      },
      artifacts
    });
  } catch (error) {
    console.error('Claude API error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Streaming chat endpoint
app.post('/api/claude/chat/stream', async (req, res) => {
  const { conversationId, content, images } = req.body;

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Get conversation
  const conversation = db.prepare('SELECT * FROM conversations WHERE id = ?').get(conversationId);
  if (!conversation) {
    res.write(`data: ${JSON.stringify({ error: 'Conversation not found' })}\n\n`);
    res.end();
    return;
  }

  // Save user message
  const userMessageId = uuidv4();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO messages (id, conversation_id, role, content, created_at, images)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userMessageId, conversationId, 'user', content, now, JSON.stringify(images || []));

  // Get conversation history
  const messages = db.prepare(`
    SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC
  `).all(conversationId);

  const claudeMessages = messages.map(m => ({
    role: m.role,
    content: m.content
  }));

  // Get custom instructions
  const user = db.prepare('SELECT custom_instructions FROM users WHERE id = ?').get('default-user');
  const systemPrompt = user?.custom_instructions || 'You are Claude, a helpful AI assistant.';

  try {
    const stream = await anthropic.messages.create({
      model: conversation.model,
      max_tokens: 4096,
      system: systemPrompt,
      messages: claudeMessages,
      stream: true
    });

    let fullContent = '';
    let firstChunk = true;

    for await (const chunk of stream) {
      if (chunk.type === 'content_block_delta') {
        const text = chunk.delta.text;
        fullContent += text;
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: text })}\n\n`);
      } else if (chunk.type === 'message_delta') {
        res.write(`data: ${JSON.stringify({
          type: 'done',
          tokens: chunk.usage.output_tokens,
          stopReason: chunk.delta.stop_reason
        })}\n\n`);
      }
    }

    // Save complete message
    const assistantMessageId = uuidv4();
    db.prepare(`
      INSERT INTO messages (id, conversation_id, role, content, created_at, tokens, finish_reason)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(assistantMessageId, conversationId, 'assistant', fullContent, now, 0, 'stop');

    // Extract artifacts
    const artifacts = extractArtifacts(fullContent);
    artifacts.forEach(artifact => {
      const artifactId = uuidv4();
      db.prepare(`
        INSERT INTO artifacts (id, message_id, conversation_id, type, title, identifier, language, content)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(artifactId, assistantMessageId, conversationId, artifact.type, artifact.title, artifact.identifier, artifact.language, artifact.content);
    });

    // Update conversation
    db.prepare(`
      UPDATE conversations SET last_message_at = ?, message_count = message_count + 1, updated_at = ?
      WHERE id = ?
    `).run(now, now, conversationId);

    res.end();
  } catch (error) {
    console.error('Streaming error:', error);
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

// Projects CRUD
app.get('/api/projects', (req, res) => {
  const projects = db.prepare('SELECT * FROM projects WHERE is_archived = 0 ORDER BY updated_at DESC').all();
  res.json({ projects });
});

app.post('/api/projects', (req, res) => {
  const { name, description, color } = req.body;
  const id = uuidv4();
  const now = new Date().toISOString();

  db.prepare(`
    INSERT INTO projects (id, user_id, name, description, color, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(id, 'default-user', name, description, color || '#CC785C', now, now);

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
  res.status(201).json({ project });
});

app.get('/api/projects/:id', (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }
  res.json({ project });
});

app.put('/api/projects/:id', (req, res) => {
  const { name, description, color, custom_instructions } = req.body;
  const updates = [];
  const params = [];

  if (name !== undefined) { updates.push('name = ?'); params.push(name); }
  if (description !== undefined) { updates.push('description = ?'); params.push(description); }
  if (color !== undefined) { updates.push('color = ?'); params.push(color); }
  if (custom_instructions !== undefined) { updates.push('custom_instructions = ?'); params.push(custom_instructions); }

  updates.push('updated_at = ?');
  params.push(new Date().toISOString());
  params.push(req.params.id);

  db.prepare(`UPDATE projects SET ${updates.join(', ')} WHERE id = ?`).run(...params);

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  res.json({ project });
});

app.delete('/api/projects/:id', (req, res) => {
  db.prepare('UPDATE projects SET is_archived = 1, updated_at = ? WHERE id = ?')
    .run(new Date().toISOString(), req.params.id);
  res.json({ success: true });
});

// Artifacts
app.get('/api/conversations/:id/artifacts', (req, res) => {
  const artifacts = db.prepare(`
    SELECT * FROM artifacts WHERE conversation_id = ? ORDER BY created_at DESC
  `).all(req.params.id);
  res.json({ artifacts });
});

app.get('/api/artifacts/:id', (req, res) => {
  const artifact = db.prepare('SELECT * FROM artifacts WHERE id = ?').get(req.params.id);
  if (!artifact) {
    return res.status(404).json({ error: 'Artifact not found' });
  }
  res.json({ artifact });
});

// Settings
app.get('/api/settings', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get('default-user');
  res.json({
    preferences: JSON.parse(user.preferences || '{}'),
    custom_instructions: user.custom_instructions
  });
});

app.put('/api/settings', (req, res) => {
  const { preferences, custom_instructions } = req.body;

  if (preferences) {
    db.prepare('UPDATE users SET preferences = ? WHERE id = ?')
      .run(JSON.stringify(preferences), 'default-user');
  }

  if (custom_instructions !== undefined) {
    db.prepare('UPDATE users SET custom_instructions = ? WHERE id = ?')
      .run(custom_instructions, 'default-user');
  }

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get('default-user');
  res.json({
    preferences: JSON.parse(user.preferences || '{}'),
    custom_instructions: user.custom_instructions
  });
});

// Usage tracking
app.get('/api/usage/daily', (req, res) => {
  const usage = db.prepare(`
    SELECT date(created_at) as date, SUM(input_tokens) as input, SUM(output_tokens) as output, SUM(cost_estimate) as cost
    FROM usage_tracking
    WHERE user_id = ? AND created_at >= date('now', '-30 days')
    GROUP BY date(created_at)
    ORDER BY date DESC
  `).all('default-user');
  res.json({ usage });
});

app.get('/api/usage/monthly', (req, res) => {
  const usage = db.prepare(`
    SELECT strftime('%Y-%m', created_at) as month, SUM(input_tokens) as input, SUM(output_tokens) as output, SUM(cost_estimate) as cost
    FROM usage_tracking
    WHERE user_id = ?
    GROUP BY month
    ORDER BY month DESC
  `).all('default-user');
  res.json({ usage });
});

// Folders
app.get('/api/folders', (req, res) => {
  const folders = db.prepare('SELECT * FROM conversation_folders ORDER BY position').all();
  res.json({ folders });
});

app.post('/api/folders', (req, res) => {
  const { name, projectId, parentFolderId } = req.body;
  const id = uuidv4();

  db.prepare(`
    INSERT INTO conversation_folders (id, user_id, project_id, name, parent_folder_id)
    VALUES (?, ?, ?, ?, ?)
  `).run(id, 'default-user', projectId, name, parentFolderId);

  const folder = db.prepare('SELECT * FROM conversation_folders WHERE id = ?').get(id);
  res.status(201).json({ folder });
});

app.delete('/api/folders/:id', (req, res) => {
  db.prepare('DELETE FROM conversation_folder_items WHERE folder_id = ?').run(req.params.id);
  db.prepare('DELETE FROM conversation_folders WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

module.exports = app;