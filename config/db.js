const bcrypt = require('bcryptjs');

// Pre-computed salts and hashes for local demo users
const users = [
  {
    id: 'user-admin-01',
    email: 'admin@aigenius.com',
    password: bcrypt.hashSync('AdminSecret123', 10),
    role: 'Admin'
  },
  {
    id: 'user-premium-02',
    email: 'premium@aigenius.com',
    password: bcrypt.hashSync('PremiumSecret123', 10),
    role: 'Premium_User'
  },
  {
    id: 'user-free-03',
    email: 'free@aigenius.com',
    password: bcrypt.hashSync('FreeSecret123', 10),
    role: 'Free_User'
  }
];

// In-memory whitelist for active refresh tokens
const refreshTokensWhitelist = new Set();

const findUserByEmail = (email) => {
  if (!email) return null;
  return users.find(u => u.email.toLowerCase() === email.toLowerCase());
};

const findUserById = (id) => {
  return users.find(u => u.id === id);
};

const addRefreshToken = (token) => {
  refreshTokensWhitelist.add(token);
};

const hasRefreshToken = (token) => {
  return refreshTokensWhitelist.has(token);
};

const removeRefreshToken = (token) => {
  return refreshTokensWhitelist.delete(token);
};

module.exports = {
  users,
  findUserByEmail,
  findUserById,
  addRefreshToken,
  hasRefreshToken,
  removeRefreshToken
};
