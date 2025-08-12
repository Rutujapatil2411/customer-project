# Customer Project

This project is a full-stack application with **frontend** and **backend** components.

## 📂 Project Structure

```plaintext
customer-project/
│
├── backend/              # Node.js + Express + MySQL backend
│   ├── server.js         # Main server file
│   ├── routes/           # API route handlers
│   ├── models/           # Database models
│   ├── controllers/      # API controllers
│   ├── config/           # Configuration files (DB, JWT, etc.)
│   └── package.json      # Backend dependencies
│
├── frontend/             # React Native (Expo) mobile app
│   ├── screens/          # App screens
│   ├── components/       # Reusable UI components
│   ├── navigation/       # Navigation setup
│   ├── App.js            # Entry point
│   └── package.json      # Frontend dependencies
│
└── README.md             # Project documentation



## 🚀 Features

- **Customer Management**: Add, update, delete, and view customers
- **PAN & GST File Upload**: Upload PDF/Image for PAN and GST documents
- **Secure Authentication**: JWT-based login and protected routes
- **Form Validation**: Email, phone, PAN, and GST number validation
- **Pagination**: Display customer list with pagination

---

## 🛠️ Tech Stack

### **Frontend**
- React Native (Expo)
- Axios (API requests)
- AsyncStorage (JWT storage)

### **Backend**
- Node.js
- Express.js
- MySQL
- JWT Authentication
- Bcrypt.js (password encryption)
- Multer (file upload)

---

## ⚙️ Installation & Setup

### **Backend**
```bash
cd backend
npm install
npm start
