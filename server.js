const express = require('express');
const mysql = require('mysql2/promise');
require('dotenv').config(); // Load .env variables

const app = express();
app.use(express.json()); // Parse JSON requests

// Create MySQL pool connection
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

// Add School API
app.post('/addSchool', async (req, res) => {
    try {
        const { name, address, latitude, longitude } = req.body;

        // Validation
        if (!name || !address || typeof latitude !== 'number' || typeof longitude !== 'number') {
            return res.status(400).json({ error: 'Invalid input data' });
        }

        await pool.query(
            'INSERT INTO schools (name, address, latitude, longitude) VALUES (?, ?, ?, ?)',
            [name, address, latitude, longitude]
        );

        res.json({ message: 'School added successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// List Schools API
app.get('/listSchools', async (req, res) => {
    try {
        const userLat = parseFloat(req.query.latitude);
        const userLon = parseFloat(req.query.longitude);

        if (isNaN(userLat) || isNaN(userLon)) {
            return res.status(400).json({ error: 'Invalid latitude/longitude' });
        }

        const [schools] = await pool.query('SELECT * FROM schools');

        // Calculate distance (Haversine formula)
        const sortedSchools = schools.map(school => {
            const R = 6371; // Earth radius in km
            const dLat = (school.latitude - userLat) * Math.PI / 180;
            const dLon = (school.longitude - userLon) * Math.PI / 180;
            const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos(userLat * Math.PI / 180) *
                Math.cos(school.latitude * Math.PI / 180) *
                Math.sin(dLon / 2) ** 2;
            const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
            const distance = R * c;

            return { ...school, distance };
        }).sort((a, b) => a.distance - b.distance);

        res.json(sortedSchools);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Start server
app.listen(process.env.PORT, () => {
    console.log(`Server running on port ${process.env.PORT}`);
});
// Example GET /listSchools
// List schools (nearby first, fallback to all)
app.get('/listSchools', (req, res) => {
    const { latitude, longitude } = req.query;

    if (latitude && longitude) {
        db.query(
            `SELECT * FROM schools 
             WHERE ABS(CAST(latitude AS DECIMAL(10,6)) - ?) <= 0.5
               AND ABS(CAST(longitude AS DECIMAL(10,6)) - ?) <= 0.5`,
            [latitude, longitude],
            (err, results) => {
                if (err) {
                    console.error(err);
                    return res.status(500).json({ error: 'Database error' });
                }

                if (results.length > 0) {
                    return res.json(results);
                }

                db.query(`SELECT * FROM schools`, (err2, allResults) => {
                    if (err2) {
                        console.error(err2);
                        return res.status(500).json({ error: 'Database error' });
                    }
                    res.json(allResults);
                });
            }
        );
    } else {
        db.query(`SELECT * FROM schools`, (err, allResults) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ error: 'Database error' });
            }
            res.json(allResults);
        });
    }
});
