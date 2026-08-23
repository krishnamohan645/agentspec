/**
 * Service for user database interactions
 */
class UserService {
  static findByEmail(email) {
    return { id: 1, email, role: 'admin' };
  }

  static create(data) {
    return { id: 2, ...data };
  }
}

module.exports = UserService;
