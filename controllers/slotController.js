import { collections, toObjectId } from '../config/db.js';

function timeToMinutes(timeStr) {
  const [h, m] = String(timeStr || '').split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

async function resolveOperatorSpecialist(user) {
  let specialist = await collections.specialists.findOne({
    $or: [{ userId: user.userId }, { email: user.email }],
  });

  if (!specialist) {
    const newDoc = {
      userId: user.userId,
      name: user.name || 'Dr. Specialist',
      email: user.email,
      image: user.image || '',
      department: user.department || 'General Medicine',
      specialty: user.specialty || 'Consultant Physician',
      bmdcNumber: user.bmdcNumber || '',
      clinicAffiliation: user.clinicAffiliation || 'AuraCare Telehealth Clinic',
      city: user.city || 'Dhaka',
      consultationFee: Number(user.consultationFee) || 1200,
      experienceYears: 5,
      qualifications: ['MBBS'],
      languages: ['English', 'Bengali'],
      bio: '',
      isVerified: false,
      verificationStatus: 'PENDING',
      isSuspended: false,
      rating: 0,
      reviewCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const res = await collections.specialists.insertOne(newDoc);
    specialist = { ...newDoc, _id: res.insertedId };
  }
  return specialist;
}

/**
 * Challenge 2 (Slot Collision Guard):
 * Prevent creating overlapping or duplicate slots for the same doctor on the same date.
 * Automatically injects doctorId, doctorName, and clinicAffiliation from authenticated token.
 */
export async function createSlot(req, res) {
  try {
    const { date, startTime, endTime, consultationFee, mode = 'Online' } = req.body;

    if (!date || !startTime || !endTime) {
      return res.status(400).json({
        success: false,
        message: 'Date, start time, and end time are required.',
      });
    }

    const newStart = timeToMinutes(startTime);
    const newEnd = timeToMinutes(endTime);
    if (newStart === null || newEnd === null || newEnd <= newStart) {
      return res.status(400).json({
        success: false,
        message: 'Invalid time range: end time must be later than start time.',
      });
    }

    const specialist = await resolveOperatorSpecialist(req.user);
    const doctorId = String(specialist._id);

    // Check for overlapping slots on the same date for this doctor
    const existingSlots = await collections.slots
      .find({ doctorId, date: String(date).trim() })
      .toArray();

    const hasCollision = existingSlots.some((slot) => {
      const existingStart = timeToMinutes(slot.startTime);
      const existingEnd = timeToMinutes(slot.endTime);
      if (existingStart === null || existingEnd === null) return false;
      return newStart < existingEnd && newEnd > existingStart;
    });

    if (hasCollision) {
      return res.status(409).json({
        success: false,
        message:
          'Slot collision detected: You already have a consultation slot overlapping this date and time window.',
      });
    }

    const newSlot = {
      // Security rule: automatically injected from authenticated operator session
      doctorId,
      doctorUserId: req.user.userId,
      doctorName: specialist.name,
      clinicAffiliation: specialist.clinicAffiliation,
      department: specialist.department,
      date: String(date).trim(),
      startTime: String(startTime).trim(),
      endTime: String(endTime).trim(),
      consultationFee: Math.max(100, Number(consultationFee) || specialist.consultationFee || 1200),
      mode: mode === 'In-Person' ? 'In-Person' : 'Online',
      isBooked: false,
      bookedAppointmentId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collections.slots.insertOne(newSlot);

    return res.status(201).json({
      success: true,
      message: 'Consultation slot created successfully.',
      data: { ...newSlot, _id: result.insertedId },
    });
  } catch (error) {
    console.error('❌ [createSlot] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create consultation slot.' });
  }
}

export async function getMySlots(req, res) {
  try {
    const specialist = await resolveOperatorSpecialist(req.user);
    const slots = await collections.slots
      .find({ doctorId: String(specialist._id) })
      .sort({ date: 1, startTime: 1 })
      .toArray();

    return res.json({ success: true, data: slots });
  } catch (error) {
    console.error('❌ [getMySlots] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch consultation slots.' });
  }
}

export async function getDoctorSlots(req, res) {
  try {
    const { doctorId } = req.params;
    const todayStr = new Date().toISOString().split('T')[0];

    const slots = await collections.slots
      .find({
        doctorId: String(doctorId),
        date: { $gte: todayStr },
      })
      .sort({ date: 1, startTime: 1 })
      .toArray();

    return res.json({ success: true, data: slots });
  } catch (error) {
    console.error('❌ [getDoctorSlots] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load doctor slots.' });
  }
}

export async function updateSlot(req, res) {
  try {
    const { id } = req.params;
    const slotId = toObjectId(id);
    if (!slotId) {
      return res.status(400).json({ success: false, message: 'Invalid slot ID.' });
    }

    const specialist = await resolveOperatorSpecialist(req.user);
    const existing = await collections.slots.findOne({ _id: slotId });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Slot not found.' });
    }
    if (existing.doctorId !== String(specialist._id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: You do not own this slot.' });
    }
    if (existing.isBooked) {
      return res.status(409).json({
        success: false,
        message: 'Cannot modify a slot that already has a confirmed booking.',
      });
    }

    const date = req.body.date ? String(req.body.date).trim() : existing.date;
    const startTime = req.body.startTime ? String(req.body.startTime).trim() : existing.startTime;
    const endTime = req.body.endTime ? String(req.body.endTime).trim() : existing.endTime;

    const newStart = timeToMinutes(startTime);
    const newEnd = timeToMinutes(endTime);
    if (newStart === null || newEnd === null || newEnd <= newStart) {
      return res.status(400).json({
        success: false,
        message: 'Invalid time range: end time must be later than start time.',
      });
    }

    // Collision guard excluding current slot
    const siblingSlots = await collections.slots
      .find({
        doctorId: String(specialist._id),
        date,
        _id: { $ne: slotId },
      })
      .toArray();

    const hasCollision = siblingSlots.some((slot) => {
      const sStart = timeToMinutes(slot.startTime);
      const sEnd = timeToMinutes(slot.endTime);
      return sStart !== null && sEnd !== null && newStart < sEnd && newEnd > sStart;
    });

    if (hasCollision) {
      return res.status(409).json({
        success: false,
        message: 'Slot collision detected: Another slot already overlaps this time window.',
      });
    }

    const updateFields = {
      date,
      startTime,
      endTime,
      consultationFee:
        req.body.consultationFee !== undefined
          ? Math.max(100, Number(req.body.consultationFee) || existing.consultationFee)
          : existing.consultationFee,
      mode: req.body.mode === 'In-Person' ? 'In-Person' : req.body.mode === 'Online' ? 'Online' : existing.mode,
      updatedAt: new Date(),
    };

    await collections.slots.updateOne({ _id: slotId }, { $set: updateFields });
    const updated = await collections.slots.findOne({ _id: slotId });

    return res.json({
      success: true,
      message: 'Consultation slot updated.',
      data: updated,
    });
  } catch (error) {
    console.error('❌ [updateSlot] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update slot.' });
  }
}

export async function deleteSlot(req, res) {
  try {
    const { id } = req.params;
    const slotId = toObjectId(id);
    if (!slotId) {
      return res.status(400).json({ success: false, message: 'Invalid slot ID.' });
    }

    const specialist = await resolveOperatorSpecialist(req.user);
    const existing = await collections.slots.findOne({ _id: slotId });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Slot not found.' });
    }
    if (existing.doctorId !== String(specialist._id)) {
      return res.status(403).json({ success: false, message: 'Forbidden: You do not own this slot.' });
    }
    if (existing.isBooked) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete a slot that has an active booking.',
      });
    }

    await collections.slots.deleteOne({ _id: slotId });
    return res.json({ success: true, message: 'Consultation slot deleted successfully.' });
  } catch (error) {
    console.error('❌ [deleteSlot] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete slot.' });
  }
}
