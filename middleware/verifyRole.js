/**
 * Challenge 3: Role-Based Access Control Middleware
 * Roles: ADMIN | OPERATOR (Doctor/Clinic) | USER (Patient)
 */

export function requireRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => String(r).toUpperCase());

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized: Authentication required.',
      });
    }

    const userRole = String(req.user.role || 'USER').toUpperCase();
    if (!normalizedAllowed.includes(userRole)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: Access restricted to ${normalizedAllowed.join(' or ')} role(s).`,
      });
    }

    next();
  };
}

export const verifyAdmin = requireRole('ADMIN');
export const verifyOperator = requireRole('OPERATOR');
export const verifyPatient = requireRole('USER');
export const verifyOperatorOrAdmin = requireRole('OPERATOR', 'ADMIN');
