import { CONFIG } from './config.js';
import { formatTime } from './utils.js';

export const els = {
  html: document.documentElement,
  messages: document.getElementById('messages'),
  form: document.getElementById('message-form'),
  input: document.getElementById('message-input'),
  sendBtn: document.getElementById('send-btn'),
  clearBtn: document.getElementById('clear-chat'),
  themeBtn: document.getElementById('theme-toggle'),
  counter: document.getElementById('char-counter'),
  error: document.getElementById('input-error'),
  field: document.getElementById('composer-field'),
  topicsList: document.getElementById('topics-list'),
  toast: document.getElementById('toast'),
  authScreen: document.getElementById('auth-screen'),
  authForm: document.getElementById('auth-form'),
  authTitle: document.getElementById('auth-title'),
  authText: document.getElementById('auth-text'),
  tabLogin: document.getElementById('tab-login'),
  tabRegister: document.getElementById('tab-register'),
  authNameField: document.getElementById('auth-name-field'),
  authName: document.getElementById('auth-name'),
  authEmail: document.getElementById('auth-email'),
  authPassword: document.getElementById('auth-password'),
  authError: document.getElementById('auth-error'),
  authSubmit: document.getElementById('auth-submit'),
  accountBlock: document.getElementById('sidebar-account'),
  accountName: document.getElementById('account-name'),
  accountEmail: document.getElementById('account-email'),
  logoutBtn: document.getElementById('logout-btn'),
  composer: document.getElementById('chat-composer'),
};

let locked = false;
let authorized = false;
let typingElement = null;
let toastTimer = null;

export function applyTheme(theme) {
  const isDark = theme === 'dark';
  els.html.dataset.theme = theme;
  els.themeBtn.setAttribute('aria-label', isDark ? 'Включить светлую тему' : 'Включить тёмную тему');
  els.themeBtn.setAttribute('title', isDark ? 'Светлая тема' : 'Тёмная тема');
  els.themeBtn.setAttribute('aria-pressed', String(isDark));
}

export function scrollToBottom(behavior = 'smooth') {
  requestAnimationFrame(() => {
    const reduceMotion = window.matchMedia
      && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    els.messages.scrollTo({
      top: els.messages.scrollHeight,
      behavior: reduceMotion ? 'auto' : behavior,
    });
  });
}

function buildSuggestions(message) {
  if (message.sender !== 'bot' || message.error) {
    return null;
  }
  const suggestions = Array.isArray(message.suggestions)
    ? message.suggestions.slice(0, CONFIG.MAX_SUGGESTIONS)
    : [];
  if (suggestions.length === 0) {
    return null;
  }

  const list = document.createElement('div');
  list.className = 'message__suggestions';
  suggestions.forEach((text) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip js-suggestion';
    chip.dataset.suggestion = text;
    chip.textContent = text;
    list.append(chip);
  });
  return list;
}

function createMessageElement(message, showSuggestions = true) {
  const article = document.createElement('article');
  article.className = `message message--${message.sender}${message.error ? ' message--error' : ''}`;
  article.dataset.id = message.id;
  article.setAttribute(
    'aria-label',
    message.sender === 'user' ? 'Ваше сообщение' : 'Сообщение бота',
  );

  const content = document.createElement('div');
  content.className = 'message__content';

  const bubble = document.createElement('div');
  bubble.className = 'message__bubble';

  if (message.error) {
    const head = document.createElement('div');
    head.className = 'message__error-head';

    const mark = document.createElement('span');
    mark.className = 'message__error-mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '!';

    const title = document.createElement('span');
    title.textContent = 'Не удалось получить ответ';

    head.append(mark, title);

    const text = document.createElement('p');
    text.className = 'message__text';
    text.textContent = message.text;

    bubble.append(head, text);

    if (message.retryText) {
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'retry-btn js-retry';
      retry.dataset.retryText = message.retryText;
      retry.textContent = 'Повторить запрос';
      bubble.append(retry);
    }
  } else {
    const text = document.createElement('p');
    text.className = 'message__text';
    text.textContent = message.text;
    bubble.append(text);
  }

  content.append(bubble);

  if (showSuggestions) {
    const suggestions = buildSuggestions(message);
    if (suggestions) {
      content.append(suggestions);
    }
  }

  const meta = document.createElement('div');
  meta.className = 'message__meta';
  const time = document.createElement('time');
  time.dateTime = message.time;
  time.textContent = formatTime(message.time);
  meta.append(time);
  content.append(meta);

  article.append(content);
  return article;
}

export function renderHistory(messages) {
  hideTyping();
  els.messages.replaceChildren();
  const lastIndex = messages.length - 1;
  messages.forEach((message, index) => {
    els.messages.append(createMessageElement(message, index === lastIndex));
  });
  scrollToBottom('auto');
}

export function appendMessage(message) {
  els.messages.querySelectorAll('.message__suggestions').forEach((node) => node.remove());
  const element = createMessageElement(message, true);
  els.messages.append(element);
  scrollToBottom();
  return element;
}

export function removeMessage(id) {
  const node = els.messages.querySelector(`.message[data-id="${CSS.escape(id)}"]`);
  if (node) {
    node.remove();
  }
}

export function showTyping() {
  if (typingElement) {
    return;
  }
  typingElement = document.createElement('article');
  typingElement.className = 'message message--bot message--typing';
  typingElement.id = 'typing-indicator';
  typingElement.setAttribute('aria-label', 'Вольт печатает');
  typingElement.innerHTML = `
    <div class="message__content">
      <div class="message__bubble message__bubble--typing">
        <span class="typing-label">Вольт печатает</span>
        <span class="typing-dots" aria-hidden="true">
          <span></span><span></span><span></span>
        </span>
      </div>
    </div>`;
  els.messages.append(typingElement);
  scrollToBottom();
}

export function hideTyping() {
  if (typingElement) {
    typingElement.remove();
    typingElement = null;
  }
}

function autoResizeInput() {
  const maxHeight = 132;
  els.input.style.height = 'auto';
  const nextHeight = Math.min(els.input.scrollHeight, maxHeight);
  els.input.style.height = `${nextHeight}px`;
  els.input.style.overflowY = els.input.scrollHeight > maxHeight ? 'auto' : 'hidden';
}

export function updateComposerState() {
  const value = els.input.value;
  const length = value.length;
  const trimmedLength = value.trim().length;

  els.sendBtn.disabled = locked || trimmedLength === 0 || length > CONFIG.MAX_MESSAGE_LENGTH;
  els.counter.textContent = `${length} / ${CONFIG.MAX_MESSAGE_LENGTH}`;
  els.counter.classList.toggle(
    'composer__counter--warn',
    length >= CONFIG.MAX_MESSAGE_LENGTH * 0.8 && length <= CONFIG.MAX_MESSAGE_LENGTH,
  );
  els.counter.classList.toggle('composer__counter--limit', length > CONFIG.MAX_MESSAGE_LENGTH);
  autoResizeInput();
}

function updateTopicButtons() {
  els.topicsList.querySelectorAll('button').forEach((button) => {
    button.disabled = locked || !authorized;
  });
}

export function setLocked(value) {
  locked = Boolean(value);
  els.input.disabled = locked;
  els.clearBtn.disabled = locked || !authorized;
  els.logoutBtn.disabled = locked;
  els.messages.classList.toggle('is-locked', locked);
  els.form.classList.toggle('composer--locked', locked);
  els.input.placeholder = locked ? 'Вольт печатает...' : 'Напишите вопрос...';
  els.input.setAttribute('aria-busy', String(locked));
  updateTopicButtons();
  updateComposerState();
}

export function clearInput() {
  els.input.value = '';
  updateComposerState();
}

export function focusInput() {
  if (!locked && authorized) {
    els.input.focus({ preventScroll: true });
  }
}

export function setValidationError(message) {
  if (message) {
    els.error.textContent = message;
    els.error.hidden = false;
    els.field.classList.add('composer__field--invalid');
    els.input.setAttribute('aria-invalid', 'true');
  } else {
    els.error.textContent = '';
    els.error.hidden = true;
    els.field.classList.remove('composer__field--invalid');
    els.input.removeAttribute('aria-invalid');
  }
}

export function renderTopics(topics) {
  els.topicsList.replaceChildren();
  topics.forEach((topic, index) => {
    const item = document.createElement('li');
    item.className = 'topics__item';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'topic-btn js-topic';
    button.dataset.question = topic.question;

    const number = document.createElement('span');
    number.className = 'topic-btn__index';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = String(index + 1).padStart(2, '0');

    const label = document.createElement('span');
    label.className = 'topic-btn__label';
    label.textContent = topic.label;

    button.append(number, label);
    item.append(button);
    els.topicsList.append(item);
  });
  updateTopicButtons();
}

export function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('toast--visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.classList.remove('toast--visible');
  }, CONFIG.TOAST_MS);
}

export function showAuthScreen() {
  authorized = false;
  els.authScreen.hidden = false;
  els.messages.hidden = true;
  els.composer.hidden = true;
  els.clearBtn.disabled = true;
  updateTopicButtons();
}

export function showChatScreen() {
  authorized = true;
  els.authScreen.hidden = true;
  els.messages.hidden = false;
  els.composer.hidden = false;
  els.clearBtn.disabled = locked;
  updateTopicButtons();
}

export function setAuthMode(mode) {
  const isRegister = mode === 'register';
  els.authTitle.textContent = isRegister ? 'Регистрация' : 'Вход в поддержку';
  els.authText.textContent = isRegister
    ? 'Создайте аккаунт, чтобы история диалога сохранялась на сервере.'
    : 'Войдите в аккаунт, чтобы продолжить диалог и сохранить историю на сервере.';
  els.authNameField.hidden = !isRegister;
  els.authName.required = isRegister;
  els.authPassword.autocomplete = isRegister ? 'new-password' : 'current-password';
  els.authSubmit.dataset.label = isRegister ? 'Создать аккаунт' : 'Войти';
  els.authSubmit.textContent = els.authSubmit.dataset.label;
  els.tabLogin.classList.toggle('is-active', !isRegister);
  els.tabRegister.classList.toggle('is-active', isRegister);
  els.tabLogin.setAttribute('aria-selected', String(!isRegister));
  els.tabRegister.setAttribute('aria-selected', String(isRegister));
  setAuthError('');
}

export function setAuthError(message) {
  if (message) {
    els.authError.textContent = message;
    els.authError.hidden = false;
  } else {
    els.authError.textContent = '';
    els.authError.hidden = true;
  }
}

export function setAuthLoading(loading) {
  const busy = Boolean(loading);
  els.authName.disabled = busy;
  els.authEmail.disabled = busy;
  els.authPassword.disabled = busy;
  els.tabLogin.disabled = busy;
  els.tabRegister.disabled = busy;
  els.authSubmit.disabled = busy;
  els.authSubmit.textContent = busy ? 'Подождите...' : (els.authSubmit.dataset.label || 'Войти');
}

export function clearAuthForm() {
  els.authForm.reset();
  setAuthError('');
}

export function focusAuthInput() {
  const target = els.authNameField.hidden ? els.authEmail : els.authName;
  target.focus({ preventScroll: true });
}

export function setUser(user) {
  if (!user) {
    els.accountBlock.hidden = true;
    els.accountName.textContent = '';
    els.accountEmail.textContent = '';
    return;
  }
  els.accountBlock.hidden = false;
  els.accountName.textContent = user.name || '';
  els.accountEmail.textContent = user.email || '';
}
