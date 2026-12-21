export function createId() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function formatTime(isoString) {
  if (!isoString) {
    return '';
  }
  const hasZone = /Z|[+-]\d{2}:\d{2}$/.test(isoString);
  const date = new Date(hasZone ? isoString : `${isoString}Z`);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}

export function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
