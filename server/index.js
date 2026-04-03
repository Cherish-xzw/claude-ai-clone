require('dotenv').config();
const express = require('express');
const cors = require('cors');
const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const Anthropic = require('@anthropic-ai/sdk');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Database setup
const dbPath = process.env.DATABASE_PATH || path.join(__dirname, '..', 'data', 'claude.db');
let db;

// Initialize database schema
async function initializeDatabase() {
  const SQL = await initSqlJs();
  
  // Try to load existing database
  try {
    if (fs.existsSync(dbPath)) {
      const fileBuffer = fs.readFileSync(dbPath);
      db = new SQL.Database(fileBuffer);
      console.log('Database loaded from file');
    } else {
      db = new SQL.Database();
      console.log('New database created');
    }
  } catch (err) {
    console.error('Error loading database:', err);
    db = new SQL.Database();
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT,
      name TEXT,
      avatar_url TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      last_login TEXT,
      preferences TEXT DEFAULT '{}',
      custom_instructions TEXT DEFAULT ''
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      name TEXT NOT NULL,
      description TEXT,
      color TEXT DEFAULT '#CC785C',
      custom_instructions TEXT DEFAULT '',
      knowledge_base_path TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      is_archived INTEGER DEFAULT 0,
      is_pinned INTEGER DEFAULT 0
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      project_id TEXT,
      title TEXT DEFAULT 'New Conversation',
      model TEXT DEFAULT 'claude-sonnet-4-5-20250929',
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      last_message_at TEXT DEFAULT (datetime('now')),
      is_archived INTEGER DEFAULT 0,
      is_pinned INTEGER DEFAULT 0,
      is_deleted INTEGER DEFAULT 0,
      settings TEXT DEFAULT '{}',
      token_count INTEGER DEFAULT 0,
      message_count INTEGER DEFAULT 0
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      edited_at TEXT,
      tokens INTEGER DEFAULT 0,
      finish_reason TEXT,
      images TEXT DEFAULT '[]',
      parent_message_id TEXT
    )
  `);

  db.run(`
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
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS shared_conversations (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL,
      share_token TEXT UNIQUE NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      expires_at TEXT,
      view_count INTEGER DEFAULT 0,
      is_public INTEGER DEFAULT 0
    )
  `);

  db.run(`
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
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS conversation_folders (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      project_id TEXT,
      name TEXT NOT NULL,
      parent_folder_id TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      position INTEGER DEFAULT 0
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS conversation_folder_items (
      id TEXT PRIMARY KEY,
      folder_id TEXT NOT NULL,
      conversation_id TEXT NOT NULL
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS usage_tracking (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      conversation_id TEXT,
      message_id TEXT,
      model TEXT NOT NULL,
      input_tokens INTEGER DEFAULT 0,
      output_tokens INTEGER DEFAULT 0,
      cost_estimate REAL DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now'))
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS api_keys (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      key_name TEXT NOT NULL,
      api_key_hash TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      last_used_at TEXT,
      is_active INTEGER DEFAULT 1
    )
  `);

  // Create default user if not exists
  const existingUser = db.exec("SELECT * FROM users WHERE id = 'default-user'");
  if (existingUser.length === 0 || existingUser[0].values.length === 0) {
    db.run("INSERT INTO users (id, name) VALUES (?, ?)", ['default-user', 'User']);
  }

  saveDatabase();
  console.log('Database initialized successfully');
}

// Save database to file
function saveDatabase() {
  try {
    const data = db.export();
    const buffer = Buffer.from(data);
    const dir = path.dirname(dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(dbPath, buffer);
  } catch (err) {
    console.error('Error saving database:', err);
  }
}

// Helper to get single row
function getOne(sql, params = []) {
  const result = db.exec(sql, params);
  if (result.length === 0 || result[0].values.length === 0) return null;
  const columns = result[0].columns;
  const values = result[0].values[0];
  const row = {};
  columns.forEach((col, i) => row[col] = values[i]);
  return row;
}

// Helper to get all rows
function getAll(sql, params = []) {
  const result = db.exec(sql, params);
  if (result.length === 0) return [];
  const columns = result[0].columns;
  return result[0].values.map(values => {
    const row = {};
    columns.forEach((col, i) => row[col] = values[i]);
    return row;
  });
}

// Anthropic client setup
const anthropic = new Anthropic({
  baseURL: process.env.ANTHROPIC_BASE_URL,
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

  const conversations = getAll(query, params);
  res.json({ conversations });
});

app.post('/api/conversations', (req, res) => {
  const { projectId, title, model } = req.body;
  const id = uuidv4();
  const now = new Date().toISOString();

  db.run(`
    INSERT INTO conversations (id, user_id, project_id, title, model, created_at, updated_at, last_message_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `, [id, 'default-user', projectId || null, title || 'New Conversation', model || 'claude-sonnet-4-5-20250929', now, now, now]);
  saveDatabase();

  const conversation = getOne('SELECT * FROM conversations WHERE id = ?', [id]);
  res.status(201).json({ conversation });
});

app.get('/api/conversations/:id', (req, res) => {
  const conversation = getOne('SELECT * FROM conversations WHERE id = ?', [req.params.id]);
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

  db.run(`UPDATE conversations SET ${updates.join(', ')} WHERE id = ?`, params);
  saveDatabase();

  const conversation = getOne('SELECT * FROM conversations WHERE id = ?', [req.params.id]);
  res.json({ conversation });
});

app.delete('/api/conversations/:id', (req, res) => {
  db.run('UPDATE conversations SET is_deleted = 1, updated_at = ? WHERE id = ?',
    [new Date().toISOString(), req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

// Messages
app.get('/api/conversations/:id/messages', (req, res) => {
  const messages = getAll(`
    SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC
  `, [req.params.id]);
  res.json({ messages });
});

app.post('/api/conversations/:id/messages', async (req, res) => {
  const { content, images } = req.body;
  const conversationId = req.params.id;

  // Get conversation to know the model
  const conversation = getOne('SELECT * FROM conversations WHERE id = ?', [conversationId]);
  if (!conversation) {
    return res.status(404).json({ error: 'Conversation not found' });
  }

  // Save user message
  const userMessageId = uuidv4();
  const now = new Date().toISOString();

  db.run(`
    INSERT INTO messages (id, conversation_id, role, content, created_at, images)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [userMessageId, conversationId, 'user', content, now, JSON.stringify(images || [])]);

  // Update conversation
  db.run(`
    UPDATE conversations SET last_message_at = ?, message_count = message_count + 1, updated_at = ?
    WHERE id = ?
  `, [now, now, conversationId]);
  saveDatabase();

  // Get conversation history for context
  const messages = getAll(`
    SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC
  `, [conversationId]);

  const claudeMessages = messages.map(m => ({
    role: m.role,
    content: m.content
  }));

  // Get custom instructions
  const user = getOne('SELECT custom_instructions FROM users WHERE id = ?', ['default-user']);
  const systemPrompt = user?.custom_instructions || 'You are Claude, a helpful AI assistant.';

  try {
    // Call Claude API
    // Use fetch instead of SDK to avoid MiniMax API issues
    const fetchResponse = await fetch(process.env.ANTHROPIC_BASE_URL + '/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: conversation.model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: claudeMessages
      })
    });
    const data = await fetchResponse.json();
    
    // Extract text content (handle thinking blocks)
    let textContent = '';
    for (const block of data.content) {
      if (block.type === 'text') {
        textContent = block.text;
        break;
      }
    }
    
    const response = {
      content: data.content,
      usage: data.usage,
      stop_reason: data.stop_reason
    };

    // Save assistant message
    const assistantMessageId = uuidv4();

    db.run(`
      INSERT INTO messages (id, conversation_id, role, content, created_at, tokens, finish_reason)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [assistantMessageId, conversationId, 'assistant', textContent, now, response.usage.output_tokens, response.stop_reason]);

    // Extract and save artifacts
    const artifacts = extractArtifacts(textContent);
    artifacts.forEach(artifact => {
      const artifactId = uuidv4();
      db.run(`
        INSERT INTO artifacts (id, message_id, conversation_id, type, title, identifier, language, content)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [artifactId, assistantMessageId, conversationId, artifact.type, artifact.title, artifact.identifier, artifact.language, artifact.content]);
    });

    // Update token count
    db.run(`
      UPDATE conversations SET token_count = token_count + ? WHERE id = ?
    `, [response.usage.input_tokens + response.usage.output_tokens, conversationId]);
    saveDatabase();

    // Track usage
    const modelInfo = MODELS[conversation.model];
    const cost = ((response.usage.input_tokens * modelInfo.inputPrice) + (response.usage.output_tokens * modelInfo.outputPrice)) / 1000000;

    db.run(`
      INSERT INTO usage_tracking (id, user_id, conversation_id, message_id, model, input_tokens, output_tokens, cost_estimate, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `, [uuidv4(), 'default-user', conversationId, assistantMessageId, conversation.model, response.usage.input_tokens, response.usage.output_tokens, cost, now]);
    saveDatabase();

    res.json({
      message: {
        id: assistantMessageId,
        role: 'assistant',
        content: cleanContent(textContent),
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
  const conversation = getOne('SELECT * FROM conversations WHERE id = ?', [conversationId]);
  if (!conversation) {
    res.write(`data: ${JSON.stringify({ error: 'Conversation not found' })}\n\n`);
    res.end();
    return;
  }

  // Save user message
  const userMessageId = uuidv4();
  const now = new Date().toISOString();

  db.run(`
    INSERT INTO messages (id, conversation_id, role, content, created_at, images)
    VALUES (?, ?, ?, ?, ?, ?)
  `, [userMessageId, conversationId, 'user', content, now, JSON.stringify(images || [])]);

  // Get conversation history
  const messages = getAll(`
    SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY created_at ASC
  `, [conversationId]);

  const claudeMessages = messages.map(m => ({
    role: m.role,
    content: m.content
  }));

  // Get custom instructions
  const user = getOne('SELECT custom_instructions FROM users WHERE id = ?', ['default-user']);
  const systemPrompt = user?.custom_instructions || 'You are Claude, a helpful AI assistant.';

  try {
    // Use fetch for streaming
    const fetchResponse = await fetch(process.env.ANTHROPIC_BASE_URL + '/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({
        model: conversation.model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: claudeMessages
      })
    });
    
    const data = await fetchResponse.json();
    let fullContent = '';
    
    // Extract content
    for (const block of data.content) {
      if (block.type === 'text') {
        fullContent = block.text;
        res.write(`data: ${JSON.stringify({ type: 'chunk', content: block.text })}\n\n`);
        break;
      }
    }
    
    res.write(`data: ${JSON.stringify({
      type: 'done',
      tokens: data.usage.output_tokens,
      stopReason: data.stop_reason
    })}\n\n`);

    // Save complete message
    const assistantMessageId = uuidv4();
    db.run(`
      INSERT INTO messages (id, conversation_id, role, content, created_at, tokens, finish_reason)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `, [assistantMessageId, conversationId, 'assistant', fullContent, now, 0, 'stop']);

    // Extract artifacts
    const artifacts = extractArtifacts(fullContent);
    artifacts.forEach(artifact => {
      const artifactId = uuidv4();
      db.run(`
        INSERT INTO artifacts (id, message_id, conversation_id, type, title, identifier, language, content)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `, [artifactId, assistantMessageId, conversationId, artifact.type, artifact.title, artifact.identifier, artifact.language, artifact.content]);
    });

    // Update conversation
    db.run(`
      UPDATE conversations SET last_message_at = ?, message_count = message_count + 1, updated_at = ?
      WHERE id = ?
    `, [now, now, conversationId]);
    saveDatabase();

    res.end();
  } catch (error) {
    console.error('Streaming error:', error);
    res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
    res.end();
  }
});

// Projects CRUD
app.get('/api/projects', (req, res) => {
  const projects = getAll('SELECT * FROM projects WHERE is_archived = 0 ORDER BY updated_at DESC');
  res.json({ projects });
});

app.post('/api/projects', (req, res) => {
  const { name, description, color } = req.body;
  const id = uuidv4();
  const now = new Date().toISOString();

  db.run(`
    INSERT INTO projects (id, user_id, name, description, color, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [id, 'default-user', name, description, color || '#CC785C', now, now]);
  saveDatabase();

  const project = getOne('SELECT * FROM projects WHERE id = ?', [id]);
  res.status(201).json({ project });
});

app.get('/api/projects/:id', (req, res) => {
  const project = getOne('SELECT * FROM projects WHERE id = ?', [req.params.id]);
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

  db.run(`UPDATE projects SET ${updates.join(', ')} WHERE id = ?`, params);
  saveDatabase();

  const project = getOne('SELECT * FROM projects WHERE id = ?', [req.params.id]);
  res.json({ project });
});

app.delete('/api/projects/:id', (req, res) => {
  db.run('UPDATE projects SET is_archived = 1, updated_at = ? WHERE id = ?',
    [new Date().toISOString(), req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

// Artifacts
app.get('/api/conversations/:id/artifacts', (req, res) => {
  const artifacts = getAll(`
    SELECT * FROM artifacts WHERE conversation_id = ? ORDER BY created_at DESC
  `, [req.params.id]);
  res.json({ artifacts });
});

app.get('/api/artifacts/:id', (req, res) => {
  const artifact = getOne('SELECT * FROM artifacts WHERE id = ?', [req.params.id]);
  if (!artifact) {
    return res.status(404).json({ error: 'Artifact not found' });
  }
  res.json({ artifact });
});

// Settings
app.get('/api/settings', (req, res) => {
  const user = getOne('SELECT * FROM users WHERE id = ?', ['default-user']);
  res.json({
    preferences: JSON.parse(user?.preferences || '{}'),
    custom_instructions: user?.custom_instructions || ''
  });
});

app.put('/api/settings', (req, res) => {
  const { preferences, custom_instructions } = req.body;

  if (preferences) {
    db.run('UPDATE users SET preferences = ? WHERE id = ?',
      [JSON.stringify(preferences), 'default-user']);
  }

  if (custom_instructions !== undefined) {
    db.run('UPDATE users SET custom_instructions = ? WHERE id = ?',
      [custom_instructions, 'default-user']);
  }
  saveDatabase();

  const user = getOne('SELECT * FROM users WHERE id = ?', ['default-user']);
  res.json({
    preferences: JSON.parse(user?.preferences || '{}'),
    custom_instructions: user?.custom_instructions || ''
  });
});

// Usage tracking
app.get('/api/usage/daily', (req, res) => {
  const usage = getAll(`
    SELECT date(created_at) as date, SUM(input_tokens) as input, SUM(output_tokens) as output, SUM(cost_estimate) as cost
    FROM usage_tracking
    WHERE user_id = ? AND created_at >= date('now', '-30 days')
    GROUP BY date(created_at)
    ORDER BY date DESC
  `, ['default-user']);
  res.json({ usage });
});

app.get('/api/usage/monthly', (req, res) => {
  const usage = getAll(`
    SELECT strftime('%Y-%m', created_at) as month, SUM(input_tokens) as input, SUM(output_tokens) as output, SUM(cost_estimate) as cost
    FROM usage_tracking
    WHERE user_id = ?
    GROUP BY month
    ORDER BY month DESC
  `, ['default-user']);
  res.json({ usage });
});

// Folders
app.get('/api/folders', (req, res) => {
  const folders = getAll('SELECT * FROM conversation_folders ORDER BY position');
  res.json({ folders });
});

app.post('/api/folders', (req, res) => {
  const { name, projectId, parentFolderId } = req.body;
  const id = uuidv4();

  db.run(`
    INSERT INTO conversation_folders (id, user_id, project_id, name, parent_folder_id)
    VALUES (?, ?, ?, ?, ?)
  `, [id, 'default-user', projectId, name, parentFolderId]);
  saveDatabase();

  const folder = getOne('SELECT * FROM conversation_folders WHERE id = ?', [id]);
  res.status(201).json({ folder });
});

app.delete('/api/folders/:id', (req, res) => {
  db.run('DELETE FROM conversation_folder_items WHERE folder_id = ?', [req.params.id]);
  db.run('DELETE FROM conversation_folders WHERE id = ?', [req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

// Prompt Library
app.get('/api/prompts', (req, res) => {
  const prompts = getAll('SELECT * FROM prompt_library ORDER BY created_at DESC');
  res.json({ prompts });
});

app.post('/api/prompts', (req, res) => {
  const { title, description, prompt_template, category, tags } = req.body;
  const id = uuidv4();

  db.run(`
    INSERT INTO prompt_library (id, user_id, title, description, prompt_template, category, tags)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `, [id, 'default-user', title, description, prompt_template, category, JSON.stringify(tags || [])]);
  saveDatabase();

  const prompt = getOne('SELECT * FROM prompt_library WHERE id = ?', [id]);
  res.status(201).json({ prompt });
});

app.delete('/api/prompts/:id', (req, res) => {
  db.run('DELETE FROM prompt_library WHERE id = ?', [req.params.id]);
  saveDatabase();
  res.json({ success: true });
});

// Export conversation
app.get('/api/conversations/:id/export', (req, res) => {
  const conversation = getOne('SELECT * FROM conversations WHERE id = ?', [req.params.id]);
  if (!conversation) {
    return res.status(404).json({ error: 'Conversation not found' });
  }

  const messages = getAll(`
    SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC
  `, [req.params.id]);

  const exportData = {
    conversation,
    messages,
    exportedAt: new Date().toISOString()
  };

  res.json(exportData);
});

// Share conversation
app.post('/api/conversations/:id/share', (req, res) => {
  const conversationId = req.params.id;
  const shareToken = uuidv4().replace(/-/g, '').substring(0, 12);
  const id = uuidv4();

  db.run(`
    INSERT INTO shared_conversations (id, conversation_id, share_token)
    VALUES (?, ?, ?)
  `, [id, conversationId, shareToken]);
  saveDatabase();

  const shared = getOne('SELECT * FROM shared_conversations WHERE id = ?', [id]);
  res.status(201).json({ shareUrl: `/share/${shareToken}`, shared });
});

app.get('/api/share/:token', (req, res) => {
  const shared = getOne('SELECT * FROM shared_conversations WHERE share_token = ?', [req.params.token]);
  if (!shared) {
    return res.status(404).json({ error: 'Shared conversation not found' });
  }

  const conversation = getOne('SELECT * FROM conversations WHERE id = ?', [shared.conversation_id]);
  const messages = getAll('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC',
    [shared.conversation_id]);

  res.json({ conversation, messages });
});

// Initialize database and start server
async function startServer() {
  await initializeDatabase();

  app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);

module.exports = app;
