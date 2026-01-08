import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'crypto';
import { pool } from '../config/database';
import { AppError } from '../middleware/errorHandler';

const router = Router();

/* ================== ENV VALIDATION ================== */
if (!process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET is not defined');
}

const JWT_SECRET = process.env.JWT_SECRET;

/* ================== TOKEN CONFIG ================== */
const ACCESS_TOKEN_EXPIRES_IN = '15m';
const REFRESH_TOKEN_EXPIRES_IN = '7d';

/* ================== HELPERS ================== */
const generateAccessToken = (user: any) =>
  jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRES_IN }
  );

const generateRefreshToken = (user: any) =>
  jwt.sign(
    { id: user.id, type: 'refresh' },
    JWT_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRES_IN }
  );

const sanitizeUser = (user: any) => ({
  id: user.id,
  email: user.email,
  user_metadata: {
    full_name: user.name,
    role: user.role,
  },
});

/* ================== SIGN UP ================== */
router.post('/signup', async (req: Request, res: Response) => {
  const { email, password, fullName, role } = req.body;

  if (!email || !password || !fullName) {
    throw new AppError('Email, password, and full name are required', 400);
  }

  if (password.length < 8) {
    throw new AppError('Password must be at least 8 characters', 400);
  }

  const allowedRoles = ['traveler', 'planner'];
  const safeRole = allowedRoles.includes(role) ? role : 'traveler';

  const connection = await pool.getConnection();

  try {
    const [existing]: any = await connection.query(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );

    if (existing.length > 0) {
      throw new AppError('User already exists', 409);
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const userId = randomUUID();

    await connection.query(
      `INSERT INTO users (id, name, email, password, role)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, fullName, email, hashedPassword, safeRole]
    );

    const user = { id: userId, email, role: safeRole, name: fullName };

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    res.status(201).json({
      user: sanitizeUser(user),
      session: {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'bearer',
        expires_in: 900,
      },
    });
  } finally {
    connection.release();
  }
});

/* ================== SIGN IN ================== */
router.post('/signin', async (req: Request, res: Response) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new AppError('Email and password are required', 400);
  }

  const connection = await pool.getConnection();

  try {
    const [users]: any = await connection.query(
      'SELECT * FROM users WHERE email = ?',
      [email]
    );

    if (users.length === 0) {
      throw new AppError('Invalid credentials', 401);
    }

    const user = users[0];
    const valid = await bcrypt.compare(password, user.password);

    if (!valid) {
      throw new AppError('Invalid credentials', 401);
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);

    res.status(200).json({
      user: sanitizeUser(user),
      session: {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'bearer',
        expires_in: 900,
      },
    });
  } finally {
    connection.release();
  }
});

/* ================== REFRESH TOKEN ================== */
router.post('/refresh', async (req: Request, res: Response) => {
  const { refresh_token } = req.body;

  if (!refresh_token) {
    throw new AppError('Refresh token required', 400);
  }

  try {
    const decoded = jwt.verify(refresh_token, JWT_SECRET) as any;

    if (decoded.type !== 'refresh') {
      throw new AppError('Invalid refresh token', 401);
    }

    const connection = await pool.getConnection();
    try {
      const [users]: any = await connection.query(
        'SELECT id, name, email, role FROM users WHERE id = ?',
        [decoded.id]
      );

      if (users.length === 0) {
        throw new AppError('User not found', 404);
      }

      const user = users[0];
      const newAccessToken = generateAccessToken(user);

      res.json({
        access_token: newAccessToken,
        token_type: 'bearer',
        expires_in: 900,
      });
    } finally {
      connection.release();
    }
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }
});

/* ================== CURRENT USER ================== */
router.get('/user', async (req: Request, res: Response) => {
  const auth = req.headers.authorization;

  if (!auth?.startsWith('Bearer ')) {
    throw new AppError('Unauthorized', 401);
  }

  try {
    const token = auth.substring(7);
    const decoded = jwt.verify(token, JWT_SECRET) as any;

    const connection = await pool.getConnection();
    try {
      const [users]: any = await connection.query(
        'SELECT id, name, email, role FROM users WHERE id = ?',
        [decoded.id]
      );

      if (users.length === 0) {
        throw new AppError('User not found', 404);
      }

      res.json({ user: sanitizeUser(users[0]) });
    } finally {
      connection.release();
    }
  } catch {
    throw new AppError('Invalid or expired token', 401);
  }
});

router.post('/signout', (_req: Request, res: Response) => {

  res.json({ message: 'Signed out successfully' });
});

export default router;
