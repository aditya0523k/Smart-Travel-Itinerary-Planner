import mysql from 'mysql2/promise';
import dotenv from 'dotenv';

dotenv.config();

/* ================== ENV VALIDATION ================== */
if (
  !process.env.DB_HOST ||
  !process.env.DB_USER ||
  !process.env.DB_PASSWORD ||
  !process.env.DB_NAME
) {
  throw new Error('Database environment variables are not fully defined');
}

/* ================== CONNECTION POOL ================== */
export const pool = mysql.createPool({
  host: process.env.DB_HOST,          // use 127.0.0.1
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,  // NO hardcoding
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT) || 3306,

  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,

  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
});

/* ================== TEST CONNECTION ================== */
export const testConnection = async () => {
  try {
    const connection = await pool.getConnection();
    console.log('✅ MySQL database connected successfully');
    connection.release();
  } catch (error) {
    console.error('❌ MySQL connection failed:', error);
    throw error;
  }
};
