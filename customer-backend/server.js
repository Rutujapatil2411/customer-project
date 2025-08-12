//server.js
const express = require('express');
const mysql = require('mysql2/promise');
const multer = require('multer');
const path = require('path');
const fs = require('fs/promises');
const cors = require('cors');
const mime = require('mime');
const ExcelJS = require('exceljs'); 
const PDFDocument = require('pdfkit'); 
const cron = require('node-cron'); 
const nodemailer = require('nodemailer');  

const app = express();
const port = 3000;

// Middleware setup
app.use(express.json());
app.use(cors());
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        const uploadDir = path.join(__dirname, 'uploads');
        // Ensure the uploads directory exists
        fs.mkdir(uploadDir, { recursive: true }).then(() => {
            cb(null, uploadDir);
        }).catch(err => {
            console.error('Error creating uploads directory:', err);
            cb(err);
        });
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});
// Configure Multer with file size limits
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }
});
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ message: 'File is too large. Max size is 5MB.' });
    }
    next(err);
});

// Database connection pool
const pool = mysql.createPool({
    host: 'localhost', // Your MySQL host
    user: 'root',
    password: 'root',
    database: 'user_registration_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'patilrutuja1109@gmail.com',
        pass: 'fuwd bvlv ygyp qrtf'   
    }
});

async function sendEmail(to, subject, text) {
    try {
        const mailOptions = {
            from: 'patilrutuja1109@gmail.com', 
            to,
            subject,
            text,
        };
        await transporter.sendMail(mailOptions);
        console.log(`Email sent successfully to ${to}`);
        return true;
    } catch (error) {
        console.error(`Error sending email to ${to}:`, error);
        return false;
    }
}

// Function to handle the scheduled email task
async function runEmailTask() {
    console.log('Running scheduled task to send emails...');
    let connection;
    try {
        connection = await pool.getConnection();
        const [emailsToSend] = await connection.query(
            'SELECT * FROM email_info WHERE status = "N" ORDER BY created_at ASC'
        );

        for (const email_info of emailsToSend) {
            const subject = 'Welcome to Our Service!'; // Customize the email subject
            const text = `Dear Customer,
Thank you for registering with us. We're excited to have you on board!

Here are your registration details:
Customer ID: ${email_info.customer_id}
Email: ${email_info.customer_email}

Best regards,
The Company Team`; 

            const isSent = await sendEmail(email_info.customer_email, subject, text);
            
            if (isSent) {
                // Update the email status to 'Y' and set the sent_at timestamp
                await connection.query(
                    'UPDATE email_info SET status = "Y", sent_at = CURRENT_TIMESTAMP WHERE id = ?',
                    [email_info.id]
                );
            }
        }
    } catch (error) {
        console.error('Error in scheduled email task:', error);
    } finally {
        if (connection) connection.release();
    }
}

// Run the scheduled task every 10 minutes
cron.schedule('*/10 * * * *', runEmailTask);

// NEW: Manual endpoint to trigger the email sending task
app.get('/send-emails-now', async (req, res) => {
    await runEmailTask();
    res.status(200).json({ message: 'Email sending task has been triggered manually.' });
});


// NEW: Dedicated route for viewing files with correct Content-Type
app.get('/view-file/:filename', async (req, res) => {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, 'uploads', filename);

    try {
        await fs.access(filePath); // Check if file exists
        const mimeType = mime.getType(filePath);
        res.setHeader('Content-Type', mimeType || 'application/octet-stream'); // Set the correct MIME type
        res.sendFile(filePath);
    } catch (error) {
        console.error('Error serving file:', error);
        res.status(404).json({ message: 'File not found.' });
    }
});

// API endpoint to get all customers
app.get('/customers', async (req, res) => {
    try {
        const { search } = req.query; // FIX: Get the search query from the request
        let query = 'SELECT * FROM customers';
        const params = [];

        if (search) {
            query += ' WHERE customer_name LIKE ? OR pan_no LIKE ? OR customer_id LIKE ?';
            params.push(`%${search}%`, `%${search}%`, `%${search}%`);
        }

        const [rows] = await pool.query(query, params);
        res.status(200).json(rows);
    } catch (error) {
        console.error('Error fetching customers:', error);
        res.status(500).json({ message: 'Server error fetching customers.' });
    }
});

// NEW: API endpoint to export customers to PDF
app.get('/customers/export/pdf', async (req, res) => {
    try {
        // Ensure to get the latest data
        const [customers] = await pool.query('SELECT * FROM customers');
        const doc = new PDFDocument();
        const buffers = [];

        doc.on('data', buffers.push.bind(buffers));
        doc.on('end', () => {
            const pdfData = Buffer.concat(buffers);
            res.writeHead(200, {
                'Content-Length': Buffer.byteLength(pdfData),
                'Content-Type': 'application/pdf',
                'Content-Disposition': 'attachment;filename=customers.pdf',
            }).end(pdfData);
        });

        doc.text('Customer Master Data', { align: 'center', fontSize: 16 });
        doc.moveDown();

        const table = {
            headers: ['ID', 'Name', 'PAN', 'Mobile', 'Address'],
            rows: customers.map(c => [c.customer_id, c.customer_name, c.pan_no || 'N/A', c.mobile_no || 'N/A', c.address1 || 'N/A'])
        };

        const drawTable = (table, x, y) => {
            let startX = x;
            let startY = y;
            const rowHeight = 20;
            const colWidth = 100;

            doc.font('Helvetica-Bold').fontSize(10);
            table.headers.forEach((header, i) => {
                doc.text(header, startX + i * colWidth, startY);
            });
            doc.moveDown();
            startY += 20;

            doc.font('Helvetica').fontSize(9);
            table.rows.forEach((row, i) => {
                row.forEach((cell, j) => {
                    doc.text(cell, startX + j * colWidth, startY + i * rowHeight);
                });
            });
        };

        drawTable(table, 50, doc.y);

        doc.end();

    } catch (error) {
        console.error('Error exporting PDF:', error);
        res.status(500).json({ message: 'Server error exporting PDF.' });
    }
});

// NEW: API endpoint to export customers to Excel
app.get('/customers/export/excel', async (req, res) => {
    try {
        // Ensure to get the latest data
        const [customers] = await pool.query('SELECT * FROM customers');
        const workbook = new ExcelJS.Workbook();
        const worksheet = workbook.addWorksheet('Customers');

        worksheet.columns = [
            { header: 'ID', key: 'customer_id', width: 10 },
            { header: 'Name', key: 'customer_name', width: 30 },
            { header: 'Email', key: 'customer_email', width: 30 },
            { header: 'Mobile No', key: 'mobile_no', width: 20 },
            { header: 'PAN No', key: 'pan_no', width: 20 },
            { header: 'GST No', key: 'gst_no', width: 20 },
            { header: 'Address', key: 'address1', width: 40 },
            { header: 'Status', key: 'status', width: 10 },
        ];

        worksheet.addRows(customers);

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=customers.xlsx');

        await workbook.xlsx.write(res);
        res.end();

    } catch (error) {
        console.error('Error exporting Excel:', error);
        res.status(500).json({ message: 'Server error exporting Excel.' });
    }
});


// API endpoint to get a single customer by ID
app.get('/customers/:id', async (req, res) => {
    try {
        const [rows] = await pool.query('SELECT * FROM customers WHERE customer_id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Customer not found.' });
        }
        res.status(200).json(rows[0]);
    } catch (error) {
        console.error('Error fetching customer:', error);
        res.status(500).json({ message: 'Server error fetching customer.' });
    }
});

// NEW API endpoint to create a new customer and add to email_info table
app.post('/customers', upload.fields([
    { name: 'panFile', maxCount: 1 },
    { name: 'gstFile', maxCount: 1 }
]), async (req, res) => {
    let connection;
    try {
        const { customer_name, customer_email, mobile_no, address1, address2, address3, pan_no, gst_no } = req.body;
        const panFile = req.files.panFile ? path.join('uploads', req.files.panFile[0].filename) : null;
        const gstFile = req.files.gstFile ? path.join('uploads', req.files.gstFile[0].filename) : null;

        connection = await pool.getConnection();
        await connection.beginTransaction();

        // Insert into customers table
        const [customerResult] = await connection.execute(
            "INSERT INTO customers (customer_name, customer_email, mobile_no, address1, address2, address3, pan_no, gst_no, pan_file_path, gst_file_path, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')",
            [customer_name, customer_email, mobile_no, address1, address2, address3, pan_no, gst_no, panFile, gstFile]
        );
        const newCustomerId = customerResult.insertId;

        // Insert into email_info table with status 'N'
        await connection.execute(
            'INSERT INTO email_info (customer_id, customer_email, status) VALUES (?, ?, "N")',
            [newCustomerId, customer_email]
        );

        await connection.commit();
        res.status(201).json({ message: 'Customer created successfully and email record added!', customerId: newCustomerId });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }
        console.error('Error creating new customer:', error);
        res.status(500).json({ message: 'Server error creating customer.' });
    } finally {
        if (connection) {
            connection.release();
        }
    }
});

// A more robust duplicate check to prevent false positives with empty fields
app.post('/customers/check-duplicates', async (req, res) => {
    const { customer_email, mobile_no, pan_no, gst_no, exclude_customer_id } = req.body;

    // Build the query and parameters dynamically, only including non-empty fields.
    const duplicateChecks = [];
    const params = [];

    if (customer_email) {
        duplicateChecks.push('customer_email = ?');
        params.push(customer_email);
    }
    if (mobile_no) {
        duplicateChecks.push('mobile_no = ?');
        params.push(mobile_no);
    }
    if (pan_no) {
        duplicateChecks.push('pan_no = ?');
        params.push(pan_no);
    }
    if (gst_no) {
        duplicateChecks.push('gst_no = ?');
        params.push(gst_no);
    }

    // If no fields were provided for checking, we can't find duplicates.
    if (duplicateChecks.length === 0) {
        return res.status(200).json({ message: 'No fields provided for duplicate check.' });
    }

    let query = `SELECT COUNT(*) as count FROM customers WHERE (${duplicateChecks.join(' OR ')})`;
    // If we're updating a customer, we need to exclude their own ID from the check.
    if (exclude_customer_id) {
        query += ' AND customer_id != ?';
        params.push(exclude_customer_id);
    }

    try {
        const [rows] = await pool.query(query, params);
        if (rows[0].count > 0) {
            // Find which specific fields caused the duplicate
            const duplicateCheckResults = await pool.query(`
                SELECT
                    SUM(CASE WHEN customer_email = ? THEN 1 ELSE 0 END) as email_count,
                    SUM(CASE WHEN mobile_no = ? THEN 1 ELSE 0 END) as mobile_count,
                    SUM(CASE WHEN pan_no = ? THEN 1 ELSE 0 END) as pan_count,
                    SUM(CASE WHEN gst_no = ? THEN 1 ELSE 0 END) as gst_count
                FROM customers
                WHERE customer_id != ?
            `, [customer_email, mobile_no, pan_no, gst_no, exclude_customer_id || null]);
            const duplicateCounts = duplicateCheckResults[0][0];
            const duplicateFields = {};
            if (duplicateCounts.email_count > 0) {
                duplicateFields.customer_email = 'Email already exists';
            }
            if (duplicateCounts.mobile_count > 0) {
                duplicateFields.mobile_no = 'Mobile number already exists';
            }
            if (duplicateCounts.pan_count > 0) {
                duplicateFields.pan_no = 'PAN number already exists';
            }
            if (duplicateCounts.gst_count > 0) {
                duplicateFields.gst_no = 'GST number already exists';
            }

            return res.status(409).json({ message: 'Duplicate customer data found.', duplicates: duplicateFields });
        }
        res.status(200).json({ message: 'No duplicates found.' });
    } catch (error) {
        console.error('Error checking for duplicates:', error);
        res.status(500).json({ message: 'Server error during duplicate check.' });
    }
});


// API endpoint to update a customer
app.put('/customers/:id', upload.fields([
    { name: 'panFile', maxCount: 1 },
    { name: 'gstFile', maxCount: 1 }
]), async (req, res) => {
    const id = req.params.id;
    const { customer_name, customer_email, mobile_no, address1, address2, address3, pan_no, gst_no } = req.body;

    // Fetch current customer data to check for existing files
    const [existingCustomerRows] = await pool.query('SELECT pan_file_path, gst_file_path FROM customers WHERE customer_id = ?', [id]);

    const existingCustomer = existingCustomerRows[0];

    // Build update query dynamically
    let updateQuery = 'UPDATE customers SET ';
    const fieldsToUpdate = [];
    const updateParams = [];

    if (customer_name && customer_name !== '') { fieldsToUpdate.push('customer_name = ?'); updateParams.push(customer_name); }
    if (customer_email && customer_email !== '') { fieldsToUpdate.push('customer_email = ?'); updateParams.push(customer_email); }
    if (mobile_no && mobile_no !== '') { fieldsToUpdate.push('mobile_no = ?'); updateParams.push(mobile_no); }
    if (address1 && address1 !== '') { fieldsToUpdate.push('address1 = ?'); updateParams.push(address1); }
    if (address2 && address2 !== '') { fieldsToUpdate.push('address2 = ?'); updateParams.push(address2); }
    if (address3 && address3 !== '') { fieldsToUpdate.push('address3 = ?'); updateParams.push(address3); }

    // Pan and GST numbers can be updated to be empty
    fieldsToUpdate.push('pan_no = ?'); updateParams.push(pan_no || null);
    fieldsToUpdate.push('gst_no = ?'); updateParams.push(gst_no || null);

    // Handle new file uploads and delete old files
    if (req.files.panFile) {
        if (existingCustomer.pan_file_path) {
            await fs.unlink(path.join(__dirname, existingCustomer.pan_file_path)).catch(console.error);
        }
        fieldsToUpdate.push('pan_file_path = ?');
        updateParams.push(path.join('uploads', req.files.panFile[0].filename));
    }
    if (req.files.gstFile) {
        if (existingCustomer.gst_file_path) {
            await fs.unlink(path.join(__dirname, existingCustomer.gst_file_path)).catch(console.error);
        }
        fieldsToUpdate.push('gst_file_path = ?');
        updateParams.push(path.join('uploads', req.files.gstFile[0].filename));
    }

    if (fieldsToUpdate.length === 0) {
        return res.status(400).json({ message: 'No fields provided for update.' });
    }

    updateQuery += fieldsToUpdate.join(', ') + ' WHERE customer_id = ?';
    updateParams.push(id);
    try {
        const [result] = await pool.execute(updateQuery, updateParams);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Customer not found.' });
        }
        res.status(200).json({ message: 'Customer updated successfully!' });
    } catch (error) {
        console.error('Error updating customer:', error);
        res.status(500).json({ message: 'Server error updating customer.' });
    }
});

// API endpoint to delete a customer
app.delete('/customers/:id', async (req, res) => {
    try {
        // Fetch file paths before deleting the customer
        const [rows] = await pool.query('SELECT pan_file_path, gst_file_path FROM customers WHERE customer_id = ?', [req.params.id]);
        const customer = rows[0];

        const [result] = await pool.execute('DELETE FROM customers WHERE customer_id = ?', [req.params.id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Customer not found.' });
        }

        // Delete associated files from the file system
        if (customer && customer.pan_file_path) {
            await fs.unlink(path.join(__dirname, customer.pan_file_path)).catch(console.error);
        }
        if (customer && customer.gst_file_path) {
            await fs.unlink(path.join(__dirname, customer.gst_file_path)).catch(console.error);
        }

        res.status(200).json({ message: 'Customer deleted successfully!' });
    } catch (error) {
        console.error('Error deleting customer:', error);
        res.status(500).json({ message: 'Server error deleting customer.' });
    }
}); 

app.listen(port, () => {
    console.log(`Server is running on http://localhost:${port}`);
});
