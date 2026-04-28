-- CREATE DATABASE
DROP DATABASE IF EXISTS hotel_booking;
CREATE DATABASE hotel_booking;
USE hotel_booking;

-- USERS TABLE
CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100) UNIQUE,
    password VARCHAR(100) NOT NULL,
    is_admin BOOLEAN DEFAULT FALSE
);

-- HOTELS TABLE
CREATE TABLE Hotels (
    hotel_id INT AUTO_INCREMENT PRIMARY KEY,
    hotel_name VARCHAR(100) NOT NULL,
    street VARCHAR(100) DEFAULT 'Main St',
    city VARCHAR(100) DEFAULT 'New York',
    rating FLOAT DEFAULT 0,
    image_url TEXT
);

-- ROOMS TABLE
CREATE TABLE Rooms (
    room_id INT AUTO_INCREMENT PRIMARY KEY,
    hotel_id INT,
    room_type VARCHAR(50),
    price DECIMAL(10,2),
    image_url TEXT NOT NULL,
    is_available BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (hotel_id) REFERENCES Hotels(hotel_id) ON DELETE CASCADE
);

-- BOOKINGS TABLE
CREATE TABLE Bookings (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    room_id INT,
    check_in DATE,
    check_out DATE,
    status VARCHAR(20),
    FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (room_id) REFERENCES Rooms(room_id) ON DELETE CASCADE
);

-- PAYMENTS TABLE
CREATE TABLE Payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT,
    amount DECIMAL(10,2),
    status VARCHAR(20),
    FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id) ON DELETE CASCADE
);

-- FEEDBACK TABLE
CREATE TABLE Feedback (
    feedback_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT,
    hotel_id INT,
    booking_id INT UNIQUE,
    rating FLOAT,
    comment TEXT,
    FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE,
    FOREIGN KEY (hotel_id) REFERENCES Hotels(hotel_id) ON DELETE CASCADE,
    FOREIGN KEY (booking_id) REFERENCES Bookings(booking_id) ON DELETE CASCADE
);

-- INSERT SAMPLE USERS
INSERT INTO Users (name, email, password, is_admin) VALUES
('Ganesh Reddy', 'ganesh@gmail.com', '123', TRUE),
('Rahul Sharma', 'rahul@gmail.com', '123', FALSE),
('Priya Singh', 'priya@gmail.com', '123', FALSE);

-- INSERT HOTELS
INSERT INTO Hotels (hotel_name, street, city, rating) VALUES
('Taj Banjara', 'Road No. 1', 'Hyderabad', 4.5),
('ITC Kohenur', 'Knowledge City', 'Hyderabad', 4.7),
('The Leela Palace', 'Chanakyapuri', 'Delhi', 4.6),
('Radisson Blu', 'Outer Ring Road', 'Bangalore', 4.3),
('Marriott Whitefield', 'Whitefield Main Rd', 'Bangalore', 4.4);

-- INSERT ROOMS
INSERT INTO Rooms (hotel_id, room_type, price, image_url) VALUES
(1, 'Deluxe', 2500, '/uploads/room-placeholder.png'),
(1, 'Suite', 4500, '/uploads/room-placeholder.png'),

(2, 'Executive', 4000, '/uploads/room-placeholder.png'),
(2, 'Suite', 6000, '/uploads/room-placeholder.png'),

(3, 'Deluxe', 5000, '/uploads/room-placeholder.png'),
(3, 'Suite', 8000, '/uploads/room-placeholder.png'),

(4, 'Standard', 2000, '/uploads/room-placeholder.png'),
(4, 'Deluxe', 3500, '/uploads/room-placeholder.png'),

(5, 'Standard', 2200, '/uploads/room-placeholder.png'),
(5, 'Suite', 5500, '/uploads/room-placeholder.png');

-- INSERT BOOKINGS
INSERT INTO Bookings (user_id, room_id, check_in, check_out, status) VALUES
(1, 1, '2026-04-01', '2026-04-03', 'Booked'),
(2, 3, '2026-04-05', '2026-04-07', 'Completed'),
(3, 5, '2026-04-10', '2026-04-12', 'Cancelled');

-- INSERT PAYMENTS
INSERT INTO Payments (booking_id, amount, status) VALUES
(1, 5000, 'Paid'),
(2, 8000, 'Paid'),
(3, 0, 'Refunded');

-- INSERT FEEDBACK
INSERT INTO Feedback (user_id, hotel_id, rating, comment) VALUES
(1, 1, 5, 'Excellent service and clean rooms'),
(2, 2, 4.5, 'Great stay, very comfortable'),
(3, 3, 4, 'Good but slightly expensive');

