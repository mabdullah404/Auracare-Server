import { collections, toObjectId } from '../config/db.js';

export async function createReview(req, res) {
  try {
    const { appointmentId, doctorId, rating, comment = '' } = req.body;
    const ratingNum = Number(rating);

    if (!doctorId || Number.isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({
        success: false,
        message: 'Specialist ID and a valid rating (1-5) are required.',
      });
    }

    const reviewDoc = {
      appointmentId: appointmentId ? String(appointmentId) : null,
      doctorId: String(doctorId),
      patientId: req.user.userId,
      patientName: req.user.name || 'Verified Patient',
      patientImage: req.user.image || '',
      rating: ratingNum,
      comment: String(comment).trim(),
      createdAt: new Date(),
    };

    const result = await collections.reviews.insertOne(reviewDoc);

    // Mark appointment as reviewed if provided
    if (appointmentId) {
      const apptObjId = toObjectId(appointmentId);
      if (apptObjId) {
        await collections.appointments.updateOne(
          { _id: apptObjId },
          { $set: { hasReviewed: true, updatedAt: new Date() } }
        );
      }
    }

    // Recompute specialist rating & reviewCount via aggregation
    const stats = await collections.reviews
      .aggregate([
        { $match: { doctorId: String(doctorId) } },
        {
          $group: {
            _id: '$doctorId',
            avgRating: { $avg: '$rating' },
            count: { $sum: 1 },
          },
        },
      ])
      .toArray();

    const specObjId = toObjectId(doctorId);
    if (specObjId && stats[0]) {
      await collections.specialists.updateOne(
        { _id: specObjId },
        {
          $set: {
            rating: Number(stats[0].avgRating.toFixed(2)),
            reviewCount: stats[0].count,
            updatedAt: new Date(),
          },
        }
      );
    }

    return res.status(201).json({
      success: true,
      message: 'Thank you for your feedback!',
      data: { ...reviewDoc, _id: result.insertedId },
    });
  } catch (error) {
    console.error('❌ [createReview] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit review.' });
  }
}

export async function getTestimonials(req, res) {
  try {
    const reviews = await collections.reviews
      .find({ rating: { $gte: 4 } })
      .sort({ createdAt: -1 })
      .limit(8)
      .toArray();

    return res.json({ success: true, data: reviews });
  } catch (error) {
    console.error('❌ [getTestimonials] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch testimonials.' });
  }
}
