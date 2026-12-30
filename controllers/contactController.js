import { collections } from '../config/db.js';

export async function submitContactTicket(req, res) {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, subject, and message are all required.',
      });
    }

    const ticket = {
      name: String(name).trim(),
      email: String(email).trim().toLowerCase(),
      subject: String(subject).trim(),
      message: String(message).trim(),
      status: 'Open',
      createdAt: new Date(),
    };

    const result = await collections.contacts.insertOne(ticket);
    return res.status(201).json({
      success: true,
      message: 'Support ticket submitted successfully. Our clinical care team will respond shortly.',
      data: { ...ticket, _id: result.insertedId },
    });
  } catch (error) {
    console.error('❌ [submitContactTicket] Error:', error);
    return res.status(500).json({ success: false, message: 'Failed to submit support ticket.' });
  }
}
