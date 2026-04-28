const fs = require('fs');

fs.writeFileSync('test.png', 'fake image');

async function testAddRoom() {
  const fileBuffer = fs.readFileSync('test.png');
  const fileBlob = new Blob([fileBuffer], { type: 'image/png' });
  const form = new FormData();
  form.append('hotel_id', '1');
  form.append('room_type', 'Test Room');
  form.append('price', '150');
  form.append('image', fileBlob, 'test.png');

  try {
    const response = await fetch('http://localhost:5000/admin/room', {
      method: 'POST',
      body: form
    });
    const result = await response.json();
    console.log("Add Room Result:", result);
  } catch (err) {
    console.error("Fetch error:", err);
  }
}

testAddRoom();
