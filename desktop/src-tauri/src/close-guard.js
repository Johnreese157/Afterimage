(() => {
  const started = performance.now();
  const expired = () => performance.now() - started >= 5000 || (typeof nativeCloseDeadline !== 'undefined' && Date.now() >= nativeCloseDeadline);
  if (expired()) return 0;
  // Protocol v3: 0 = busy/unready, 1 = permitted, 2 = cancelled,
  // 3 = an in-app confirmation owns this exact native request.
  // Never offer "discard" while a storage or replacement operation is pending.
  const state = globalThis.LAB?.shell?.departure?.() || globalThis.OpticsLab?.departure?.();
  if (!state || !state.ready || state.busy) return 0;
  const event = new Event('beforeunload', {cancelable: true});
  window.dispatchEvent(event);
  // A delayed unload listener must not open a stale confirmation after the
  // host has cancelled its five-second request. Time in the user's own
  // confirmation is deliberately excluded from this pre-prompt deadline.
  if (expired()) return 0;
  if (!event.defaultPrevented) return 1;
  if (!globalThis.AfterimagePreferences?.confirmDeparture) return 0;
  const answer = globalThis.AfterimagePreferences.confirmDeparture('close').then(confirmed => {
    if (!confirmed) return 2;
    const latest = globalThis.LAB?.shell?.departure?.() || globalThis.OpticsLab?.departure?.();
    return latest?.ready && !latest.busy ? 1 : 0;
  }, () => 2);
  // ExecuteScript's native callback does not await a JavaScript Promise.
  // Complete asynchronously with the same epoch/serial instead.
  if (typeof nativeCloseTicket === 'undefined') return answer;
  window.dispatchEvent(new CustomEvent('afterimage-close-confirmation',{detail:{...nativeCloseTicket,waiting:true}}));
  answer.then(reply => window.dispatchEvent(new CustomEvent('afterimage-close-response',{detail:{...nativeCloseTicket,reply}})));
  return 3;
})()
