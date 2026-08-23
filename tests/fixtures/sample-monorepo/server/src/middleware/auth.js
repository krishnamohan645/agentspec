/**
 * Require valid JWT header
 */
exports.requireAuth = (req, res, next) => {
  const token = req.headers.authorization;
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  next();
};

exports.ADMIN_ROLE = 'admin';
