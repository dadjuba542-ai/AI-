import sqlite3
import uuid
from datetime import datetime
from config import Config

def get_db_connection():
    conn = sqlite3.connect(Config.DATABASE_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT UNIQUE NOT NULL,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            is_admin INTEGER DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # 兼容旧表：添加 is_admin 列
    try:
        cursor.execute('ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0')
    except sqlite3.OperationalError:
        pass

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS chat_history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id TEXT NOT NULL,
            query_type TEXT NOT NULL,
            user_message TEXT NOT NULL,
            bot_response TEXT,
            coze_message_id TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(user_id)
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS news (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            summary TEXT DEFAULT '',
            content TEXT DEFAULT '',
            image_url TEXT DEFAULT '',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS agent_configs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            agent_id TEXT UNIQUE NOT NULL,
            name TEXT NOT NULL,
            type TEXT NOT NULL,
            description TEXT DEFAULT '',
            prompt TEXT DEFAULT '',
            avatar_url TEXT DEFAULT '',
            color TEXT DEFAULT '#4F46E5',
            bot_id TEXT DEFAULT '',
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT DEFAULT ''
        )
    ''')

    conn.commit()

    default_agents = [
        ('aura', '产品资料查询', '产品咨询', '快速获取产品详情', '我想咨询一下产品资料', '', '#4F46E5', Config.BOT_MAPPING.get('产品咨询', '')),
        ('coder', '产品使用答疑', '使用答疑', '解决使用中的困惑', '我在产品使用中遇到了问题，帮我看看', '', '#3B82F6', Config.BOT_MAPPING.get('使用答疑', '')),
        ('translator', '个人IP打造', '朋友圈帮写', '建立个人影响力', '我想打造个人IP，帮我想想', '', '#059669', Config.BOT_MAPPING.get('朋友圈帮写', '')),
        ('creative', '疑难问题解答', '口播文案帮写', '深度剖析核心难题', '我有一个疑难问题需要解答', '', '#EA580C', Config.BOT_MAPPING.get('口播文案帮写', '')),
    ]
    for agent in default_agents:
        cursor.execute('''
            INSERT OR IGNORE INTO agent_configs (agent_id, name, type, description, prompt, avatar_url, color, bot_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ''', agent)

    conn.commit()
    conn.close()

# ===== Settings =====
def get_setting(key, default=''):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT value FROM settings WHERE key = ?', (key,))
    row = cursor.fetchone()
    conn.close()
    return row['value'] if row else default

def set_setting(key, value):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        INSERT INTO settings (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
    ''', (key, value))
    conn.commit()
    conn.close()

# ===== News =====
def create_news(title, summary='', content='', image_url=''):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'INSERT INTO news (title, summary, content, image_url) VALUES (?, ?, ?, ?)',
        (title, summary, content, image_url)
    )
    conn.commit()
    id = cursor.lastrowid
    conn.close()
    return id

def get_all_news():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM news ORDER BY created_at DESC')
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def get_news_by_id(id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM news WHERE id = ?', (id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def update_news(id, title, summary, content, image_url):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'UPDATE news SET title=?, summary=?, content=?, image_url=? WHERE id=?',
        (title, summary, content, image_url, id)
    )
    conn.commit()
    conn.close()

def delete_news(id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('DELETE FROM news WHERE id = ?', (id,))
    conn.commit()
    conn.close()

# ===== Agent Configs =====
def get_all_agent_configs():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM agent_configs')
    rows = cursor.fetchall()
    conn.close()
    return [dict(r) for r in rows]

def get_agent_config(agent_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM agent_configs WHERE agent_id = ?', (agent_id,))
    row = cursor.fetchone()
    conn.close()
    return dict(row) if row else None

def update_agent_config(agent_id, name, description, prompt, avatar_url, color, bot_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('''
        UPDATE agent_configs SET name=?, description=?, prompt=?, avatar_url=?, color=?, bot_id=?, updated_at=CURRENT_TIMESTAMP
        WHERE agent_id=?
    ''', (name, description, prompt, avatar_url, color, bot_id, agent_id))
    conn.commit()
    conn.close()

# ===== Existing User & Chat functions =====
def create_user(username, password_hash):
    conn = get_db_connection()
    cursor = conn.cursor()
    user_id = str(uuid.uuid4())
    is_admin = 1 if username == Config.ADMIN_USERNAME else 0
    try:
        cursor.execute(
            'INSERT INTO users (user_id, username, password_hash, is_admin) VALUES (?, ?, ?, ?)',
            (user_id, username, password_hash, is_admin)
        )
        conn.commit()
        conn.close()
        return user_id
    except sqlite3.IntegrityError:
        conn.close()
        return None

def get_user_by_username(username):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM users WHERE username = ?', (username,))
    user = cursor.fetchone()
    conn.close()
    return dict(user) if user else None

def get_user_by_id(user_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute('SELECT * FROM users WHERE user_id = ?', (user_id,))
    user = cursor.fetchone()
    conn.close()
    return dict(user) if user else None

def save_chat_history(user_id, query_type, user_message, bot_response=None, coze_message_id=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'INSERT INTO chat_history (user_id, query_type, user_message, bot_response, coze_message_id) VALUES (?, ?, ?, ?, ?)',
        (user_id, query_type, user_message, bot_response, coze_message_id)
    )
    conn.commit()
    history_id = cursor.lastrowid
    conn.close()
    return history_id

def get_chat_history(user_id, query_type=None):
    conn = get_db_connection()
    cursor = conn.cursor()
    if query_type:
        cursor.execute(
            'SELECT * FROM chat_history WHERE user_id = ? AND query_type = ? ORDER BY created_at DESC',
            (user_id, query_type)
        )
    else:
        cursor.execute(
            'SELECT * FROM chat_history WHERE user_id = ? ORDER BY created_at DESC',
            (user_id,)
        )
    history = cursor.fetchall()
    conn.close()
    return [dict(row) for row in history]

def get_chat_history_by_id(history_id, user_id):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        'SELECT * FROM chat_history WHERE id = ? AND user_id = ?',
        (history_id, user_id)
    )
    history = cursor.fetchone()
    conn.close()
    return dict(history) if history else None
