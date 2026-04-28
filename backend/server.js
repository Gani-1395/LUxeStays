const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// Configure Multer for Image Uploads
const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir)
  },
  filename: function (req, file, cb) {
    cb(null, 'room-' + Date.now() + path.extname(file.originalname))
  }
});
const upload = multer({ storage: storage });

// Serve uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'Gan@2006',
  database: 'hotel_booking',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let pool;

async function initDatabase() {
  try {
    pool = mysql.createPool(dbConfig);
    const connection = await pool.getConnection();
    console.log("Connected to MySQL database pool");

    // Helper to safely add missing columns
    const ensureColumn = async (table, column, definition) => {
      const [cols] = await connection.query(`SHOW COLUMNS FROM ${table} LIKE ?`, [column]);
      if (cols.length === 0) {
        console.log(`Patching ${table}: Adding missing column '${column}'...`);
        await connection.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
      }
    };

    // Run the repair sequence
    await ensureColumn('Users', 'is_admin', 'BOOLEAN DEFAULT FALSE');
    
    // Admin setup
    const adminEmail = 'admin@hotel.com';
    const adminPass = 'admin123';
    const [users] = await connection.query("SELECT * FROM Users WHERE email = ?", [adminEmail]);
    if (users.length === 0) {
      console.log("Creating primary admin account...");
      await connection.query("INSERT INTO Users (name, email, password, is_admin) VALUES ('Primary Admin', ?, ?, 1)", [adminEmail, adminPass]);
    } else {
      await connection.query("UPDATE Users SET is_admin = 1, password = ? WHERE email = ?", [adminPass, adminEmail]);
    }

    await ensureColumn('Hotels', 'street', "VARCHAR(100) DEFAULT 'Main St'");
    await ensureColumn('Hotels', 'city', "VARCHAR(100) DEFAULT 'New York'");
    await ensureColumn('Hotels', 'image_url', "TEXT");
    await ensureColumn('Hotels', 'rating', 'FLOAT DEFAULT 0');
    await ensureColumn('Hotels', 'country', "VARCHAR(100) DEFAULT 'India'");
    
    // Fix existing country column that might be missing a default value
    try {
      await connection.query(`ALTER TABLE Hotels MODIFY COLUMN country VARCHAR(100) DEFAULT 'India'`);
    } catch (e) {}
    
    await ensureColumn('Rooms', 'is_available', 'BOOLEAN DEFAULT TRUE');
    await ensureColumn('Feedback', 'booking_id', 'INT');

    // Unique constraint for Feedback.booking_id
    const [idxResults] = await connection.query(`
      SELECT COUNT(*) as count FROM INFORMATION_SCHEMA.STATISTICS 
      WHERE table_schema = DATABASE() AND table_name = 'Feedback' AND index_name = 'booking_id_unique'
    `);
    if (idxResults[0].count === 0) {
      console.log("Cleaning up potential duplicate feedbacks before applying unique constraint...");
      await connection.query(`
        DELETE f1 FROM Feedback f1
        INNER JOIN Feedback f2 
        WHERE f1.feedback_id < f2.feedback_id AND f1.booking_id = f2.booking_id
      `);
      console.log("Applying unique constraint to Feedback.booking_id...");
      await connection.query(`ALTER TABLE Feedback ADD UNIQUE KEY booking_id_unique (booking_id)`);
    }

    console.log("Database schema synchronization complete.");
    connection.release();
  } catch (err) {
    if (err.code === 'ER_BAD_DB_ERROR') console.error("CRITICAL ERROR: Database 'hotel_booking' does not exist.");
    else if (err.code === 'ER_ACCESS_DENIED_ERROR') console.error("CRITICAL ERROR: Access denied. Check password.");
    else console.error("Error connecting to database:", err);
    process.exit(1);
  }
}

initDatabase();

// --- API Endpoints ---

// Health check
app.get('/api/status', async (req, res) => {
  try {
    const [results] = await pool.query('SHOW TABLES LIKE "Users"');
    if (results.length === 0) return res.status(500).json({ status: "incomplete", message: "Tables are missing. Run schema.sql" });
    res.json({ status: "ok", message: "Database is ready" });
  } catch (err) {
    res.status(500).json({ status: "error", message: "Database connection failed", detail: err.code });
  }
});

// GET all hotels
app.get('/hotels', async (req, res) => {
  try {
    const [result] = await pool.query('SELECT hotel_id, hotel_name, street, city, rating, image_url FROM Hotels');
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch hotels" });
  }
});

// TEST ADD HOTEL ROUTE
app.get('/api/test-add-hotel', async (req, res) => {
  try {
    const [result] = await pool.query(
      `INSERT INTO Hotels (hotel_name, street, city, rating, image_url, country) VALUES (?, ?, ?, ?, ?, ?)`, 
      ['Test Auto Hotel', '123 Auto St', 'Auto City', 5, '/uploads/default-hotel.jpg', 'India']
    );
    res.json({ success: true, message: "Hotel inserted successfully!", insertId: result.insertId });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message, code: err.code, stack: err.stack });
  }
});

// GET all rooms
app.get('/rooms', async (req, res) => {
  const { location, minPrice, maxPrice, minRating, all } = req.query;
  let query = `
    SELECT r.room_id, r.room_type, r.price, r.image_url, r.is_available, h.hotel_name, h.street, h.city, h.rating
    FROM Rooms r
    JOIN Hotels h ON r.hotel_id = h.hotel_id
    WHERE 1=1
  `;
  let queryParams = [];

  if (all !== 'true') query += ` AND r.is_available = TRUE`;
  if (location) {
    query += ` AND (h.city LIKE ? OR h.street LIKE ?)`;
    queryParams.push(`%${location}%`, `%${location}%`);
  }
  if (minPrice) {
    query += ` AND r.price >= ?`;
    queryParams.push(Number(minPrice));
  }
  if (maxPrice) {
    query += ` AND r.price <= ?`;
    queryParams.push(Number(maxPrice));
  }
  if (minRating) {
    query += ` AND h.rating >= ?`;
    queryParams.push(Number(minRating));
  }

  try {
    await autoUpdateBookings(); // Sync data before fetching
    const [result] = await pool.query(query, queryParams);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Error fetching rooms" });
  }
});

// GET single room
app.get('/rooms/:id', async (req, res) => {
  const query = `
    SELECT r.room_id, r.room_type, r.price, r.image_url, h.hotel_id, h.hotel_name, CONCAT(h.street, ', ', h.city) AS location, h.rating
    FROM Rooms r
    JOIN Hotels h ON r.hotel_id = h.hotel_id
    WHERE r.room_id = ?
  `;
  try {
    const [result] = await pool.query(query, [req.params.id]);
    if (result.length === 0) return res.status(404).json({ error: "Room not found" });
    res.json(result[0]);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch room" });
  }
});

// Auth
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  try {
    const [results] = await pool.query(`SELECT user_id, name, email, is_admin FROM Users WHERE email = ? AND password = ?`, [email, password]);
    if (results.length > 0) res.json({ success: true, user: results[0] });
    else res.status(401).json({ success: false, message: "Invalid credentials" });
  } catch (err) {
    res.status(500).json({ error: "Database error" });
  }
});

app.post('/register', async (req, res) => {
  const { name, email, password } = req.body;
  try {
    const [result] = await pool.query(`INSERT INTO Users (name, email, password) VALUES (?, ?, ?)`, [name, email, password]);
    res.json({ success: true, user: { user_id: result.insertId, name, email, is_admin: 0 } });
  } catch (err) {
    res.status(500).json({ success: false, message: "Email already exists" });
  }
});

// Admin Hotel
app.post('/admin/hotel', upload.single('image'), async (req, res) => {
  const { hotel_name, street, city, rating } = req.body;
  const image_url = req.file ? `/uploads/${req.file.filename}` : '/uploads/default-hotel.jpg';
  
  const safe_name = hotel_name || '';
  const safe_street = street || 'Main St';
  const safe_city = city || 'New York';
  const safe_rating = rating ? parseFloat(rating) : 0;

  try {
    await pool.query(`INSERT INTO Hotels (hotel_name, street, city, rating, image_url, country) VALUES (?, ?, ?, ?, ?, ?)`, [safe_name, safe_street, safe_city, safe_rating, image_url, 'India']);
    res.json({ success: true });
  } catch (err) {
    fs.writeFileSync('error_log.txt', JSON.stringify({ message: err.message, code: err.code, stack: err.stack }));
    console.error("Add Hotel Error:", err);
    res.status(500).json({ success: false, error: "Failed to add hotel" });
  }
});

app.put('/admin/hotel/:id', upload.single('image'), async (req, res) => {
  const { hotel_name, street, city, rating } = req.body;
  const safe_name = hotel_name || '';
  const safe_street = street || 'Main St';
  const safe_city = city || 'New York';
  const safe_rating = rating ? parseFloat(rating) : 0;

  try {
    if (req.file) {
      const image_url = `/uploads/${req.file.filename}`;
      await pool.query(`UPDATE Hotels SET hotel_name = ?, street = ?, city = ?, rating = ?, image_url = ?, country = ? WHERE hotel_id = ?`, [safe_name, safe_street, safe_city, safe_rating, image_url, 'India', req.params.id]);
    } else {
      await pool.query(`UPDATE Hotels SET hotel_name = ?, street = ?, city = ?, rating = ?, country = ? WHERE hotel_id = ?`, [safe_name, safe_street, safe_city, safe_rating, 'India', req.params.id]);
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Update Hotel Error:", err);
    res.status(500).json({ success: false, error: "Failed to update hotel" });
  }
});

app.delete('/admin/hotel/:id', async (req, res) => {
  try {
    const [rooms] = await pool.query(`SELECT image_url FROM Rooms WHERE hotel_id = ?`, [req.params.id]);
    rooms.forEach(room => {
      if (room.image_url && room.image_url.startsWith('/uploads/')) {
        const p = path.join(__dirname, room.image_url);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
    });
    await pool.query(`DELETE FROM Hotels WHERE hotel_id = ?`, [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: "Deletion failed" });
  }
});

// Admin Room
app.post('/admin/room', upload.single('image'), async (req, res) => {
  const { hotel_id, room_type, price } = req.body;
  if (!req.file) return res.status(400).json({ success: false, error: "Image required" });
  const image_url = `/uploads/${req.file.filename}`;
  try {
    const [result] = await pool.query(`INSERT INTO Rooms (hotel_id, room_type, price, image_url) VALUES (?, ?, ?, ?)`, [hotel_id, room_type, price, image_url]);
    res.json({ success: true, room_id: result.insertId });
  } catch (err) {
    console.error("Add Room Error:", err);
    res.status(500).json({ success: false, error: "Failed to add room" });
  }
});

app.put('/admin/room/:id', upload.single('image'), async (req, res) => {
  const { hotel_id, room_type, price } = req.body;
  try {
    if (req.file) {
      const [old] = await pool.query(`SELECT image_url FROM Rooms WHERE room_id = ?`, [req.params.id]);
      if (old.length > 0 && old[0].image_url.startsWith('/uploads/')) {
        const p = path.join(__dirname, old[0].image_url);
        if (fs.existsSync(p)) fs.unlinkSync(p);
      }
      await pool.query(`UPDATE Rooms SET hotel_id = ?, room_type = ?, price = ?, image_url = ? WHERE room_id = ?`, [hotel_id, room_type, price, `/uploads/${req.file.filename}`, req.params.id]);
    } else {
      await pool.query(`UPDATE Rooms SET hotel_id = ?, room_type = ?, price = ? WHERE room_id = ?`, [hotel_id, room_type, price, req.params.id]);
    }
    res.json({ success: true });
  } catch (err) {
    console.error("Update Room Error:", err);
    res.status(500).json({ success: false, error: "Update failed" });
  }
});

app.delete('/admin/room/:id', async (req, res) => {
  try {
    const [old] = await pool.query(`SELECT image_url FROM Rooms WHERE room_id = ?`, [req.params.id]);
    if (old.length > 0 && old[0].image_url.startsWith('/uploads/')) {
      const p = path.join(__dirname, old[0].image_url);
      if (fs.existsSync(p)) fs.unlinkSync(p);
    }
    await pool.query(`DELETE FROM Rooms WHERE room_id = ?`, [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, error: "Deletion failed" });
  }
});

app.patch('/admin/room/:id/toggle-availability', async (req, res) => {
  try {
    await pool.query(`UPDATE Rooms SET is_available = NOT is_available WHERE room_id = ?`, [req.params.id]);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false });
  }
});

// Bookings
app.get('/profile/:userId/bookings', async (req, res) => {
  const query = `
    SELECT b.booking_id, b.check_in, b.check_out, b.status AS booking_status,
           r.room_type, r.price, h.hotel_name, h.hotel_id, p.amount, p.status AS payment_status
    FROM Bookings b
    JOIN Rooms r ON b.room_id = r.room_id
    JOIN Hotels h ON r.hotel_id = h.hotel_id
    LEFT JOIN Payments p ON b.booking_id = p.booking_id
    WHERE b.user_id = ? ORDER BY b.check_in DESC;
  `;
  try {
    await autoUpdateBookings(); // Sync data before fetching
    const [results] = await pool.query(query, [req.params.userId]);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch bookings" });
  }
});

app.get('/admin/bookings', async (req, res) => {
  const query = `
    SELECT b.booking_id, b.check_in, b.check_out, b.status AS booking_status,
           u.name as user_name, r.room_type, h.hotel_name, p.amount, p.status AS payment_status
    FROM Bookings b
    JOIN Users u ON b.user_id = u.user_id
    JOIN Rooms r ON b.room_id = r.room_id
    JOIN Hotels h ON r.hotel_id = h.hotel_id
    LEFT JOIN Payments p ON b.booking_id = p.booking_id
    ORDER BY b.booking_id DESC
  `;
  try {
    await autoUpdateBookings(); // Sync data before fetching
    const [results] = await pool.query(query);
    res.json(results);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch all bookings" });
  }
});

// Function to automatically update bookings that have passed their checkout date
async function autoUpdateBookings() {
  try {
    // Find all 'Booked' bookings where check_out date has passed
    const [expiredBookings] = await pool.query(
      'SELECT booking_id, room_id FROM Bookings WHERE status = "Booked" AND check_out < CURDATE()'
    );

    for (const b of expiredBookings) {
      console.log(`Auto-completing booking ${b.booking_id} and releasing room ${b.room_id}`);
      await pool.query('UPDATE Bookings SET status = "Completed" WHERE booking_id = ?', [b.booking_id]);
      await pool.query('UPDATE Rooms SET is_available = TRUE WHERE room_id = ?', [b.room_id]);
    }
  } catch (err) {
    console.error("Error in autoUpdateBookings:", err);
  }
}

// Run auto-update every 5 minutes
setInterval(autoUpdateBookings, 5 * 60 * 1000);

app.patch('/admin/booking/:id/status', async (req, res) => {
  const { status } = req.body;
  const bookingId = req.params.id;
  try {
    // Get room_id first
    const [booking] = await pool.query('SELECT room_id FROM Bookings WHERE booking_id = ?', [bookingId]);
    if (booking.length === 0) return res.status(404).json({ success: false, message: "Booking not found" });
    
    const roomId = booking[0].room_id;

    // Update booking status
    await pool.query('UPDATE Bookings SET status = ? WHERE booking_id = ?', [status, bookingId]);

    // Manage room availability based on new status
    if (status === 'Completed' || status === 'Cancelled') {
      await pool.query('UPDATE Rooms SET is_available = TRUE WHERE room_id = ?', [roomId]);
    } else if (status === 'Booked') {
      await pool.query('UPDATE Rooms SET is_available = FALSE WHERE room_id = ?', [roomId]);
    }

    res.json({ success: true });
  } catch (err) {
    console.error("Error updating booking status:", err);
    res.status(500).json({ success: false });
  }
});

app.post('/book', async (req, res) => {
  const { user_id, room_id, check_in, check_out } = req.body;
  try {
    const [rooms] = await pool.query('SELECT price, is_available FROM Rooms WHERE room_id = ?', [room_id]);
    if (rooms.length === 0 || !rooms[0].is_available) return res.status(400).json({ success: false, message: "Room unavailable" });

    const days = Math.ceil((new Date(check_out) - new Date(check_in)) / (1000 * 60 * 60 * 24));
    const totalAmount = rooms[0].price * (days > 0 ? days : 1);

    const [result] = await pool.query(`INSERT INTO Bookings (user_id, room_id, check_in, check_out, status) VALUES (?, ?, ?, ?, 'Booked')`, [user_id, room_id, check_in, check_out]);
    const bookingId = result.insertId;

    await pool.query(`INSERT INTO Payments (booking_id, amount, status) VALUES (?, ?, 'Paid')`, [bookingId, totalAmount]);
    await pool.query(`UPDATE Rooms SET is_available = FALSE WHERE room_id = ?`, [room_id]);

    res.json({ success: true, booking_id: bookingId, amount: totalAmount });
  } catch (err) {
    res.status(500).json({ success: false, message: "Booking failed" });
  }
});

// Feedback
app.get('/feedback/check/:bookingId', async (req, res) => {
  try {
    const [results] = await pool.query(`SELECT * FROM Feedback WHERE booking_id = ? LIMIT 1`, [req.params.bookingId]);
    res.json(results.length > 0 ? results[0] : null);
  } catch (err) {
    res.status(500).json({ error: "DB Error" });
  }
});

app.post('/feedback', async (req, res) => {
  const { user_id, hotel_id, booking_id, rating, comment } = req.body;
  
  if (!booking_id) {
    return res.status(400).json({ success: false, message: "Booking ID is required for feedback." });
  }

  const numRating = parseFloat(rating);
  try {
    console.log(`Processing feedback for booking_id: ${booking_id}`);
    
    // Check if feedback already exists for this booking
    const [existing] = await pool.query('SELECT feedback_id FROM Feedback WHERE booking_id = ?', [booking_id]);
    
    if (existing.length > 0) {
      console.log(`Updating existing feedback ${existing[0].feedback_id}`);
      await pool.query(`UPDATE Feedback SET rating = ?, comment = ? WHERE feedback_id = ?`, [numRating, comment, existing[0].feedback_id]);
      res.json({ success: true, message: "Feedback updated successfully!" });
    } else {
      console.log(`Creating new feedback for booking ${booking_id}`);
      await pool.query(`INSERT INTO Feedback (user_id, hotel_id, booking_id, rating, comment) VALUES (?, ?, ?, ?, ?)`, [user_id, hotel_id, booking_id, numRating, comment]);
      res.json({ success: true, message: "Feedback submitted successfully!" });
    }
  } catch (err) {
    console.error("Error processing feedback:", err);
    res.status(500).json({ 
      success: false, 
      message: "Server error while saving feedback.",
      error: err.message 
    });
  }
});

app.listen(5000, () => {
  console.log(`\x1b[32m%s\x1b[0m`, `-----------------------------------------`);
  console.log(`\x1b[36m%s\x1b[0m`, `🚀 Server is firing on all cylinders!`);
  console.log(`\x1b[33m%s\x1b[0m`, `🔗 Access your project here: http://localhost:5000`);
  console.log(`\x1b[32m%s\x1b[0m`, `-----------------------------------------`);
});


