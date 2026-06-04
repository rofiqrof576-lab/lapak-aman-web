require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const fs = require('fs');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(express.static('.', { extensions: ['html', 'htm'] }));

// --- LOGIKA DATABASE (HYBRID) ---
const MONGO_URI = process.env.MONGO_URI;
let useMongoDB = false;

if (MONGO_URI) {
    mongoose.connect(MONGO_URI)
        .then(() => {
            console.log("🔥 ONLINE MODE: Terkoneksi ke MongoDB Atlas!");
            useMongoDB = true;
        })
        .catch(err => console.log("Gagal konek MongoDB, beralih ke Lokal JSON."));
}

const DATA_FILE = './database.json';
const readJSON = () => JSON.parse(fs.readFileSync(DATA_FILE, 'utf8') || '[]');
const writeJSON = (data) => fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));

// Pola Data MongoDB
const JasaSchema = new mongoose.Schema({
    kategori: String, namaJasa: String, harga: Number, deskripsi: String, wa: String, email: String, pin: String, 
    comments: [{ idKomen: String, nama: String, teks: String, replies: Array }]
});
const Jasa = mongoose.model('Jasa', JasaSchema);

// --- API ROUTES ---

// 1. Ambil Data
app.get('/api/jasa', async (req, res) => {
    if (useMongoDB) {
        const data = await Jasa.find().sort({ _id: -1 });
        res.json(data);
    } else {
        res.json(readJSON().reverse());
    }
});

// 2. Simpan Data
app.post('/api/jasa', async (req, res) => {
    if (useMongoDB) {
        const baru = new Jasa({ ...req.body, comments: [] });
        await baru.save();
    } else {
        const data = readJSON();
        data.push({ id: Date.now().toString(), ...req.body, comments: [] });
        writeJSON(data);
    }
    res.json({ success: true });
});

// 3. Hapus Data
app.delete('/api/jasa/:id', async (req, res) => {
    const pin = req.headers['x-pin'];
    const isAdmin = req.headers['x-admin'] === 'boy';
    
    if (useMongoDB) {
        const item = await Jasa.findById(req.params.id);
        if (isAdmin || (item && item.pin === pin)) {
            await Jasa.findByIdAndDelete(req.params.id);
            return res.json({ success: true });
        }
    } else {
        let data = readJSON();
        const item = data.find(j => j.id === req.params.id);
        if (isAdmin || (item && item.pin === pin)) {
            data = data.filter(j => j.id !== req.params.id);
            writeJSON(data);
            return res.json({ success: true });
        }
    }
    res.status(403).json({ error: "PIN Salah" });
});

// 4. Tambah Komentar
app.post('/api/jasa/:id/komen', async (req, res) => {
    const komen = { idKomen: Date.now().toString(), nama: req.body.nama, teks: req.body.teks, replies: [] };
    if (useMongoDB) {
        await Jasa.findByIdAndUpdate(req.params.id, { $push: { comments: komen } });
    } else {
        const data = readJSON();
        const idx = data.findIndex(j => j.id === req.params.id);
        if (idx !== -1) { data[idx].comments.push(komen); writeJSON(data); }
    }
    res.json({ success: true });
});

app.listen(PORT, () => console.log(`LapakAman aktif di port ${PORT}`));