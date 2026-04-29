from flask import Blueprint, request, jsonify
from models import get_chat_history, get_chat_history_by_id

history_bp = Blueprint('history', __name__)

@history_bp.route('', methods=['GET'])
def get_history():
    query_type = request.args.get('query_type')
    history = get_chat_history('anonymous', query_type)
    return jsonify({'history': history})

@history_bp.route('/<int:history_id>', methods=['GET'])
def get_history_detail(history_id):
    history = get_chat_history_by_id(history_id, 'anonymous')
    if not history:
        return jsonify({'error': 'Not found'}), 404
    return jsonify(history)
