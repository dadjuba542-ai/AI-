import os
from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS
from config import Config
from models import init_db
from routes.auth import auth_bp
from routes.chat import chat_bp
from routes.history import history_bp
from routes.news import news_bp
from routes.admin import admin_bp

app = Flask(__name__, static_folder='static', static_url_path='')
CORS(app)
app.config.from_object(Config)

os.makedirs(os.path.join(app.root_path, 'static', 'uploads'), exist_ok=True)

init_db()

app.register_blueprint(auth_bp, url_prefix='/api/auth')
app.register_blueprint(chat_bp, url_prefix='/api/chat')
app.register_blueprint(history_bp, url_prefix='/api/history')
app.register_blueprint(news_bp, url_prefix='/api/news')
app.register_blueprint(admin_bp, url_prefix='/api/admin')

@app.route('/')
def index():
    return send_from_directory('static', 'index.html')

@app.route('/api/user/profile')
def user_profile():
    from routes.auth import token_required
    from flask import request

    token = request.headers.get('Authorization')
    if not token:
        return jsonify({'error': 'Token is missing'}), 401

    try:
        import jwt
        if token.startswith('Bearer '):
            token = token[7:]
        data = jwt.decode(token, Config.SECRET_KEY, algorithms=['HS256'])
        from models import get_user_by_id
        user = get_user_by_id(data['user_id'])
        if not user:
            return jsonify({'error': 'User not found'}), 401
        return jsonify({
            'user_id': user['user_id'],
            'username': user['username'],
            'is_admin': user.get('is_admin', 0),
            'created_at': user['created_at']
        })
    except jwt.ExpiredSignatureError:
        return jsonify({'error': 'Token has expired'}), 401
    except jwt.InvalidTokenError:
        return jsonify({'error': 'Invalid token'}), 401

if __name__ == '__main__':
    app.run(debug=False, host='0.0.0.0', port=5001)
