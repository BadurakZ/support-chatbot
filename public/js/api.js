import { CONFIG } from './config.js';

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'unknown' } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function getErrorMessage(data, status) {
  if (data && typeof data.detail === 'string') {
    return data.detail;
  }
  if (data && Array.isArray(data.detail) && data.detail.length > 0) {
    let message = data.detail[0].msg || 'Проверьте правильность полей.';
    if (message.startsWith('Value error, ')) {
      message = message.slice('Value error, '.length);
    }
    return message;
  }
  return `Ошибка сервера (код ${status}).`;
}

async function request(url, { method = 'GET', body = null, token = null, timeout = 10000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  const headers = {};

  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    let response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body !== null ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch (error) {
      if (error && error.name === 'AbortError') {
        throw new ApiError(
          'Сервер слишком долго не отвечает. Попробуйте ещё раз чуть позже.',
          { code: 'timeout' },
        );
      }
      throw new ApiError(
        'Не удалось соединиться с сервером. Проверьте подключение и попробуйте снова.',
        { code: 'network' },
      );
    }

    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    if (!response.ok) {
      throw new ApiError(getErrorMessage(data, response.status), {
        status: response.status,
        code: data && typeof data.code === 'string' ? data.code : 'http_error',
      });
    }

    if (!data || typeof data !== 'object') {
      throw new ApiError('Сервер вернул ответ в неожиданном формате.', {
        code: 'invalid_response',
      });
    }

    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function registerUser(payload) {
  return request(CONFIG.API.REGISTER, {
    method: 'POST',
    body: payload,
    timeout: CONFIG.API.API_TIMEOUT_MS,
  });
}

export async function loginUser(payload) {
  return request(CONFIG.API.LOGIN, {
    method: 'POST',
    body: payload,
    timeout: CONFIG.API.API_TIMEOUT_MS,
  });
}

export async function getMe(token) {
  return request(CONFIG.API.ME, {
    token,
    timeout: CONFIG.API.API_TIMEOUT_MS,
  });
}

export async function createSession(token) {
  return request(CONFIG.API.SESSION, {
    method: 'POST',
    token,
    timeout: CONFIG.API.API_TIMEOUT_MS,
  });
}

export async function getHistory(token, sessionId) {
  return request(`${CONFIG.API.HISTORY}/${sessionId}`, {
    token,
    timeout: CONFIG.API.API_TIMEOUT_MS,
  });
}

export async function sendChatMessage(token, sessionId, text) {
  const data = await request(CONFIG.API.MESSAGE, {
    method: 'POST',
    token,
    body: { session_id: Number(sessionId), text },
    timeout: CONFIG.API.CHAT_TIMEOUT_MS,
  });

  if (!data.bot_message || typeof data.bot_message.text !== 'string') {
    throw new ApiError('Сервер вернул пустой ответ. Попробуйте ещё раз.', {
      code: 'invalid_response',
    });
  }

  return {
    reply: data.bot_message.text,
    botMessage: data.bot_message,
    userMessage: data.user_message,
    intent: typeof data.intent === 'string' ? data.intent : 'unknown',
    suggestions: Array.isArray(data.suggestions)
      ? data.suggestions.filter((item) => typeof item === 'string' && item.trim().length > 0)
      : [],
  };
}
