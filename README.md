# 🚌 BusTrack Pro – Real-Time Transport Booking System

**BusTrack Pro** is a fully functional, role-based transport booking system designed for Nairobi’s public transport ecosystem. It enables passengers to book buses in real-time, drivers to share their live location, and administrators to manage routes, buses, and driver assignments – all within a beautifully designed, gold-themed interface.

---

## ✨ Features

### 👤 **User Roles**

| Role | Capabilities |
| :--- | :--- |
| **Passenger** | • Browse available routes • Book trips with fare display • Pay via M‑Pesa or Credit Card (demo) • View upcoming trips & booking history • Receive live driver broadcasts • Track assigned bus on map • Update profile (name, phone, photo) |
| **Driver** | • View assigned bus & route • Share live GPS location • Broadcast notifications to passengers on their route • See passenger count • View company routes & buses |
| **Admin** | • Manage users (assign drivers to buses & routes) • Create, edit, delete buses • Create, edit, delete routes (with departure date, time, fare) • Company‑based data isolation |

### 🗺️ **Live Map**

- Real-time bus tracking using **Leaflet.js + OpenStreetMap** (no API key required)
- "Locate Me" button to show your current position
- Demo buses animate when no driver is sharing
- Embedded Google Maps link for quick directions

### 💳 **Booking & Payment**

- Dynamic fare display based on selected route
- Payment modal with **M‑Pesa** and **Credit Card** options (demo only)
- Paid/unpaid status shown on passenger dashboard

### 🔔 **Notifications**

- Drivers broadcast messages to all passengers booked on their route
- Passengers receive live notifications (auto‑refresh every 5 seconds)

### 👤 **User Profile**

- View and update name, phone number, and profile picture
- Avatar shown in navbar and dashboard

### 🔐 **Security & Validation**

- Strong password enforcement (min 8 chars, uppercase, lowercase, digit, special char)
- Name: letters, spaces, hyphens only
- Phone: digits, spaces, `+`, `-`, `(`, `)`
- Login form auto‑clears on logout
- Role‑based dashboard access (protected routes)

---

## 🚀 Demo Accounts

To quickly test all roles, use these pre‑seeded accounts (automatically created on first load):

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@demo.com` | `Demo@123` |
| **Driver** | `driver@demo.com` | `Demo@123` |
| **Passenger** | `passenger@demo.com` | `Demo@123` |

> 💡 **Tip:** Login directly at the login page using any of these credentials. No registration required.

---

## 🛠️ Technologies Used

| Layer | Technology |
| :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript |
| **Styling** | Custom CSS with CSS Variables (Gold/Navy theme) |
| **Icons** | Font Awesome 6 |
| **Fonts** | Google Fonts (Playfair Display, Poppins) |
| **Map** | Leaflet.js + OpenStreetMap (CartoDB Dark Matter tiles) |
| **Data Storage** | Browser `localStorage` (client‑side persistence) |
| **Deployment** | Vercel / Netlify (static site hosting) |

---

## 📁 Project Structure
bustrack-website/
├── index.html # Main HTML (all pages)
├── style.css # Complete stylesheet
├── script.js # All JavaScript logic
└── images/
├── logo-gold.png # Your golden logo
└── bg-gold.jpg # Golden background image

## 🧰 Installation (Local Development)

1. **Clone the repository**

```bash
git clone https://github.com/your-username/bustrack-pro.git
cd bustrack-pro
