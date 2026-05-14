const express = require('express');
const cors = require('cors');
const crypto = require('crypto');
require('dotenv').config({ path: __dirname + '/.env' });
const NodeCache = require('node-cache');
const cache = new NodeCache({ stdTTL: 300 }); // 5 minutes TTL
module.exports = cache;

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const sessions = new Map();

app.use(cors());
app.use(express.json());

function authRequired(req, res, next) {
    const token = req.header('x-admin-token');
    if (!token || !sessions.has(token)) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    req.admin = sessions.get(token);
    next();
}

app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;
    if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
        return res.status(401).json({ error: 'Invalid admin credentials' });
    }

    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, { username });
    res.json({ token, username });
});

app.post('/api/auth/logout', authRequired, (req, res) => {
    const token = req.header('x-admin-token');
    sessions.delete(token);
    res.json({ message: 'Logged out' });
});

app.get('/api/auth/me', authRequired, (req, res) => {
    res.json({ username: req.admin.username });
});

const categoryRoutes = require('../routes/categories');
app.use('/api/categories', categoryRoutes);

const subcategoryRoutes = require('../routes/subcategories');
app.use('/api/subcategories', subcategoryRoutes);

const productRoutes = require('../routes/products');
app.use('/api/products', productRoutes);

const inventoryRoutes = require('../routes/inventory');
app.use('/api/inventory', inventoryRoutes);

app.use(express.static(__dirname + '/../'));

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/../index.html');
});

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
