import requests
from flask import Blueprint, request, jsonify
from config import Config
from models import save_chat_history, get_setting

chat_bp = Blueprint('chat', __name__)

@chat_bp.route('/send', methods=['POST'])
def send_to_coze():
    data = request.get_json()
    message = data.get('message')
    query_type = data.get('query_type', '其他')

    if not message:
        return jsonify({'error': 'Message is required'}), 400

    user_id = 'anonymous'
    api_key = get_setting('coze_api_key', Config.COZE_API_KEY)
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    bot_id = Config.BOT_MAPPING.get(query_type, Config.DEFAULT_BOT_ID)
    payload = {
        "bot_id": bot_id,
        "user": user_id,
        "query": message,
        "stream": False
    }

    try:
        response = requests.post(Config.COZE_API_URL, headers=headers, json=payload, timeout=120)
        response.raise_for_status()
        coze_response = response.json()

        if coze_response.get('code') == 0:
            messages = coze_response.get('messages', [])
            bot_response = ''
            for msg in messages:
                if msg.get('type') == 'answer':
                    bot_response = msg.get('content', '')
                    break
            if not bot_response:
                bot_response = '抱歉，我现在无法回答您的问题。'
            coze_message_id = coze_response.get('conversation_id', '')
        else:
            bot_response = f"Coze API错误: {coze_response.get('msg', '未知错误')}"
            coze_message_id = None

        history_id = save_chat_history(
            user_id=user_id,
            query_type=query_type,
            user_message=message,
            bot_response=bot_response,
            coze_message_id=coze_message_id
        )

        return jsonify({
            'message': 'Message sent successfully',
            'bot_response': bot_response,
            'history_id': history_id,
            'coze_message_id': coze_message_id
        })
    except requests.exceptions.Timeout:
        return jsonify({'error': '请求超时，请稍后重试'}), 504
    except requests.exceptions.RequestException as e:
        return jsonify({'error': f'网络错误: {str(e)}'}), 502
