const express = require('express');
const router = express.Router();
const db = require('../backend/config/db');

// GET all subcategories (with category name joined)
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.execute(`
            SELECT
                s.id,
                s.name,
                s.description,
                s.category_id,
                c.name AS category_name
            FROM subcategories s
            JOIN categories c ON s.category_id = c.id
            ORDER BY s.id ASC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to fetch subcategories' });
    }
});

// POST new subcategory
router.post('/', async (req, res) => {
    const { name, description, category_id } = req.body;

    if (!name || !category_id) {
        return res.status(400).json({ error: 'Name and category_id are required' });
    }

    try {
        const [categoryCheck] = await db.execute('SELECT id FROM categories WHERE id = ?', [category_id]);
        if (categoryCheck.length === 0) {
            return res.status(404).json({ error: 'Category not found. Please create it first.' });
        }

        const [result] = await db.execute(
            'INSERT INTO subcategories (name, description, category_id) VALUES (?, ?, ?)',
            [name, description || null, category_id]
        );

        res.status(201).json({
            message: 'Subcategory created successfully',
            id: result.insertId
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create subcategory' });
    }
});

// PUT update subcategory
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { name, description, category_id } = req.body;

    if (!name || !category_id) {
        return res.status(400).json({ error: 'Name and category_id are required' });
    }

    try {
        const [categoryCheck] = await db.execute('SELECT id FROM categories WHERE id = ?', [category_id]);
        if (categoryCheck.length === 0) {
            return res.status(404).json({ error: 'Category not found. Please create it first.' });
        }

        const [result] = await db.execute(
            'UPDATE subcategories SET name = ?, description = ?, category_id = ? WHERE id = ?',
            [name, description || null, category_id, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Subcategory not found' });
        }

        res.json({ message: 'Subcategory updated successfully' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to update subcategory' });
    }
});

// DELETE subcategory
router.delete('/:id', async (req, res) => {
    const { id } = req.params;

    try {
        const [result] = await db.execute('DELETE FROM subcategories WHERE id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Subcategory not found or already deleted' });
        }

        res.json({ message: 'Subcategory deleted successfully' });
    } catch (error) {
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(400).json({ error: 'Cannot delete: subcategory is still used by products' });
        }
        console.error(error);
        res.status(500).json({ error: 'Failed to delete subcategory' });
    }
});

module.exports = router;
