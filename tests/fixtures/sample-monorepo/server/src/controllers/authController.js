const UserService = require('../services/userService.js');

/**
 * Handle user authentication
 */
function login(req, res) {
  const { email, password } = req.body;
  const user = UserService.findByEmail(email);
  return res.json({ token: 'jwt_mock_token', user });
}

/**
 * Register a new user
 */
function register(req, res) {
  const { email, name } = req.body;
  return res.json({ id: 'new_id', email, name });
}

module.exports = {
  login,
  register,
  logout: (req, res) => res.json({ success: true }),
};
