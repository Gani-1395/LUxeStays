const fetch = require('node-fetch');
const FormData = require('form-data');

async function testAddHotel() {
  try {
    const fd = new FormData();
    fd.append('hotel_name', 'Test Hotel');
    fd.append('street', 'Test Street');
    fd.append('city', 'Test City');
    fd.append('rating', '4.5');
    
    const res = await fetch('http://localhost:5000/admin/hotel', {
      method: 'POST',
      body: fd
    });
    
    const text = await res.text();
    console.log("Status:", res.status);
    console.log("Body:", text);
  } catch (err) {
    console.error("Error:", err);
  }
}

testAddHotel();
