import { collections, toObjectId } from '../config/db.js';

export async function getMyProfile(req, res) {
  try {
    const { password, ...safeUser } = req.user;
    return res.json({ success: true, data: safeUser });
  } catch (error) {
    console.error('❌ [getMyProfile] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch profile.' });
  }
}

/**
 * PATCH /api/profile
 * Updates Full Name, Phone Number, Bio/Clinical Notes, and Avatar Image.
 * Email is strictly read-only and never overwritten.
 */
export async function updateMyProfile(req, res) {
  try {
    const { name, phone, bio, image } = req.body;
    const updateFields = { updatedAt: new Date() };

    if (name !== undefined && String(name).trim()) updateFields.name = String(name).trim();
    if (phone !== undefined) updateFields.phone = String(phone).trim();
    if (bio !== undefined) updateFields.bio = String(bio).trim();
    if (image !== undefined) updateFields.image = String(image).trim();

    const userObjId = toObjectId(req.user._id);
    if (userObjId) {
      await collections.users.updateOne({ _id: userObjId }, { $set: updateFields });
    } else {
      await collections.users.updateOne({ email: req.user.email }, { $set: updateFields });
    }

    // Keep specialist listing synced if user is an OPERATOR
    if (req.user.role === 'OPERATOR') {
      const specUpdates = { updatedAt: new Date() };
      if (updateFields.name) specUpdates.name = updateFields.name;
      if (updateFields.image !== undefined) specUpdates.image = updateFields.image;
      if (updateFields.phone !== undefined) specUpdates.phone = updateFields.phone;
      if (updateFields.bio !== undefined) specUpdates.bio = updateFields.bio;
      await collections.specialists.updateOne(
        { $or: [{ userId: req.user.userId }, { email: req.user.email }] },
        { $set: specUpdates }
      );
    }

    const updated = userObjId
      ? await collections.users.findOne({ _id: userObjId })
      : await collections.users.findOne({ email: req.user.email });

    return res.json({
      success: true,
      message: 'Profile updated successfully.',
      data: updated,
    });
  } catch (error) {
    console.error('❌ [updateMyProfile] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update profile.' });
  }
}

/**
 * POST /api/profile/operator-onboarding
 * Called right after an OPERATOR signs up to create their PENDING specialist record.
 */
export async function onboardOperatorProfile(req, res) {
  try {
    const {
      department = 'General Medicine',
      specialty = 'Consultant Physician',
      bmdcNumber = '',
      consultationFee = 1200,
      clinicAffiliation = 'AuraCare Telehealth Clinic',
      city = 'Dhaka',
      phone = '',
      image = '',
    } = req.body;

    const existing = await collections.specialists.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email }],
    });

    if (existing) {
      await collections.specialists.updateOne(
        { _id: existing._id },
        {
          $set: {
            department: String(department).trim(),
            specialty: String(specialty).trim(),
            bmdcNumber: String(bmdcNumber).trim(),
            consultationFee: Math.max(100, Number(consultationFee) || 1200),
            clinicAffiliation: String(clinicAffiliation).trim(),
            city: String(city).trim(),
            phone: String(phone).trim() || existing.phone,
            image: String(image).trim() || existing.image,
            updatedAt: new Date(),
          },
        }
      );
      const updated = await collections.specialists.findOne({ _id: existing._id });
      return res.json({ success: true, data: updated });
    }

    const newSpecialist = {
      userId: req.user.userId,
      name: req.user.name || 'Dr. Specialist',
      email: req.user.email,
      image: String(image).trim() || req.user.image || '',
      phone: String(phone).trim() || req.user.phone || '',
      department: String(department).trim(),
      specialty: String(specialty).trim(),
      bmdcNumber: String(bmdcNumber).trim(),
      clinicAffiliation: String(clinicAffiliation).trim(),
      city: String(city).trim(),
      consultationFee: Math.max(100, Number(consultationFee) || 1200),
      experienceYears: 5,
      qualifications: ['MBBS'],
      languages: ['English', 'Bengali'],
      bio: '',
      licenseCertificateUrl: '',
      isVerified: false,
      verificationStatus: 'PENDING',
      isSuspended: false,
      rating: 0,
      reviewCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collections.specialists.insertOne(newSpecialist);
    return res.status(201).json({
      success: true,
      message: 'Specialist profile submitted for Admin verification.',
      data: { ...newSpecialist, _id: result.insertedId },
    });
  } catch (error) {
    console.error('❌ [onboardOperatorProfile] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create specialist profile.' });
  }
}
