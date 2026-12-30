import { collections, toObjectId } from '../config/db.js';

export async function getDepartments(req, res) {
  try {
    const [departments, countsAgg] = await Promise.all([
      collections.departments.find({}).sort({ name: 1 }).toArray(),
      collections.specialists
        .aggregate([
          { $match: { verificationStatus: 'APPROVED', isSuspended: { $ne: true } } },
          { $group: { _id: '$department', specialistCount: { $sum: 1 } } },
        ])
        .toArray(),
    ]);

    const countMap = new Map(countsAgg.map((c) => [String(c._id).toLowerCase(), c.specialistCount]));

    const enriched = departments.map((dept) => ({
      ...dept,
      specialistCount: countMap.get(String(dept.name).toLowerCase()) || 0,
    }));

    return res.json({ success: true, data: enriched });
  } catch (error) {
    console.error('❌ [getDepartments] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to load departments.' });
  }
}

export async function createDepartment(req, res) {
  try {
    const { name, icon = 'Stethoscope', description = '' } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ success: false, message: 'Department name is required.' });
    }

    const cleanName = String(name).trim();
    const existing = await collections.departments.findOne({
      name: new RegExp(`^${cleanName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Department already exists.' });
    }

    const doc = {
      name: cleanName,
      icon: String(icon).trim() || 'Stethoscope',
      description: String(description).trim(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await collections.departments.insertOne(doc);
    return res.status(201).json({
      success: true,
      message: 'Department created successfully.',
      data: { ...doc, _id: result.insertedId },
    });
  } catch (error) {
    console.error('❌ [createDepartment] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create department.' });
  }
}

export async function updateDepartment(req, res) {
  try {
    const { id } = req.params;
    const deptId = toObjectId(id);
    if (!deptId) {
      return res.status(400).json({ success: false, message: 'Invalid department ID.' });
    }

    const { name, icon, description } = req.body;
    const updateFields = { updatedAt: new Date() };
    if (name !== undefined && String(name).trim()) updateFields.name = String(name).trim();
    if (icon !== undefined) updateFields.icon = String(icon).trim();
    if (description !== undefined) updateFields.description = String(description).trim();

    const result = await collections.departments.updateOne({ _id: deptId }, { $set: updateFields });
    if (result.matchedCount === 0) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    const updated = await collections.departments.findOne({ _id: deptId });
    return res.json({ success: true, message: 'Department updated.', data: updated });
  } catch (error) {
    console.error('❌ [updateDepartment] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update department.' });
  }
}

export async function deleteDepartment(req, res) {
  try {
    const { id } = req.params;
    const deptId = toObjectId(id);
    if (!deptId) {
      return res.status(400).json({ success: false, message: 'Invalid department ID.' });
    }

    const result = await collections.departments.deleteOne({ _id: deptId });
    if (result.deletedCount === 0) {
      return res.status(404).json({ success: false, message: 'Department not found.' });
    }

    return res.json({ success: true, message: 'Department deleted successfully.' });
  } catch (error) {
    console.error('❌ [deleteDepartment] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete department.' });
  }
}
