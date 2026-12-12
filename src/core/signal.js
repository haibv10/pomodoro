export function createSignal() {
  const listeners = new Set();
  return {
    subscribe(listener) {
      listeners.add(listener);
    },
    emit() {
      listeners.forEach((listener) => listener());
    },
  };
}
