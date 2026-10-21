const express = require('express');
const cors = require('cors');
require('dotenv').config();

const db = require('./config/db');

const app = express();
const pcsRouter = require('./routes/pcs');

const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use('/api/pcs', pcsRouter);

app.get('/', (req, res) => {
    res.json({
        message: 'CPCM Backend is running successfully!'
    });
});

app.get('/api/db-test', async (req, res) => {
    try {
        const [rows] = await db.query('SELECT DATABASE() AS database_name');

        res.json({
            success: true,
            message: 'MySQL connection successful!',
            database: rows[0].database_name
        });
    } catch (error) {
        console.error('Database error:', error.message);

        res.status(500).json({
            success: false,
            message: 'Database connection failed. Check .env settings.'
        });
    }
});

app.listen(PORT, () => {
    console.log(`CPCM Backend running on http://localhost:${PORT}`);
});