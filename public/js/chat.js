import {
  CONFIG,
  WELCOME_TEXT,
  WELCOME_SUGGESTIONS,
  FALLBACK_TOPICS,
} from './config.js';
import { createId, wait } from './utils.js';
import * as storage from './storage.js';
import * as api from './api.js';
import * as ui from './ui.js';

function createWelcomeMessage() {
  return {
    id: createId(),
    sender: 'bot',
    text: WELCOME_TEXT,
    time: new Date().toISOString(),
    suggestions: [...WELCOME_SUGGESTIONS],
    error: false,
    retryText: '',
  };
}

function messageFromServer(message) {
  return {
    id: `server-${message.id}`,
    sender: message.sender,
    text: message.text,
    time: message.created_at,
    suggestions: [],
    error: false,
    retryText: '',
  };
}

export class ChatController {
  constructor() {
    this.messages = [];
    this.isLocked = false;
    this.theme = 'light';
    this.authMode = 'login';
    this.authLoading = false;
    this.token = null;
    this.user = null;
    this.sessionId = null;
  }

  async init() {
    this.initTheme();
    this.bindEvents();
    ui.setAuthMode(this.authMode);
    ui.renderTopics(FALLBACK_TOPICS);
    ui.setUser(null);
    ui.showAuthScreen();

    this.token = storage.loadToken();
    this.user = storage.loadUser();

    if (!this.token || !this.user) {
      ui.focusAuthInput();
      return;
    }

    try {
      const user = await api.getMe(this.token);
      this.user = user;
      storage.saveUser(user);
      ui.setUser(user);
      await this.restoreSession();
    } catch (error) {
      this.clearAuthStorage();
      ui.setUser(null);
      ui.showAuthScreen();
      const message = error instanceof api.ApiError && error.status === 401
        ? 'Сессия истекла. Войдите снова.'
        : 'Не удалось подключиться к серверу. Войдите снова.';
      ui.setAuthError(message);
    }
  }

  initTheme() {
    const saved = storage.loadTheme();
    const prefersDark = Boolean(
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches,
    );
    this.theme = saved || (prefersDark ? 'dark' : 'light');
    ui.applyTheme(this.theme);
  }

  toggleTheme() {
    this.theme = this.theme === 'dark' ? 'light' : 'dark';
    ui.applyTheme(this.theme);
    storage.saveTheme(this.theme);
  }

  bindEvents() {
    ui.els.form.addEventListener('submit', (event) => {
      event.preventDefault();
      this.handleSubmit();
    });

    ui.els.input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        this.handleSubmit();
      }
    });

    ui.els.input.addEventListener('input', () => {
      ui.setValidationError('');
      ui.updateComposerState();
    });

    ui.els.clearBtn.addEventListener('click', () => this.clearChat());
    ui.els.themeBtn.addEventListener('click', () => this.toggleTheme());
    ui.els.logoutBtn.addEventListener('click', () => this.logout());
    ui.els.messages.addEventListener('click', (event) => this.handleMessagesClick(event));
    ui.els.topicsList.addEventListener('click', (event) => this.handleTopicsClick(event));

    ui.els.authForm.addEventListener('submit', (event) => this.handleAuthSubmit(event));
    ui.els.tabLogin.addEventListener('click', () => this.switchAuthMode('login'));
    ui.els.tabRegister.addEventListener('click', () => this.switchAuthMode('register'));
    [ui.els.authName, ui.els.authEmail, ui.els.authPassword].forEach((input) => {
      input.addEventListener('input', () => ui.setAuthError(''));
    });
  }

  switchAuthMode(mode) {
    if (this.authLoading) {
      return;
    }
    this.authMode = mode;
    ui.setAuthMode(mode);
    ui.focusAuthInput();
  }

  validateAuthForm() {
    const name = ui.els.authName.value.trim();
    const email = ui.els.authEmail.value.trim();
    const password = ui.els.authPassword.value;

    if (this.authMode === 'register' && name.length < 2) {
      return { message: 'Введите имя: минимум 2 символа.', element: ui.els.authName };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { message: 'Введите корректный email.', element: ui.els.authEmail };
    }
    if (this.authMode === 'register' && password.length < 6) {
      return { message: 'Пароль должен содержать минимум 6 символов.', element: ui.els.authPassword };
    }
    if (!password) {
      return { message: 'Введите пароль.', element: ui.els.authPassword };
    }
    return null;
  }

  async handleAuthSubmit(event) {
    event.preventDefault();
    if (this.authLoading) {
      return;
    }

    const problem = this.validateAuthForm();
    if (problem) {
      ui.setAuthError(problem.message);
      problem.element.focus();
      return;
    }

    const name = ui.els.authName.value.trim();
    const email = ui.els.authEmail.value.trim().toLowerCase();
    const password = ui.els.authPassword.value;

    this.authLoading = true;
    ui.setAuthLoading(true);

    try {
      if (this.authMode === 'register') {
        await api.registerUser({ name, email, password });
      }
      const data = await api.loginUser({ email, password });
      this.token = data.access_token;
      this.user = data.user;
      storage.saveToken(this.token);
      storage.saveUser(this.user);
      await this.startNewSession();
      ui.clearAuthForm();
      ui.focusInput();
      ui.showToast(`Вы вошли как ${this.user.name}`);
    } catch (error) {
      const message = error instanceof api.ApiError
        ? error.message
        : 'Не удалось выполнить вход. Попробуйте ещё раз.';
      ui.setAuthError(message);
    } finally {
      this.authLoading = false;
      ui.setAuthLoading(false);
    }
  }

  async restoreSession() {
    const saved = storage.loadSessionId();
    if (Number.isInteger(saved) && saved > 0) {
      try {
        const history = await api.getHistory(this.token, saved);
        this.sessionId = saved;
        const serverMessages = history.messages.map(messageFromServer);
        this.messages = [createWelcomeMessage(), ...serverMessages];
        ui.showChatScreen();
        ui.setLocked(false);
        ui.renderHistory(this.messages);
        storage.saveHistory(this.messages);
        return;
      } catch (error) {
        const notFound = error instanceof api.ApiError
          && (error.status === 404 || error.status === 422);
        if (!notFound) {
          throw error;
        }
        storage.removeSessionId();
      }
    }
    await this.startNewSession();
  }

  async startNewSession() {
    const session = await api.createSession(this.token);
    this.sessionId = session.id;
    storage.saveSessionId(session.id);
    this.messages = [createWelcomeMessage()];
    ui.setUser(this.user);
    ui.showChatScreen();
    ui.setLocked(false);
    ui.renderHistory(this.messages);
    storage.saveHistory(this.messages);
  }

  clearAuthStorage() {
    this.token = null;
    this.user = null;
    this.sessionId = null;
    storage.removeToken();
    storage.removeUser();
    storage.removeSessionId();
    storage.clearHistory();
  }

  logout() {
    if (this.isLocked) {
      return;
    }
    this.clearAuthStorage();
    this.messages = [];
    this.authMode = 'login';
    ui.clearAuthForm();
    ui.setAuthMode('login');
    ui.setUser(null);
    ui.showAuthScreen();
    ui.setLocked(false);
    ui.focusAuthInput();
  }

  handleMessagesClick(event) {
    const suggestion = event.target.closest('.js-suggestion');
    if (suggestion) {
      if (this.isLocked) {
        return;
      }
      const text = suggestion.dataset.suggestion || '';
      if (text) {
        this.sendMessage(text);
      }
      return;
    }

    const retry = event.target.closest('.js-retry');
    if (retry) {
      if (this.isLocked) {
        return;
      }
      const messageNode = retry.closest('.message');
      const errorMessage = this.messages.find((item) => item.id === messageNode?.dataset.id);
      const text = retry.dataset.retryText || errorMessage?.retryText || '';
      if (text) {
        this.retryReply(text, errorMessage || null);
      }
    }
  }

  handleTopicsClick(event) {
    const topic = event.target.closest('.js-topic');
    if (!topic || this.isLocked || !this.token) {
      return;
    }
    const question = topic.dataset.question || '';
    if (question) {
      this.sendMessage(question);
    }
  }

  handleSubmit() {
    if (this.isLocked) {
      return;
    }
    const rawValue = ui.els.input.value;
    const text = rawValue.trim();

    if (!text) {
      ui.setValidationError('Введите сообщение, прежде чем отправить его.');
      ui.focusInput();
      return;
    }

    if (text.length > CONFIG.MAX_MESSAGE_LENGTH) {
      ui.setValidationError(
        `Сообщение длиннее ${CONFIG.MAX_MESSAGE_LENGTH} символов. Сократите текст.`,
      );
      return;
    }

    ui.setValidationError('');
    ui.clearInput();
    this.sendMessage(text);
  }

  async sendMessage(text) {
    if (this.isLocked || !this.token || !this.sessionId) {
      return;
    }
    const cleanText = String(text || '').trim();
    if (!cleanText || cleanText.length > CONFIG.MAX_MESSAGE_LENGTH) {
      return;
    }

    this.appendMessage({
      id: createId(),
      sender: 'user',
      text: cleanText,
      time: new Date().toISOString(),
      suggestions: [],
      error: false,
      retryText: '',
    });

    await this.requestReply(cleanText);
  }

  async retryReply(text, errorMessage) {
    if (this.isLocked) {
      return;
    }
    if (errorMessage) {
      this.removeMessage(errorMessage);
    }
    await this.requestReply(text);
  }

  async requestReply(text) {
    this.setLocked(true);
    ui.showTyping();
    const startedAt = performance.now();

    try {
      let data;
      try {
        data = await api.sendChatMessage(this.token, this.sessionId, text);
      } catch (error) {
        if (error instanceof api.ApiError && error.status === 404) {
          const session = await api.createSession(this.token);
          this.sessionId = session.id;
          storage.saveSessionId(session.id);
          data = await api.sendChatMessage(this.token, this.sessionId, text);
        } else {
          throw error;
        }
      }

      const elapsed = performance.now() - startedAt;
      if (elapsed < CONFIG.MIN_TYPING_MS) {
        await wait(CONFIG.MIN_TYPING_MS - elapsed);
      }

      ui.hideTyping();
      this.appendMessage({
        id: `server-${data.botMessage.id}`,
        sender: 'bot',
        text: data.reply,
        time: data.botMessage.created_at || new Date().toISOString(),
        suggestions: data.suggestions.slice(0, CONFIG.MAX_SUGGESTIONS),
        error: false,
        retryText: '',
      });
    } catch (error) {
      ui.hideTyping();
      if (error instanceof api.ApiError && error.status === 401) {
        this.clearAuthStorage();
        this.authMode = 'login';
        ui.setUser(null);
        ui.showAuthScreen();
        ui.setAuthMode('login');
        ui.setAuthError('Сессия истекла. Войдите снова.');
        return;
      }
      const messageText = error instanceof api.ApiError
        ? error.message
        : 'Что-то пошло не так. Попробуйте повторить запрос.';
      this.appendMessage({
        id: createId(),
        sender: 'bot',
        text: messageText,
        time: new Date().toISOString(),
        suggestions: [],
        error: true,
        retryText: text,
      });
    } finally {
      ui.hideTyping();
      this.setLocked(false);
      ui.focusInput();
    }
  }

  setLocked(value) {
    this.isLocked = Boolean(value);
    ui.setLocked(this.isLocked);
  }

  appendMessage(message) {
    this.messages.push(message);
    const overflow = this.messages.length > CONFIG.MAX_HISTORY_LENGTH;
    if (overflow) {
      this.messages = this.messages.slice(-CONFIG.MAX_HISTORY_LENGTH);
      ui.renderHistory(this.messages);
    } else {
      ui.appendMessage(message);
    }
    this.persist();
  }

  removeMessage(message) {
    this.messages = this.messages.filter((item) => item.id !== message.id);
    ui.removeMessage(message.id);
    this.persist();
  }

  persist() {
    storage.saveHistory(this.messages);
  }

  async clearChat() {
    if (this.isLocked || !this.token) {
      return;
    }
    ui.els.clearBtn.disabled = true;
    try {
      const session = await api.createSession(this.token);
      this.sessionId = session.id;
      storage.saveSessionId(session.id);
      this.messages = [createWelcomeMessage()];
      ui.setValidationError('');
      ui.renderHistory(this.messages);
      this.persist();
      ui.showToast('Диалог очищен');
      ui.focusInput();
    } catch (error) {
      if (error instanceof api.ApiError && error.status === 401) {
        this.clearAuthStorage();
        this.authMode = 'login';
        ui.setUser(null);
        ui.showAuthScreen();
        ui.setAuthMode('login');
        ui.setAuthError('Сессия истекла. Войдите снова.');
        return;
      }
      ui.showToast('Не удалось очистить чат. Попробуйте ещё раз.');
    } finally {
      this.setLocked(this.isLocked);
    }
  }
}
