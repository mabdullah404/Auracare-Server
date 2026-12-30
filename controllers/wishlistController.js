import { collections, toObjectId } from '../config/db.js';

export async function getMyWishlist(req, res) {
  try {
    const items = await collections.wishlists
      .find({ userId: req.user.userId })
      .sort({ createdAt: -1 })
      .toArray();

    const doctorObjIds = items.map((item) => toObjectId(item.doctorId)).filter(Boolean);
    const specialists =
      doctorObjIds.length > 0
        ? await collections.specialists.find({ _id: { $in: doctorObjIds } }).toArray()
        : [];

    return res.json({
      success: true,
      data: specialists,
      doctorIds: items.map((i) => i.doctorId),
    });
  } catch (error) {
    console.error('❌ [getMyWishlist] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch saved specialists.' });
  }
}

export async function toggleWishlist(req, res) {
  try {
    const { doctorId } = req.params;
    if (!doctorId) {
      return res.status(400).json({ success: false, message: 'Specialist ID is required.' });
    }

    const existing = await collections.wishlists.findOne({
      userId: req.user.userId,
      doctorId: String(doctorId),
    });

    if (existing) {
      await collections.wishlists.deleteOne({ _id: existing._id });
      return res.json({
        success: true,
        saved: false,
        message: 'Removed specialist from saved list.',
      });
    }

    await collections.wishlists.insertOne({
      userId: req.user.userId,
      doctorId: String(doctorId),
      createdAt: new Date(),
    });

    return res.status(201).json({
      success: true,
      saved: true,
      message: 'Specialist saved to your wishlist.',
    });
  } catch (error) {
    console.error('❌ [toggleWishlist] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update saved specialists.' });
  }
}
