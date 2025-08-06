// backend/index.js

const express = require('express');
const cors = require('cors');
const pool = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// --- OBTENER TODOS LOS USUARIOS ---
app.get('/api/users', async (req, res) => {
    try {
        const { rows } = await pool.query('SELECT * FROM usuarios ORDER BY nombre ASC');
        res.json(rows);
    } catch (error) {
        console.error("Error al obtener usuarios:", error);
        res.status(500).json({ message: 'Error en el servidor' });
    }
});

// --- CREAR UN NUEVO USUARIO ---
app.post('/api/users', async (req, res) => {
    try {
        const { nombre, email, edad, puesto } = req.body;
        const sql = 'INSERT INTO usuarios (nombre, email, edad, puesto) VALUES ($1, $2, $3, $4) RETURNING *';
        const { rows } = await pool.query(sql, [nombre, email, edad, puesto]);
        res.status(201).json(rows[0]);
    } catch (error) {
        console.error("Error al crear usuario:", error);
        res.status(500).json({ message: 'Error en el servidor' });
    }
});

// --- ACTUALIZAR UN USUARIO ---
app.put('/api/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const { nombre, email, edad, puesto } = req.body;
        const sql = 'UPDATE usuarios SET nombre = $1, email = $2, edad = $3, puesto = $4 WHERE id = $5';
        const result = await pool.query(sql, [nombre, email, edad, puesto, id]);
        
        if (result.rowCount === 0) {
            return res.status(404).json({ message: 'Usuario no encontrado' });
        }
        res.json({ message: 'Usuario actualizado correctamente' });
    } catch (error) {
        console.error("Error al actualizar usuario:", error);
        res.status(500).json({ message: 'Error en el servidor' });
    }
});

// --- ELIMINAR UN USUARIO ---
app.delete('/api/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const result = await pool.query('DELETE FROM usuarios WHERE id = $1', [id]);

        if (result.rowCount === 0) {
            return res.status(404).json({ message: 'Usuario no encontrado' });
        }
        res.json({ message: 'Usuario eliminado correctamente' });
    } catch (error) {
        console.error("Error al eliminar usuario:", error);
        res.status(500).json({ message: 'Error en el servidor' });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Servidor escuchando en el puerto ${PORT}`);
});