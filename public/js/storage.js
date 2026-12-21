import { CONFIG } from './config.js';

export function loadHistory() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.HISTORY);
    if (!raw) {
      return [];
    }
    const messages = JSON.parse(raw);
    if (!Array.isArray(messages)) {
      return [];
    }
    return messages.slice(-CONFIG.MAX_HISTORY_LENGTH);
  } catch (error) {
    return [];
  }
}

export function saveHistory(messages) {
  try {
    const lastMessages = messages.slice(-CONFIG.MAX_HISTORY_LENGTH);
    localStorage.setItem(CONFIG.STORAGE_KEYS.HISTORY, JSON.stringify(lastMessages));
  } catch (error) {
    return;
  }
}

export function clearHistory() {
  try {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.HISTORY);
  } catch (error) {
    return;
  }
}

export function loadTheme() {
  try {
    const theme = localStorage.getItem(CONFIG.STORAGE_KEYS.THEME);
    return theme === 'dark' || theme === 'light' ? theme : null;
  } catch (error) {
    return null;
  }
}

export function saveTheme(theme) {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEYS.THEME, theme);
  } catch (error) {
    return;
  }
}

export function loadToken() {
  try {
    return localStorage.getItem(CONFIG.STORAGE_KEYS.TOKEN);
  } catch (error) {
    return null;
  }
}

export function saveToken(token) {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEYS.TOKEN, token);
  } catch (error) {
    return;
  }
}

export function removeToken() {
  try {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.TOKEN);
  } catch (error) {
    return;
  }
}

export function loadUser() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.USER);
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    return null;
  }
}

export function saveUser(user) {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEYS.USER, JSON.stringify(user));
  } catch (error) {
    return;
  }
}

export function removeUser() {
  try {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.USER);
  } catch (error) {
    return;
  }
}

export function loadSessionId() {
  try {
    const raw = localStorage.getItem(CONFIG.STORAGE_KEYS.SESSION);
    return raw ? Number(raw) : null;
  } catch (error) {
    return null;
  }
}

export function saveSessionId(sessionId) {
  try {
    localStorage.setItem(CONFIG.STORAGE_KEYS.SESSION, String(sessionId));
  } catch (error) {
    return;
  }
}

export function removeSessionId() {
  try {
    localStorage.removeItem(CONFIG.STORAGE_KEYS.SESSION);
  } catch (error) {
    return;
  }
}
