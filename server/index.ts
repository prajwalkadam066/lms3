import express from 'express';
import cors from 'cors';
import mysql from 'mysql2/promise';
import { createServer } from "http";
import { setupVite } from "./vite";

const app = express();
const server = createServer(app);
const PORT = parseInt(process.env.PORT || '5013', 10);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database configuration for MySQL (XAMPP phpMyAdmin)
const dbConfig = {
  host: process.env.MYSQL_HOST || 'localhost',
  port: parseInt(process.env.MYSQL_PORT || '3306', 10),
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'cybaemtechin_lms',
  charset: 'utf8mb4',
  connectTimeout: 10000,
};

let db: mysql.Pool;

// Initialize database connection
async function initDatabase() {
  try {
    db = mysql.createPool({
      host: dbConfig.host,
      port: dbConfig.port,
      user: dbConfig.user,
      password: dbConfig.password,
      database: dbConfig.database,
      charset: dbConfig.charset,
      connectionLimit: 10,
      queueLimit: 0
    });

    // Test the connection
    const connection = await db.getConnection();
    console.log('✅ Connected to MySQL database (phpMyAdmin)');
    console.log(`   Host: ${dbConfig.host}:${dbConfig.port}`);
    console.log(`   Database: ${dbConfig.database}`);
    connection.release();
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    console.error(`   Host: ${dbConfig.host}:${dbConfig.port}`);
    console.error(`   Database: ${dbConfig.database}`);
    console.warn('⚠️  Server will continue without database connection.');
    console.warn('   Please start your MySQL server or configure database credentials.');
  }
}

// Health check endpoints (support both /api and /lms/api)
app.get('/api', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'API is running',
    timestamp: new Date().toISOString()
  });
});

app.get('/lms/api', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'API is running',
    timestamp: new Date().toISOString()
  });
});

// Auth endpoints
app.post('/lms/api/auth/login', async (req, res) => {
  try {
    const { username, password, email } = req.body;
    
    // Support both username and email login
    const loginField = email || username;
    
    if (!loginField || !password) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email/Username and password are required' 
      });
    }

    // Query user from database
    const [rows] = await db.execute(
      'SELECT * FROM users WHERE email = ? AND password = ?',
      [loginField, password]
    );

    const users = rows as any[];
    
    if (users.length === 0) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    const user = users[0];
    res.json({
      success: true,
      message: 'Login successful',
      user: {
        id: user.id,
        email: user.email,
        role: user.role
      },
      token: 'session_token_' + user.id
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Legacy /api/auth/login for backward compatibility
app.post('/api/auth/login', async (req, res) => {
  try {
    console.log('🔐 Login attempt received:', { body: req.body });
    const { username, password, email } = req.body;
    
    // Support both username and email login
    const loginField = email || username;
    
    console.log('🔐 Login field:', loginField, 'Password length:', password?.length);
    
    if (!loginField || !password) {
      console.log('❌ Missing credentials');
      return res.status(400).json({ 
        success: false, 
        message: 'Email/Username and password are required' 
      });
    }

    if (!db) {
      console.log('❌ Database not connected');
      return res.status(500).json({ 
        success: false, 
        message: 'Database not available' 
      });
    }

    // Query user from database  
    console.log('🔍 Querying database for email:', loginField);
    const [rows] = await db.execute(
      'SELECT * FROM users WHERE email = ? AND password = ?',
      [loginField, password]
    );

    const users = rows as any[];
    
    if (users.length === 0) {
      return res.status(401).json({ 
        success: false, 
        message: 'Invalid credentials' 
      });
    }

    const user = users[0];
    res.json({
      success: true,
      message: 'Login successful',
      data: {
        id: user.id,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Get user profile
app.get('/api/auth/me', async (req, res) => {
  try {
    // For now, return a test user - in production, this would validate JWT token
    res.json({
      success: true,
      data: {
        id: 1,
        username: 'admin',
        email: 'admin@example.com',
        role: 'admin'
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Licenses endpoints
app.get('/api/licenses', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM licenses ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Get licenses error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Clients endpoints
app.get('/api/clients', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM clients ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Get clients error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// /lms/api versions of all endpoints
app.get('/lms/api/auth/me', async (req, res) => {
  try {
    res.json({
      success: true,
      data: {
        id: 1,
        username: 'admin',
        email: 'admin@example.com',
        role: 'admin'
      }
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

app.get('/lms/api/licenses', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM licenses ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Get licenses error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

app.get('/lms/api/clients', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT * FROM clients ORDER BY created_at DESC'
    );

    res.json({
      success: true,
      data: rows
    });
  } catch (error) {
    console.error('Get clients error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

app.get('/lms/api/dashboard/stats', async (req, res) => {
  try {
    // Get basic stats
    const [totalLicensesResult] = await db.execute(
      'SELECT COUNT(*) as count FROM licenses'
    );
    
    const [totalClientsResult] = await db.execute(
      'SELECT COUNT(*) as count FROM clients'
    );
    
    const [activeLicensesResult] = await db.execute(
      'SELECT COUNT(*) as count FROM licenses WHERE status = "active"'
    );
    
    const [expiredLicensesResult] = await db.execute(
      'SELECT COUNT(*) as count FROM licenses WHERE status = "expired"'
    );

    const totalLicenses = (totalLicensesResult as any[])[0];
    const totalClients = (totalClientsResult as any[])[0];
    const activeLicenses = (activeLicensesResult as any[])[0];
    const expiredLicenses = (expiredLicensesResult as any[])[0];

    res.json({
      success: true,
      data: {
        totalLicenses: totalLicenses.count,
        totalClients: totalClients.count,
        activeLicenses: activeLicenses.count,
        expiredLicenses: expiredLicenses.count
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Dashboard stats endpoint
app.get('/api/dashboard/stats', async (req, res) => {
  try {
    // Get basic stats
    const [totalLicensesResult] = await db.execute(
      'SELECT COUNT(*) as count FROM licenses'
    );
    
    const [totalClientsResult] = await db.execute(
      'SELECT COUNT(*) as count FROM clients'
    );
    
    const [activeLicensesResult] = await db.execute(
      'SELECT COUNT(*) as count FROM licenses WHERE status = "active"'
    );
    
    const [expiredLicensesResult] = await db.execute(
      'SELECT COUNT(*) as count FROM licenses WHERE status = "expired"'
    );

    const totalLicenses = (totalLicensesResult as any[])[0];
    const totalClients = (totalClientsResult as any[])[0];
    const activeLicenses = (activeLicensesResult as any[])[0];
    const expiredLicenses = (expiredLicensesResult as any[])[0];

    res.json({
      success: true,
      data: {
        totalLicenses: totalLicenses.count,
        totalClients: totalClients.count,
        activeLicenses: activeLicenses.count,
        expiredLicenses: expiredLicenses.count
      }
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Internal server error' 
    });
  }
});

// Start server
async function startServer() {
  try {
    await initDatabase();
    
    // Setup Vite in development
    if (process.env.NODE_ENV !== "production") {
      await setupVite(app, server);
    } else {
      // In production, serve static files
      app.use(express.static("dist"));
    }
    
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 Server running on http://0.0.0.0:${PORT}`);
      console.log(`📊 API endpoints available at http://0.0.0.0:${PORT}/lms/api`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

startServer();