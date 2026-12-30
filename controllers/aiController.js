import { collections } from '../config/db.js';
import { generateHealthTriage } from '../services/aiService.js';

/**
 * POST /api/ai/triage
 * AuraCare AI Health Assistant endpoint
 * Returns structured triage guidance + dynamically matched verified specialists from MongoDB.
 */
export async function handleAiTriage(req, res) {
  try {
    const { message, history = [] } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please describe your symptoms or health question.',
      });
    }

    const triage = await generateHealthTriage(String(message).trim(), history);

    // Fetch up to 3 verified specialists matching the recommended department
    const deptRegex = new RegExp(`^${triage.recommendedDepartment}$`, 'i');
    let suggestedSpecialists = await collections.specialists
      .find({
        department: deptRegex,
        verificationStatus: 'APPROVED',
        isSuspended: { $ne: true },
      })
      .sort({ rating: -1, reviewCount: -1 })
      .limit(3)
      .toArray();

    // Fallback to top verified specialists if department has none yet
    if (suggestedSpecialists.length === 0) {
      suggestedSpecialists = await collections.specialists
        .find({
          verificationStatus: 'APPROVED',
          isSuspended: { $ne: true },
        })
        .sort({ rating: -1 })
        .limit(3)
        .toArray();
    }

    return res.json({
      success: true,
      data: {
        ...triage,
        suggestedSpecialists: suggestedSpecialists.map((doc) => ({
          _id: doc._id,
          name: doc.name,
          specialty: doc.specialty,
          department: doc.department,
          clinicAffiliation: doc.clinicAffiliation,
          city: doc.city,
          consultationFee: doc.consultationFee,
          rating: doc.rating,
          image: doc.image,
          isVerified: doc.isVerified,
        })),
      },
    });
  } catch (error) {
    console.error('❌ [handleAiTriage] Error:', error);
    return res.status(500).json({
      success: false,
      message: 'AI Health Assistant encountered an error. Please try again.',
    });
  }
}
