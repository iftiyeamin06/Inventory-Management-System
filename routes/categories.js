const express = require('express');
const router = express.Router();
const db = require('../backend/config/db'); // Adjusted path since server is in backend/

// GET all categories
router.get('/', async (req, res) => {
    try {
        const [rows] = await db.execute('SELECT * FROM categories ORDER BY id ASC');
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

// POST a new category
router.post('/', async (req, res) => {
    const { name, description } = req.body;
    
    if (!name) {
        return res.status(400).json({ error: 'Category name is required' });
    }

    try {
        const [result] = await db.execute(
            'INSERT INTO categories (name, description) VALUES (?, ?)',  
            [name, description || null]
        );
        
        res.status(201).json({ 
            message: 'Category created successfully', 
            id: result.insertId 
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Failed to create category' });
    }
});
// PUT: Update a category
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { name, description } = req.body;
    
    if (!name) {
        return res.status(400).json({ error: 'Category name is required' });
    }

    try {
        const [result] = await db.execute(
            'UPDATE categories SET name = ?, description = ? WHERE id = ?',
            [name, description || null, id]
        );
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Category not found' });
        }

        res.json({ message: 'Category updated successfully' });
    } catch (error) {
        console.error('Update error:', error);
        res.status(500).json({ error: 'Failed to update category' });
    }
});

// DELETE: Remove a category
router.delete('/:id', async (req, res) => {
    const { id } = req.params;

    try {
        const [result] = await db.execute(
            'DELETE FROM categories WHERE id = ?',
            [id]
        );
        
        if (result.affectedRows === 0) {
            return res.status(404).json({ error: 'Category not found or already deleted' });
        }

        res.json({ message: 'Category deleted successfully' });
    } catch (error) {
        // Catch foreign key constraint errors
        if (error.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(400).json({ 
                error: 'Cannot delete: category is still used by products' 
            });
        }
        console.error('Delete error:', error);
        res.status(500).json({ error: 'Failed to delete category' });
    }
});


// ⚠️ THIS LINE IS CRITICAL
module.exports = router;