import { collections, toObjectId } from '../config/db.js';

/**
 * Challenge 4: Compound Query, Pagination & Filtering
 * GET /api/specialists
 * Supports: search, department, location, minFee, maxFee, sort, page, limit
 */
export async function getSpecialists(req, res) {
  try {
    const {
      search = '',
      department = '',
      location = '',
      minFee,
      maxFee,
      sort = 'rating_desc',
      page = 1,
      limit = 9,
    } = req.query;

    const filter = {
      verificationStatus: 'APPROVED',
      isSuspended: { $ne: true },
    };

    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { name: regex },
        { specialty: regex },
        { department: regex },
        { clinicAffiliation: regex },
        { bio: regex },
      ];
    }

    if (department && String(department).trim() && String(department).toLowerCase() !== 'all') {
      const deptRegex = new RegExp(
        `^${String(department).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
        'i'
      );
      filter.department = deptRegex;
    }

    if (location && String(location).trim()) {
      const locRegex = new RegExp(
        String(location).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
        'i'
      );
      filter.city = locRegex;
    }

    const minFeeNum = minFee !== undefined && minFee !== '' ? Number(minFee) : null;
    const maxFeeNum = maxFee !== undefined && maxFee !== '' ? Number(maxFee) : null;
    if ((minFeeNum !== null && !Number.isNaN(minFeeNum)) || (maxFeeNum !== null && !Number.isNaN(maxFeeNum))) {
      filter.consultationFee = {};
      if (minFeeNum !== null && !Number.isNaN(minFeeNum)) filter.consultationFee.$gte = minFeeNum;
      if (maxFeeNum !== null && !Number.isNaN(maxFeeNum)) filter.consultationFee.$lte = maxFeeNum;
    }

    let sortStage = { rating: -1, reviewCount: -1 };
    if (sort === 'fee_asc') sortStage = { consultationFee: 1, rating: -1 };
    else if (sort === 'fee_desc') sortStage = { consultationFee: -1, rating: -1 };
    else if (sort === 'newest') sortStage = { createdAt: -1 };
    else if (sort === 'rating_desc') sortStage = { rating: -1, reviewCount: -1 };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 9));
    const skip = (pageNum - 1) * limitNum;

    const [specialists, total] = await Promise.all([
      collections.specialists
        .find(filter)
        .sort(sortStage)
        .skip(skip)
        .limit(limitNum)
        .toArray(),
      collections.specialists.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      data: specialists,
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      },
    });
  } catch (error) {
    console.error('❌ [getSpecialists] Error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch specialists.',
    });
  }
}

export async function getFeaturedSpecialists(req, res) {
  try {
    const specialists = await collections.specialists
      .find({
        verificationStatus: 'APPROVED',
        isSuspended: { $ne: true },
      })
      .sort({ isVerified: -1, rating: -1, reviewCount: -1 })
      .limit(6)
      .toArray();

    return res.json({ success: true, data: specialists });
  } catch (error) {
    console.error('❌ [getFeaturedSpecialists] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch featured specialists.' });
  }
}

export async function getSpecialistById(req, res) {
  try {
    const { id } = req.params;
    const objId = toObjectId(id);

    const specialist = objId
      ? await collections.specialists.findOne({ _id: objId })
      : await collections.specialists.findOne({ userId: String(id) });

    if (!specialist) {
      return res.status(404).json({ success: false, message: 'Specialist not found.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const [slots, reviews] = await Promise.all([
      collections.slots
        .find({
          doctorId: String(specialist._id),
          date: { $gte: todayStr },
        })
        .sort({ date: 1, startTime: 1 })
        .toArray(),
      collections.reviews
        .find({ doctorId: String(specialist._id) })
        .sort({ createdAt: -1 })
        .limit(20)
        .toArray(),
    ]);

    return res.json({
      success: true,
      data: {
        ...specialist,
        slots,
        reviews,
      },
    });
  } catch (error) {
    console.error('❌ [getSpecialistById] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load specialist profile.' });
  }
}

export async function getMySpecialistProfile(req, res) {
  try {
    let specialist = await collections.specialists.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email }],
    });

    if (!specialist) {
      // Auto-initialize a pending profile for newly registered OPERATOR accounts
      const newProfile = {
        userId: req.user.userId,
        name: req.user.name || 'Dr. Specialist',
        email: req.user.email,
        image: req.user.image || '',
        phone: req.user.phone || '',
        department: req.user.department || 'General Medicine',
        specialty: req.user.specialty || 'Consultant Physician',
        bmdcNumber: req.user.bmdcNumber || '',
        clinicAffiliation: req.user.clinicAffiliation || 'AuraCare Telehealth Clinic',
        city: req.user.city || 'Dhaka',
        consultationFee: Number(req.user.consultationFee) || 1200,
        experienceYears: Number(req.user.experienceYears) || 5,
        qualifications: ['MBBS'],
        languages: ['English', 'Bengali'],
        bio: req.user.bio || '',
        licenseCertificateUrl: req.user.licenseCertificateUrl || '',
        isVerified: false,
        verificationStatus: 'PENDING',
        isSuspended: false,
        rating: 0,
        reviewCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const result = await collections.specialists.insertOne(newProfile);
      specialist = { ...newProfile, _id: result.insertedId };
    }

    return res.json({ success: true, data: specialist });
  } catch (error) {
    console.error('❌ [getMySpecialistProfile] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch specialist profile.' });
  }
}

export async function updateMySpecialistProfile(req, res) {
  try {
    const {
      name,
      department,
      specialty,
      bmdcNumber,
      clinicAffiliation,
      city,
      consultationFee,
      experienceYears,
      qualifications,
      languages,
      bio,
      licenseCertificateUrl,
      image,
      phone,
    } = req.body;

    const updateFields = { updatedAt: new Date() };
    if (name !== undefined) updateFields.name = String(name).trim();
    if (department !== undefined) updateFields.department = String(department).trim();
    if (specialty !== undefined) updateFields.specialty = String(specialty).trim();
    if (bmdcNumber !== undefined) updateFields.bmdcNumber = String(bmdcNumber).trim();
    if (clinicAffiliation !== undefined) updateFields.clinicAffiliation = String(clinicAffiliation).trim();
    if (city !== undefined) updateFields.city = String(city).trim();
    if (consultationFee !== undefined) updateFields.consultationFee = Math.max(100, Number(consultationFee) || 1000);
    if (experienceYears !== undefined) updateFields.experienceYears = Math.max(0, Number(experienceYears) || 0);
    if (Array.isArray(qualifications)) updateFields.qualifications = qualifications.filter(Boolean);
    if (Array.isArray(languages)) updateFields.languages = languages.filter(Boolean);
    if (bio !== undefined) updateFields.bio = String(bio).trim();
    if (licenseCertificateUrl !== undefined) updateFields.licenseCertificateUrl = String(licenseCertificateUrl).trim();
    if (image !== undefined) updateFields.image = String(image).trim();
    if (phone !== undefined) updateFields.phone = String(phone).trim();

    const existing = await collections.specialists.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email }],
    });

    if (!existing) {
      const doc = {
        userId: req.user.userId,
        email: req.user.email,
        name: updateFields.name || req.user.name || 'Dr. Specialist',
        department: updateFields.department || 'General Medicine',
        specialty: updateFields.specialty || 'Consultant Physician',
        bmdcNumber: updateFields.bmdcNumber || '',
        clinicAffiliation: updateFields.clinicAffiliation || 'AuraCare Clinic',
        city: updateFields.city || 'Dhaka',
        consultationFee: updateFields.consultationFee || 1200,
        experienceYears: updateFields.experienceYears || 5,
        qualifications: updateFields.qualifications || ['MBBS'],
        languages: updateFields.languages || ['English', 'Bengali'],
        bio: updateFields.bio || '',
        licenseCertificateUrl: updateFields.licenseCertificateUrl || '',
        image: updateFields.image || req.user.image || '',
        phone: updateFields.phone || req.user.phone || '',
        isVerified: false,
        verificationStatus: 'PENDING',
        isSuspended: false,
        rating: 0,
        reviewCount: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      const result = await collections.specialists.insertOne(doc);
      return res.json({ success: true, data: { ...doc, _id: result.insertedId } });
    }

    await collections.specialists.updateOne({ _id: existing._id }, { $set: updateFields });
    const updated = await collections.specialists.findOne({ _id: existing._id });

    return res.json({
      success: true,
      message: 'Specialist credentials updated successfully.',
      data: updated,
    });
  } catch (error) {
    console.error('❌ [updateMySpecialistProfile] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update specialist credentials.' });
  }
}
