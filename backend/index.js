const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json());

const DATA_DIR = path.join(__dirname, 'data');
const ORDERS_FILE = path.join(DATA_DIR, 'orders.json');
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const JWT_SECRET = process.env.JWT_SECRET || 'supersecret-change-me';

function authMiddleware(req, res, next) {
	const header = req.headers['authorization'] || '';
	const token = header.startsWith('Bearer ') ? header.substring(7) : null;
	if (!token) return res.status(401).json({ error: 'Unauthorized' });
	try {
		const payload = jwt.verify(token, JWT_SECRET);
		req.user = payload;
		next();
	} catch (e) {
		return res.status(401).json({ error: 'Invalid token' });
	}
}

function ensureDataFile() {
	if (!fs.existsSync(DATA_DIR)) {
		fs.mkdirSync(DATA_DIR, { recursive: true });
	}
	if (!fs.existsSync(ORDERS_FILE)) {
		fs.writeFileSync(ORDERS_FILE, JSON.stringify({ lastId: 0, orders: [] }, null, 2));
	}
}

function readOrders() {
	ensureDataFile();
	const raw = fs.readFileSync(ORDERS_FILE, 'utf8');
	return JSON.parse(raw);
}

function writeOrders(data) {
	fs.writeFileSync(ORDERS_FILE, JSON.stringify(data, null, 2));
}

app.get('/api/health', (req, res) => {
	res.json({ ok: true });
});

// Root message
app.get('/', (req, res) => {
	res.type('text/plain').send('Cake Shop API running. Use /api/health or open the frontend at http://localhost:5173');
});

// Admin login -> returns JWT token
app.post('/api/admin/login', (req, res) => {
	const { password } = req.body || {};
	if (!password || password !== ADMIN_PASSWORD) {
		return res.status(401).json({ error: 'Invalid credentials' });
	}
	const token = jwt.sign({ role: 'admin' }, JWT_SECRET, { expiresIn: '7d' });
	res.json({ token });
});

// Create order
app.post('/api/orders', (req, res) => {
	const { customerName, phone, address, items, note } = req.body || {};
	if (!customerName || !phone || !Array.isArray(items) || items.length === 0) {
		return res.status(400).json({ error: 'Invalid order payload' });
	}
	const db = readOrders();
	const id = db.lastId + 1;
	const now = new Date().toISOString();
	const order = {
		id,
		customerName,
		phone,
		address: address || '',
		items,
		note: note || '',
		status: 'pending',
		createdAt: now,
		updatedAt: now
	};
	db.lastId = id;
	db.orders.push(order);
	writeOrders(db);
	res.status(201).json(order);
});

// List orders (admin)
app.get('/api/orders', authMiddleware, (req, res) => {
	const db = readOrders();
	res.json(db.orders.sort((a, b) => b.id - a.id));
});

// Update order status
app.patch('/api/orders/:id/status', authMiddleware, (req, res) => {
	const id = Number(req.params.id);
	const { status } = req.body || {};
	const allowed = ['pending', 'confirmed', 'preparing', 'ready', 'delivered', 'cancelled'];
	if (!allowed.includes(status)) {
		return res.status(400).json({ error: 'Invalid status' });
	}
	const db = readOrders();
	const idx = db.orders.findIndex(o => o.id === id);
	if (idx === -1) return res.status(404).json({ error: 'Order not found' });
	db.orders[idx].status = status;
	db.orders[idx].updatedAt = new Date().toISOString();
	writeOrders(db);
	res.json(db.orders[idx]);
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
	console.log(`Backend running on http://localhost:${PORT}`);
});


