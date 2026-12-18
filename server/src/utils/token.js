const jwt = require('jsonwebtoken');

function signToken(userId, { jwtSecret, jwtExpiresIn }) {
  return jwt.sign({ sub: userId.toString() }, jwtSecret, { expiresIn: jwtExpiresIn });
}

function verifyToken(token, secret) {
  return jwt.verify(token, secret);
}

module.exports = { signToken, verifyToken };
