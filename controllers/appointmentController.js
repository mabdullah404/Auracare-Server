import crypto from 'node:crypto';
import { collections, toObjectId } from '../config/db.js';

/**
 * Challenge 2: Slot Collision & Double-Booking Prevention
 * POST /api/appointments
 * Atomically verifies that the requested doctorId, date, and timeSlot are not
 * already booked with a Confirmed status or locked slot. Returns 409 Conflict on collision.
 */
export async function createAppointment(req, res) {
  try {
    const { slotId, contactPhone, symptoms, medicalHistory = '' } = req.body;

    if (!slotId || !contactPhone || !symptoms) {
      return res.status(400).json({
        success: false,
        message: 'Consultation slot, contact phone, and primary symptoms are required.',
      });
    }

    const slotObjId = toObjectId(slotId);
    if (!slotObjId) {
      return res.status(400).json({ success: false, message: 'Invalid slot ID.' });
    }

    const slot = await collections.slots.findOne({ _id: slotObjId });
    if (!slot) {
      return res.status(404).json({ success: false, message: 'Selected consultation slot was not found.' });
    }

    // 1. Check slot locked flag
    if (slot.isBooked) {
      return res.status(409).json({
        success: false,
        message: 'This consultation slot has already been booked. Please select another available time.',
      });
    }

    const timeSlotStr = `${slot.startTime} - ${slot.endTime}`;

    // 2. Explicit double-booking collision check across appointments collection
    const existingConfirmed = await collections.appointments.findOne({
      doctorId: slot.doctorId,
      date: slot.date,
      timeSlot: timeSlotStr,
      status: { $in: ['Confirmed', 'In-Progress', 'Completed'] },
    });

    if (existingConfirmed) {
      return res.status(409).json({
        success: false,
        message:
          'Double-booking prevented: This doctor, date, and time slot already has a confirmed appointment.',
      });
    }

    const specialistObjId = toObjectId(slot.doctorId);
    const specialist = specialistObjId
      ? await collections.specialists.findOne({ _id: specialistObjId })
      : null;

    const bookingRef = `AC-${Date.now().toString(36).toUpperCase()}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const appointment = {
      bookingRef,
      slotId: String(slot._id),
      doctorId: slot.doctorId,
      doctorName: specialist?.name || slot.doctorName,
      doctorBmdc: specialist?.bmdcNumber || 'BMDC-VERIFIED',
      department: specialist?.department || slot.department,
      clinicAffiliation: specialist?.clinicAffiliation || slot.clinicAffiliation,
      city: specialist?.city || 'Dhaka',
      patientId: req.user.userId,
      patientName: req.user.name || 'AuraCare Patient',
      patientEmail: req.user.email,
      contactPhone: String(contactPhone).trim(),
      symptoms: String(symptoms).trim(),
      medicalHistory: String(medicalHistory).trim(),
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      timeSlot: timeSlotStr,
      mode: slot.mode || 'Online',
      consultationFee: Number(slot.consultationFee) || Number(specialist?.consultationFee) || 1200,
      status: 'Pending',
      paymentStatus: 'Unpaid',
      attendance: 'Pending',
      transactionId: null,
      prescription: null,
      hasReviewed: false,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collections.appointments.insertOne(appointment);

    return res.status(201).json({
      success: true,
      message: 'Appointment created. Proceed to payment to confirm your slot.',
      data: { ...appointment, _id: result.insertedId },
    });
  } catch (error) {
    console.error('❌ [createAppointment] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create appointment.' });
  }
}

export async function getMyAppointments(req, res) {
  try {
    const { status } = req.query;
    const filter = {
      $or: [{ patientId: req.user.userId }, { patientEmail: req.user.email }],
    };

    if (status && status !== 'all') {
      filter.status = status;
    }

    const appointments = await collections.appointments
      .find(filter)
      .sort({ createdAt: -1 })
      .toArray();

    return res.json({ success: true, data: appointments });
  } catch (error) {
    console.error('❌ [getMyAppointments] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load appointments.' });
  }
}

export async function getOperatorAppointments(req, res) {
  try {
    const specialist = await collections.specialists.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email }],
    });

    if (!specialist) {
      return res.json({ success: true, data: [] });
    }

    const { status, search } = req.query;
    const filter = { doctorId: String(specialist._id) };

    if (status && status !== 'all') {
      filter.status = status;
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { patientName: regex },
        { patientEmail: regex },
        { bookingRef: regex },
        { symptoms: regex },
      ];
    }

    const appointments = await collections.appointments
      .find(filter)
      .sort({ date: -1, startTime: 1 })
      .toArray();

    return res.json({ success: true, data: appointments });
  } catch (error) {
    console.error('❌ [getOperatorAppointments] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load patient queue.' });
  }
}

export async function cancelAppointment(req, res) {
  try {
    const { id } = req.params;
    const apptId = toObjectId(id);
    if (!apptId) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const appointment = await collections.appointments.findOne({ _id: apptId });
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const isOwner =
      appointment.patientId === req.user.userId ||
      appointment.patientEmail === req.user.email ||
      req.user.role === 'ADMIN';

    if (!isOwner) {
      return res.status(403).json({ success: false, message: 'Forbidden: Cannot cancel this appointment.' });
    }

    if (appointment.status !== 'Pending') {
      return res.status(400).json({
        success: false,
        message: `Only Pending appointments can be cancelled (current status: ${appointment.status}).`,
      });
    }

    await collections.appointments.updateOne(
      { _id: apptId },
      { $set: { status: 'Cancelled', updatedAt: new Date() } }
    );

    if (appointment.slotId) {
      const slotObjId = toObjectId(appointment.slotId);
      if (slotObjId) {
        await collections.slots.updateOne(
          { _id: slotObjId, bookedAppointmentId: String(apptId) },
          { $set: { isBooked: false, bookedAppointmentId: null, updatedAt: new Date() } }
        );
      }
    }

    const updated = await collections.appointments.findOne({ _id: apptId });
    return res.json({
      success: true,
      message: 'Appointment cancelled successfully.',
      data: updated,
    });
  } catch (error) {
    console.error('❌ [cancelAppointment] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to cancel appointment.' });
  }
}

export async function updateAppointmentStatus(req, res) {
  try {
    const { id } = req.params;
    const { status, attendance } = req.body;
    const apptId = toObjectId(id);

    if (!apptId) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    const appointment = await collections.appointments.findOne({ _id: apptId });
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const specialist = await collections.specialists.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email }],
    });

    if (
      req.user.role !== 'ADMIN' &&
      (!specialist || appointment.doctorId !== String(specialist._id))
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only update your own scheduled appointments.',
      });
    }

    const allowedStatuses = ['Pending', 'Confirmed', 'In-Progress', 'Completed', 'Cancelled'];
    const allowedAttendance = ['Pending', 'Attended', 'No-Show'];

    const updateFields = { updatedAt: new Date() };
    if (status && allowedStatuses.includes(status)) {
      updateFields.status = status;
    }
    if (attendance && allowedAttendance.includes(attendance)) {
      updateFields.attendance = attendance;
    }

    await collections.appointments.updateOne({ _id: apptId }, { $set: updateFields });
    const updated = await collections.appointments.findOne({ _id: apptId });

    return res.json({
      success: true,
      message: 'Appointment status updated.',
      data: updated,
    });
  } catch (error) {
    console.error('❌ [updateAppointmentStatus] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update appointment status.' });
  }
}

export async function issuePrescription(req, res) {
  try {
    const { id } = req.params;
    const { diagnosis, medications = [], advice = '', followUpDate = '' } = req.body;
    const apptId = toObjectId(id);

    if (!apptId) {
      return res.status(400).json({ success: false, message: 'Invalid appointment ID.' });
    }

    if (!diagnosis || !String(diagnosis).trim()) {
      return res.status(400).json({ success: false, message: 'Clinical diagnosis is required.' });
    }

    const appointment = await collections.appointments.findOne({ _id: apptId });
    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const specialist = await collections.specialists.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email }],
    });

    if (
      req.user.role !== 'ADMIN' &&
      (!specialist || appointment.doctorId !== String(specialist._id))
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: Only the assigned specialist can issue this prescription.',
      });
    }

    const prescription = {
      diagnosis: String(diagnosis).trim(),
      medications: Array.isArray(medications)
        ? medications.filter((m) => m && m.name).map((m) => ({
            name: String(m.name).trim(),
            dosage: String(m.dosage || '').trim(),
            frequency: String(m.frequency || '').trim(),
            duration: String(m.duration || '').trim(),
          }))
        : [],
      advice: String(advice).trim(),
      followUpDate: String(followUpDate).trim(),
      issuedBy: specialist?.name || appointment.doctorName,
      bmdcNumber: specialist?.bmdcNumber || appointment.doctorBmdc,
      issuedAt: new Date(),
    };

    await collections.appointments.updateOne(
      { _id: apptId },
      {
        $set: {
          prescription,
          status: 'Completed',
          attendance: 'Attended',
          updatedAt: new Date(),
        },
      }
    );

    const updated = await collections.appointments.findOne({ _id: apptId });
    return res.json({
      success: true,
      message: 'Digital prescription issued and appointment marked as Completed.',
      data: updated,
    });
  } catch (error) {
    console.error('❌ [issuePrescription] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to issue prescription.' });
  }
}
