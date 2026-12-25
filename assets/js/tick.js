// Browsers slow down timers in background tabs. A worker is not slowed, so the end bell rings on time.
setInterval(() => postMessage(0), 500);
