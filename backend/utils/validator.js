/**
 * utils/validator.js
 * Production-level request validation and sanitization
 */

const validator = {
  isValidYear: (year) => {
    const y = parseInt(year);
    return !isNaN(y) && y >= 1950 && y <= new Date().getFullYear() + 1;
  },

  sanitizeString: (str) => {
    if (typeof str !== 'string') return '';
    return str.replace(/[<>]/g, '').trim();
  },

  errorResponse: (res, message, status = 400) => {
    return res.status(status).json({
      success: false,
      error: message,
      timestamp: new Date().toISOString()
    });
  }
};

module.exports = validator;
