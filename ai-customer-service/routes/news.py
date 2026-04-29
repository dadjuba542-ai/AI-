from flask import Blueprint, request, jsonify
from models import create_news, get_all_news, get_news_by_id, update_news, delete_news
from routes.auth import admin_required

news_bp = Blueprint('news', __name__)

@news_bp.route('', methods=['GET'])
def list_news():
    news = get_all_news()
    return jsonify({'news': news})

@news_bp.route('', methods=['POST'])
@admin_required
def add_news(current_user):
    data = request.get_json()
    title = data.get('title', '').strip()
    if not title:
        return jsonify({'error': 'Title is required'}), 400
    id = create_news(title, data.get('summary', ''), data.get('content', ''), data.get('image_url', ''))
    return jsonify({'id': id, 'message': 'News created'}), 201

@news_bp.route('/<int:news_id>', methods=['GET'])
def get_news(news_id):
    item = get_news_by_id(news_id)
    if not item:
        return jsonify({'error': 'Not found'}), 404
    return jsonify(item)

@news_bp.route('/<int:news_id>', methods=['PUT'])
@admin_required
def edit_news(current_user, news_id):
    data = request.get_json()
    title = data.get('title', '').strip()
    if not title:
        return jsonify({'error': 'Title is required'}), 400
    update_news(news_id, title, data.get('summary', ''), data.get('content', ''), data.get('image_url', ''))
    return jsonify({'message': 'News updated'})

@news_bp.route('/<int:news_id>', methods=['DELETE'])
@admin_required
def remove_news(current_user, news_id):
    delete_news(news_id)
    return jsonify({'message': 'News deleted'})
