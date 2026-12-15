import('./app.js').catch((err) => {
  console.error('Failed to start application:', err);
  process.exit(1);
});
