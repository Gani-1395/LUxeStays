const mysql = require('mysql2');
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'Gan@2006',
  database: 'hotel_booking'
});
db.query('SELECT * FROM Rooms', (err, result) => {
  if(err) console.error(err);
  else console.log(result.length, "rooms found");
  process.exit();
});
