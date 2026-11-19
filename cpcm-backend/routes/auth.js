
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../config/db');

const router = express.Router();

// ========================================
// ADMIN LOGIN
// ========================================
router.post('/login', async (req, res) => {
    try {
        const { username, password } = req.body || {};

        // Validate input
        if (
            typeof username !== 'string' ||
            typeof password !== 'string' ||
            !username.trim() ||
            !password
        ) {
            return res.status(400).json({
                success: false,
                message: 'Username and password are required.'
            });
        }

        // Check JWT configuration
        if (!process.env.JWT_SECRET) {
            console.error('JWT_SECRET is missing.');

            return res.status(500).json({
                success: false,
                message: 'Authentication configuration is missing.'
            });
        }

        // Find admin user
        const [users] = await db.query(
            `SELECT id, username, password_hash, role
             FROM admin_users
             WHERE username = ?
             LIMIT 1`,
            [username.trim()]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password.'
            });
        }

        const user = users[0];

        // Verify password
        const passwordMatches = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatches || user.role !== 'admin') {
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password.'
            });
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                sub: String(user.id),
                username: user.username,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || '1d'
            }
        );

        // Successful login response
        return res.status(200).json({
            success: true,
            message: 'Login successful.',
            token,
            expiresIn: process.env.JWT_EXPIRES_IN || '1d',
            user: {
                id: user.id,
                username: user.username,
                role: user.role
            }
        });

    } catch (error) {
        console.error('Login failed:', error.message);

        return res.status(500).json({
            success: false,
            message: 'Login failed due to a server error.'
        });
    }
});

module.exports = router;
