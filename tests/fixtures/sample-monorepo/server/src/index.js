const express = require('express');
const { login, register } = require('./controllers/authController.js');
const { requireAuth } = require('./middleware/auth.js');

const app = express();
app.use(express.json());

app.post('/login', login);
app.post('/register', register);
app.get('/me', requireAuth, (req, res) => res.json({ ok: true }));

module.exports = app;
