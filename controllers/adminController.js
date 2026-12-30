import { collections, toObjectId } from '../config/db.js';

export async function getAllUsers(req, res) {
  try {
    const { role, search } = req.query;
    const filter = {};

    if (role && role !== 'all') {
      filter.role = new RegExp(`^${String(role).trim()}$`, 'i');
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: regex }, { email: regex }, { phone: regex }];
    }

    const users = await collections.users
      .find(filter, { projection: { password: 0 } })
      .sort({ createdAt: -1 })
      .toArray();

    return res.json({ success: true, data: users });
  } catch (error) {
    console.error('❌ [getAllUsers] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load users.' });
  }
}

export async function updateUserRole(req, res) {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const normalized = String(role || '').toUpperCase();

    if (!['USER', 'OPERATOR', 'ADMIN'].includes(normalized)) {
      return res.status(400).json({ success: false, message: 'Invalid role. Must be USER, OPERATOR, or ADMIN.' });
    }

    const objId = toObjectId(id);
    const query = objId ? { _id: objId } : { id: String(id) };

    const result = await collections.users.updateOne(query, {
      $set: { role: normalized, updatedAt: new Date() },
    });

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updated = await collections.users.findOne(query, { projection: { password: 0 } });
    return res.json({ success: true, message: `User role updated to ${normalized}.`, data: updated });
  } catch (error) {
    console.error('❌ [updateUserRole] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update user role.' });
  }
}

export async function toggleUserSuspension(req, res) {
  try {
    const { id } = req.params;
    const { isSuspended } = req.body;
    const objId = toObjectId(id);
    const query = objId ? { _id: objId } : { id: String(id) };

    const suspendedFlag = Boolean(isSuspended);
    const result = await collections.users.updateOne(query, {
      $set: { isSuspended: suspendedFlag, isBlocked: suspendedFlag, updatedAt: new Date() },
    });

    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const updated = await collections.users.findOne(query, { projection: { password: 0 } });
    return res.json({
      success: true,
      message: suspendedFlag ? 'User account suspended.' : 'User account reactivated.',
      data: updated,
    });
  } catch (error) {
    console.error('❌ [toggleUserSuspension] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update user status.' });
  }
}

export async function getAllDoctorsForAdmin(req, res) {
  try {
    const { status, search } = req.query;
    const filter = {};

    if (status && status !== 'all') {
      filter.verificationStatus = String(status).toUpperCase();
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: regex },
        { email: regex },
        { bmdcNumber: regex },
        { department: regex },
        { clinicAffiliation: regex },
      ];
    }

    const doctors = await collections.specialists.find(filter).sort({ createdAt: -1 }).toArray();
    return res.json({ success: true, data: doctors });
  } catch (error) {
    console.error('❌ [getAllDoctorsForAdmin] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load specialists.' });
  }
}

export async function updateDoctorVerification(req, res) {
  try {
    const { id } = req.params;
    const { verificationStatus, isVerified, isSuspended } = req.body;
    const docId = toObjectId(id);

    if (!docId) {
      return res.status(400).json({ success: false, message: 'Invalid doctor ID.' });
    }

    const updateFields = { updatedAt: new Date() };
    if (verificationStatus && ['PENDING', 'APPROVED', 'REJECTED'].includes(verificationStatus)) {
      updateFields.verificationStatus = verificationStatus;
      if (verificationStatus === 'APPROVED' && isVerified === undefined) {
        updateFields.isVerified = true;
      }
      if (verificationStatus === 'REJECTED') {
        updateFields.isVerified = false;
      }
    }
    if (isVerified !== undefined) updateFields.isVerified = Boolean(isVerified);
    if (isSuspended !== undefined) updateFields.isSuspended = Boolean(isSuspended);

    const result = await collections.specialists.updateOne({ _id: docId }, { $set: updateFields });
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: 'Specialist not found.' });
    }

    const updated = await collections.specialists.findOne({ _id: docId });
    return res.json({
      success: true,
      message: 'Specialist verification status updated.',
      data: updated,
    });
  } catch (error) {
    console.error('❌ [updateDoctorVerification] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update specialist status.' });
  }
}

export async function getAllBookingsForAdmin(req, res) {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { bookingRef: regex },
        { patientName: regex },
        { doctorName: regex },
        { department: regex },
      ];
    }

    const bookings = await collections.appointments.find(filter).sort({ createdAt: -1 }).toArray();
    return res.json({ success: true, data: bookings });
  } catch (error) {
    console.error('❌ [getAllBookingsForAdmin] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load bookings.' });
  }
}

export async function getAllTransactionsForAdmin(req, res) {
  try {
    const { status } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.paymentStatus = status;

    const transactions = await collections.payments.find(filter).sort({ timestamp: -1 }).toArray();
    return res.json({ success: true, data: transactions });
  } catch (error) {
    console.error('❌ [getAllTransactionsForAdmin] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load transactions.' });
  }
}
