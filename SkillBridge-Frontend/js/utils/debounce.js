/** Delays `fn` until `wait` ms passed without a new call. The returned function has .cancel(). */
export function debounce(fn, wait = 350) {
  let timer = null;
  const wrapped = (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
  wrapped.cancel = () => clearTimeout(timer);
  return wrapped;
}
