async function checkRooms() {
  try {
    const response = await fetch('http://localhost:5000/rooms');
    const text = await response.text();
    console.log("Server responded with:", text.substring(0, 500));
  } catch (err) {
    console.error("Fetch error:", err);
  }
}
checkRooms();
