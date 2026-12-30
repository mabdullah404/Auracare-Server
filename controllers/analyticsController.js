import { collections } from '../config/db.js';

/**
 * Challenge 1: MongoDB Aggregation Pipeline
 * GET /api/analytics/operator
 * Explicitly utilizes $match, $group, $project, and $sort stages to calculate:
 *  - totalRevenue (paid consultations)
 *  - monthlyAppointmentVolume (grouped by year/month)
 *  - averagePatientRating (from reviews)
 *  - totalAppointments & statusBreakdown
 */
export async function getOperatorAnalytics(req, res) {
  try {
    const specialist = await collections.specialists.findOne({
      $or: [{ userId: req.user.userId }, { email: req.user.email }],
    });

    if (!specialist) {
      return res.json({
        success: true,
        data: {
          totalRevenue: 0,
          totalAppointments: 0,
          completedConsultations: 0,
          averagePatientRating: 0,
          totalReviews: 0,
          monthlyAppointmentVolume: [],
          statusBreakdown: [],
        },
      });
    }

    const doctorId = String(specialist._id);

    // Pipeline 1: Overall revenue & appointment totals
    const summaryPipeline = [
      { $match: { doctorId } },
      {
        $group: {
          _id: '$doctorId',
          totalAppointments: { $sum: 1 },
          completedConsultations: {
            $sum: { $cond: [{ $eq: ['$status', 'Completed'] }, 1, 0] },
          },
          totalRevenue: {
            $sum: {
              $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$consultationFee', 0],
            },
          },
        },
      },
      {
        $project: {
          _id: 0,
          totalAppointments: 1,
          completedConsultations: 1,
          totalRevenue: 1,
        },
      },
    ];

    // Pipeline 2: Monthly appointment volume & revenue
    const monthlyPipeline = [
      { $match: { doctorId } },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          appointments: { $sum: 1 },
          revenue: {
            $sum: {
              $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$consultationFee', 0],
            },
          },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      {
        $project: {
          _id: 0,
          year: '$_id.year',
          month: '$_id.month',
          appointments: 1,
          revenue: 1,
        },
      },
    ];

    // Pipeline 3: Status breakdown
    const statusPipeline = [
      { $match: { doctorId } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          status: '$_id',
          count: 1,
        },
      },
    ];

    // Pipeline 4: Average patient rating from reviews
    const ratingPipeline = [
      { $match: { doctorId } },
      {
        $group: {
          _id: '$doctorId',
          averagePatientRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 },
        },
      },
      {
        $project: {
          _id: 0,
          averagePatientRating: { $round: ['$averagePatientRating', 2] },
          totalReviews: 1,
        },
      },
    ];

    const [summaryRes, monthlyRes, statusRes, ratingRes] = await Promise.all([
      collections.appointments.aggregate(summaryPipeline).toArray(),
      collections.appointments.aggregate(monthlyPipeline).toArray(),
      collections.appointments.aggregate(statusPipeline).toArray(),
      collections.reviews.aggregate(ratingPipeline).toArray(),
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const formattedMonthly = monthlyRes.map((item) => ({
      label: `${monthNames[(item.month || 1) - 1]} ${item.year}`,
      appointments: item.appointments,
      revenue: item.revenue,
    }));

    const summary = summaryRes[0] || {
      totalAppointments: 0,
      completedConsultations: 0,
      totalRevenue: 0,
    };
    const ratingStats = ratingRes[0] || {
      averagePatientRating: specialist.rating || 0,
      totalReviews: specialist.reviewCount || 0,
    };

    return res.json({
      success: true,
      data: {
        ...summary,
        ...ratingStats,
        monthlyAppointmentVolume: formattedMonthly,
        statusBreakdown: statusRes,
        verificationStatus: specialist.verificationStatus,
        isVerified: specialist.isVerified,
      },
    });
  } catch (error) {
    console.error('❌ [getOperatorAnalytics] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to compute operator analytics.' });
  }
}

/**
 * GET /api/analytics/admin
 * Platform-wide MongoDB Aggregation Pipeline for Admin Dashboard
 */
export async function getAdminAnalytics(req, res) {
  try {
    const [
      revenueAgg,
      usersByRoleAgg,
      activeAppointmentsCount,
      pendingVerificationsCount,
      revenueTrendAgg,
      topSpecialtiesAgg,
    ] = await Promise.all([
      collections.payments
        .aggregate([
          { $match: { paymentStatus: 'Paid' } },
          {
            $group: {
              _id: null,
              totalPlatformRevenue: { $sum: '$amount' },
              paidTransactions: { $sum: 1 },
            },
          },
          { $project: { _id: 0, totalPlatformRevenue: 1, paidTransactions: 1 } },
        ])
        .toArray(),
      collections.users
        .aggregate([
          {
            $group: {
              _id: { $toUpper: { $ifNull: ['$role', 'USER'] } },
              count: { $sum: 1 },
            },
          },
          { $project: { _id: 0, role: '$_id', count: 1 } },
        ])
        .toArray(),
      collections.appointments.countDocuments({
        status: { $in: ['Pending', 'Confirmed', 'In-Progress'] },
      }),
      collections.specialists.countDocuments({ verificationStatus: 'PENDING' }),
      collections.payments
        .aggregate([
          { $match: { paymentStatus: 'Paid' } },
          {
            $group: {
              _id: {
                year: { $year: '$timestamp' },
                month: { $month: '$timestamp' },
              },
              revenue: { $sum: '$amount' },
              transactions: { $sum: 1 },
            },
          },
          { $sort: { '_id.year': 1, '_id.month': 1 } },
          {
            $project: {
              _id: 0,
              year: '$_id.year',
              month: '$_id.month',
              revenue: 1,
              transactions: 1,
            },
          },
        ])
        .toArray(),
      collections.appointments
        .aggregate([
          {
            $group: {
              _id: '$department',
              bookings: { $sum: 1 },
              revenue: {
                $sum: { $cond: [{ $eq: ['$paymentStatus', 'Paid'] }, '$consultationFee', 0] },
              },
            },
          },
          { $sort: { bookings: -1 } },
          { $limit: 6 },
          { $project: { _id: 0, department: '$_id', bookings: 1, revenue: 1 } },
        ])
        .toArray(),
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const totalUsers = usersByRoleAgg.reduce((acc, r) => acc + r.count, 0);

    return res.json({
      success: true,
      data: {
        totalPlatformRevenue: revenueAgg[0]?.totalPlatformRevenue || 0,
        paidTransactions: revenueAgg[0]?.paidTransactions || 0,
        totalUsers,
        usersByRole: usersByRoleAgg,
        activeAppointments: activeAppointmentsCount,
        pendingVerifications: pendingVerificationsCount,
        revenueTrend: revenueTrendAgg.map((r) => ({
          label: `${monthNames[(r.month || 1) - 1]} ${r.year}`,
          revenue: r.revenue,
          transactions: r.transactions,
        })),
        topSpecialties: topSpecialtiesAgg,
      },
    });
  } catch (error) {
    console.error('❌ [getAdminAnalytics] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load platform analytics.' });
  }
}
