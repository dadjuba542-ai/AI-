import os
import uuid
from flask import Blueprint, request, jsonify, current_app
from models import get_all_agent_configs, get_agent_config, update_agent_config, get_setting, set_setting
from config import Config
from routes.auth import admin_required

admin_bp = Blueprint('admin', __name__)

ALLOWED_EXT = {'png', 'jpg', 'jpeg', 'gif', 'webp'}

@admin_bp.route('/agents', methods=['GET'])
@admin_required
def list_agents(current_user):
    agents = get_all_agent_configs()
    return jsonify({'agents': agents})

@admin_bp.route('/agents/<agent_id>', methods=['GET'])
@admin_required
def get_agent(current_user, agent_id):
    agent = get_agent_config(agent_id)
    if not agent:
        return jsonify({'error': 'Agent not found'}), 404
    return jsonify(agent)

@admin_bp.route('/agents/<agent_id>', methods=['PUT'])
@admin_required
def edit_agent(current_user, agent_id):
    data = request.get_json()
    update_agent_config(
        agent_id,
        data.get('name', ''),
        data.get('description', ''),
        data.get('prompt', ''),
        data.get('avatar_url', ''),
        data.get('color', '#4F46E5'),
        data.get('bot_id', ''),
    )
    return jsonify({'message': 'Agent updated'})

@admin_bp.route('/upload', methods=['POST'])
@admin_required
def upload_file(current_user):
    if 'file' not in request.files:
        return jsonify({'error': 'No file'}), 400
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No filename'}), 400

    ext = file.filename.rsplit('.', 1)[1].lower() if '.' in file.filename else 'jpg'
    if ext not in ALLOWED_EXT:
        return jsonify({'error': 'File type not allowed'}), 400

    filename = f"{uuid.uuid4().hex}.{ext}"
    upload_dir = os.path.join(current_app.root_path, 'static', 'uploads')
    os.makedirs(upload_dir, exist_ok=True)
    file.save(os.path.join(upload_dir, filename))
    return jsonify({'url': f'/uploads/{filename}'})

@admin_bp.route('/settings/coze-api-key', methods=['GET', 'PUT'])
@admin_required
def coze_api_key(current_user):
    if request.method == 'PUT':
        data = request.get_json()
        key = data.get('api_key', '').strip()
        if not key:
            return jsonify({'error': 'API Key is required'}), 400
        set_setting('coze_api_key', key)
        return jsonify({'message': 'API Key updated'})
    current_key = get_setting('coze_api_key', '')
    masked = current_key[:8] + '****' + current_key[-4:] if len(current_key) > 12 else ''
    return jsonify({'api_key': current_key, 'masked': masked or '未设置'})
