/**
 * middleware/logger.js
 * Production-level structured request logging
 */

const logger = (req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    const log = {
      timestamp: new Date().toISOString(),
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${duration}ms`,
      ip: req.ip,
      userAgent: req.get('user-agent')
    };
    
    // In production, you'd send this to an ELK stack or similar
    console.log(`[ACCESS] ${log.method} ${log.url} ${log.status} - ${log.duration}`);
  });
  
  next();
};

module.exports = logger;
