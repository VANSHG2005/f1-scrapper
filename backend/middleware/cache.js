/**
 * middleware/cache.js
 * Simple production-level in-memory cache for API responses
 */

const cache = new Map();

const cacheMiddleware = (duration) => (req, res, next) => {
  const key = req.originalUrl || req.url;
  const cachedResponse = cache.get(key);

  if (cachedResponse && cachedResponse.expires > Date.now()) {
    return res.json(cachedResponse.data);
  }

  res.sendResponse = res.json;
  res.json = (body) => {
    cache.set(key, {
      data: body,
      expires: Date.now() + duration * 1000
    });
    res.sendResponse(body);
  };
  next();
};

module.exports = cacheMiddleware;
