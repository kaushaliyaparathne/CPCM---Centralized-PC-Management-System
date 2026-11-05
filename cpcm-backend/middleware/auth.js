const jwt = require('jsonwebtoken');

function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (
        typeof authHeader !== 'string' ||
        !authHeader.startsWith('Bearer ')
    ) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is required.'
        });
    }

    const token = authHeader.slice(7).trim();

    if (!token || !process.env.JWT_SECRET) {
        return res.status(401).json({
            success: false,
            message: 'Invalid authentication token.'
        });
    }

    try {
        const user = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        if (user.role !== 'admin') {
            return res.status(403).json({
                success: false,
                message: 'Admin permission is required.'
            });
        }

        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({
            success: false,
            message: 'Authentication token is invalid or expired.'
        });
    }
}

module.exports = authenticateToken;