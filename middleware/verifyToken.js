import jwt from 'jsonwebtoken';
import { collections, toObjectId } from '../config/db.js';

/**
 * Challenge 3: Role-Based Token Middleware — verifyAuth / verifyToken
 * Validates user identity via:
 *  1. Authorization: Bearer <token> (JWT signed with JWT_SECRET / BETTER_AUTH_SECRET, or BetterAuth session token)
 *  2. BetterAuth session cookie fallback
 * Rejects unauthenticated requests with 401 Unauthorized and suspended users with 403 Forbidden.
 */
export async function verifyToken(req, res, next) {
  try {
    let token = null;

    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      token = authHeader.slice(7).trim();
    }

    // Cookie fallback for BetterAuth session token
    if (!token && req.headers.cookie) {
      const cookies = Object.fromEntries(
        req.headers.cookie.split(';').map((part) => {
          const idx = part.indexOf('=');
          if (idx === -1) return [part.trim(), ''];
          return [part.slice(0, idx).trim(), decodeURIComponent(part.slice(idx + 1).trim())];
        })
      );
      const rawSession =
        cookies['__Secure-better-auth.session_token'] ||
        cookies['better-auth.session_token'];
      if (rawSession) {
        token = rawSession.split('.')[0];
      }
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Missing or malformed authentication token.',
      });
    }

    let userId = null;
    let userEmail = null;

    // Approach A: Verify standard JWT
    const secrets = [process.env.JWT_SECRET, process.env.BETTER_AUTH_SECRET].filter(Boolean);
    for (const secret of secrets) {
      try {
        const decoded = jwt.verify(token, secret);
        if (decoded && (decoded.sub || decoded.id || decoded.userId)) {
          userId = decoded.sub || decoded.id || decoded.userId;
          userEmail = decoded.email || null;
          break;
        }
      } catch {
        // Continue to next secret or session lookup
      }
    }

    // Approach B: Verify BetterAuth session in MongoDB 'session' collection
    if (!userId) {
      const sessionDoc = await collections.sessions.findOne({ token });
      if (sessionDoc) {
        if (sessionDoc.expiresAt && new Date(sessionDoc.expiresAt).getTime() < Date.now()) {
          return res.status(401).json({
            success: false,
            message: 'Unauthorized: Session has expired. Please sign in again.',
          });
        }
        userId = sessionDoc.userId;
      }
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Invalid or expired authentication token.',
      });
    }

    // Load user document from MongoDB
    let user = null;
    const objId = toObjectId(userId);
    if (objId) {
      user = await collections.users.findOne({ _id: objId });
    }
    if (!user) {
      user = await collections.users.findOne({ id: String(userId) });
    }
    if (!user && userEmail) {
      user = await collections.users.findOne({ email: userEmail.toLowerCase() });
    }

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: User account not found.',
      });
    }

    if (user.isSuspended === true || user.isBlocked === true || user.banned === true) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Your account has been suspended by an administrator.',
      });
    }

    req.user = {
      ...user,
      _id: user._id,
      userId: String(user._id),
      role: (user.role || 'USER').toUpperCase(),
    };
    next();
  } catch (error) {
    console.error('❌ [verifyToken] Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during authentication verification.',
    });
  }
}

export const verifyAuth = verifyToken;
