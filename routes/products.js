const express = require('express');
const router = express.Router();
const db = require('../backend/config/db');

// ✅ GET all products (with category & subcategory names)
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.execute(`
    SELECT 
        p.id, p.name, p.sku, p.subcategory_id, p.price, 
        p.quantity_in_stock, p.min_stock_level, p.is_active,
        s.name AS subcategory_name, s.category_id, c.name AS category_name
    FROM products p
    JOIN subcategories s ON p.subcategory_id = s.id
    JOIN categories c ON s.category_id = c.id
    ORDER BY p.id ASC
`);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch products' });
    }
});

// ✅ POST new product
router.post('/', async (req, res) => {
    const { 
        name, sku, subcategory_id, 
        price = 0, cost_price = 0, 
        quantity_in_stock = 0, min_stock_level = 5, 
        description, is_active = true 
    } = req.body;

    if (!name || !sku || !subcategory_id) {
        return res.status(400).json({ error: 'name, sku, and subcategory_id are required' });
    }

    try {
        // 1. Validate subcategory exists
        const [subCheck] = await db.execute('SELECT id FROM subcategories WHERE id = ?', [subcategory_id]);
        if (subCheck.length === 0) {
            return res.status(404).json({ error: 'Subcategory not found.' });
        }

        // 2. Insert product
        const [result] = await db.execute(
            `INSERT INTO products 
            (name, sku, subcategory_id, price, cost_price, quantity_in_stock, min_stock_level, description, is_active) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [name, sku, subcategory_id, price, cost_price, quantity_in_stock, min_stock_level, description || null, is_active]
        );

        res.status(201).json({ 
            message: 'Product created successfully', 
            id: result.insertId 
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create product' });
    }
});

router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { name, sku, subcategory_id, price, cost_price, quantity_in_stock, min_stock_level, description, is_active } = req.body;

    try {
        // Check existence
        const [exists] = await db.execute('SELECT id FROM products WHERE id = ?', [id]);
        if (exists.length === 0) return res.status(404).json({ error: 'Product not found' });

        // Validate subcategory if changing
        if (subcategory_id) {
            const [sub] = await db.execute('SELECT id FROM subcategories WHERE id = ?', [subcategory_id]);
            if (sub.length === 0) return res.status(404).json({ error: 'Invalid subcategory' });
        }

        const fields = { name, sku, subcategory_id, price, cost_price, quantity_in_stock, min_stock_level, description, is_active };
        const updates = Object.entries(fields).filter(([_, v]) => v !== undefined && v !== '');
        if (updates.length === 0) return res.status(400).json({ error: 'No fields to update' });

        const query = `UPDATE products SET ${updates.map(([k]) => `${k} = ?`).join(', ')} WHERE id = ?`;
        const values = updates.map(([_, v]) => v).concat(id);

        await db.execute(query, values);
        res.json({ message: 'Product updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to update product' });
    }
});

// ✅ DELETE Product
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const connection = await db.getConnection();
        try {
            await connection.beginTransaction();
            await connection.execute('DELETE FROM inventory_logs WHERE product_id = ?', [id]);
            const [result] = await connection.execute('DELETE FROM products WHERE id = ?', [id]);
            if (result.affectedRows === 0) {
                throw new Error('Product not found');
            }
            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
        res.json({ message: 'Product deleted successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to delete product' });
    }
});

module.exports = router;
