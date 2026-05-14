const express = require('express');
const router = express.Router();
const db = require('../backend/config/db');

// ✅ GET inventory history
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT l.id, l.change_type, l.quantity_changed, l.previous_quantity, 
                   l.new_quantity, l.reason, l.performed_by, l.created_at,
                   p.name AS product_name, p.sku
            FROM inventory_logs l
            JOIN products p ON l.product_id = p.id
            ORDER BY l.created_at DESC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch inventory logs' });
    }
});

// ✅ POST stock movement (IN / OUT / ADJUSTMENT)
router.post('/', async (req, res) => {
    const { product_id, change_type, quantity_changed, target_quantity, reason, performed_by } = req.body;

    if (!product_id || !change_type) {
        return res.status(400).json({ error: 'product_id and change_type are required' });
    }

    if (!['IN', 'OUT', 'ADJUSTMENT'].includes(change_type.toUpperCase())) {
        return res.status(400).json({ error: 'change_type must be IN, OUT, or ADJUSTMENT' });
    }

    const type = change_type.toUpperCase();
    const amount = Number(quantity_changed);
    const target = target_quantity == null ? null : Number(target_quantity);

    if ((type === 'IN' || type === 'OUT') && (!Number.isFinite(amount) || amount <= 0)) {
        return res.status(400).json({ error: 'quantity_changed must be a number greater than 0 for IN and OUT' });
    }

    if (type === 'ADJUSTMENT' && (!Number.isFinite(target) || target < 0)) {
        return res.status(400).json({ error: 'target_quantity must be a number 0 or greater for ADJUSTMENT' });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // 1. Lock the product row to prevent race conditions
        const [products] = await connection.execute(
            'SELECT quantity_in_stock FROM products WHERE id = ? FOR UPDATE', 
            [product_id]
        );

        if (products.length === 0) throw new Error('Product not found');

        const currentStock = products[0].quantity_in_stock;
        let newStock, actualChange;

        if (type === 'IN') {
            newStock = currentStock + amount;
            actualChange = amount;
        } else if (type === 'OUT') {
            if (currentStock < amount) throw new Error('Insufficient stock');
            newStock = currentStock - amount;
            actualChange = -amount;
        } else { // ADJUSTMENT
            newStock = target;
            actualChange = newStock - currentStock;
        }

        // 2. Update product stock
        await connection.execute('UPDATE products SET quantity_in_stock = ? WHERE id = ?', [newStock, product_id]);

        // 3. Insert log record
        await connection.execute(
            `INSERT INTO inventory_logs (product_id, change_type, quantity_changed, previous_quantity, new_quantity, reason, performed_by) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [product_id, type, actualChange, currentStock, newStock, reason || null, performed_by || 'System']
        );

        await connection.commit();
        res.status(201).json({ 
            message: 'Inventory updated successfully', 
            previous: currentStock, 
            new: newStock,
            change: actualChange
        });
    } catch (error) {
        await connection.rollback();
        console.error(error);
        res.status(400).json({ error: error.message });
    } finally {
        connection.release();
    }
});

module.exports = router;
