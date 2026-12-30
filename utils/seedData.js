import crypto from 'node:crypto';
import { collections } from '../config/db.js';

/**
 * Generates a BetterAuth-compatible scrypt password hash: `${saltHex}:${keyHex}`
 * Matches better-auth/crypto default config (N=16384, r=16, p=1, dkLen=64, NFKC).
 */
export function hashBetterAuthPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = crypto
    .scryptSync(password.normalize('NFKC'), salt, 64, {
      N: 16384,
      r: 16,
      p: 1,
      maxmem: 128 * 16384 * 16 * 2,
    })
    .toString('hex');
  return `${salt}:${key}`;
}

function getFutureDate(daysAhead) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().split('T')[0];
}

function getPastDate(monthsAgo, day = 12) {
  const d = new Date();
  d.setMonth(d.getMonth() - monthsAgo);
  d.setDate(day);
  return d;
}

const DEPARTMENTS_SEED = [
  {
    name: 'Cardiology',
    icon: 'HeartPulse',
    description: 'Comprehensive heart care, hypertension management, ECG interpretation, and interventional cardiology consultations.',
  },
  {
    name: 'Neurology',
    icon: 'Brain',
    description: 'Specialized care for migraines, stroke recovery, neuropathy, epilepsy, and movement disorders.',
  },
  {
    name: 'Pediatrics',
    icon: 'Baby',
    description: 'Compassionate child healthcare, developmental assessments, immunization guidance, and pediatric acute care.',
  },
  {
    name: 'Dermatology',
    icon: 'Sparkles',
    description: 'Clinical dermatology for eczema, acne, psoriasis, allergic rashes, and hair/scalp conditions.',
  },
  {
    name: 'Orthopedics',
    icon: 'Bone',
    description: 'Joint pain, spine care, sports injuries, arthritis management, and post-operative rehabilitation.',
  },
  {
    name: 'General Medicine',
    icon: 'Stethoscope',
    description: 'Primary internal medicine, fever & viral care, diabetes, thyroid, and preventive health checkups.',
  },
];

const SPECIALISTS_SEED = [
  {
    email: 'doctor@auracare.com',
    name: 'Dr. Farhan Ahmed',
    department: 'Cardiology',
    specialty: 'Senior Interventional Cardiologist',
    bmdcNumber: 'BMDC-A-48291',
    clinicAffiliation: 'United Heart & Vascular Center, Gulshan',
    city: 'Dhaka',
    consultationFee: 1800,
    experienceYears: 14,
    qualifications: ['MBBS', 'MD (Cardiology)', 'FCPS (Medicine)'],
    languages: ['English', 'Bengali'],
    phone: '+880 1711-402910',
    image: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?w=500&auto=format&fit=crop&q=80',
    bio: 'Dr. Farhan Ahmed is a board-certified cardiologist specializing in preventive cardiology, resistant hypertension, and non-invasive cardiac diagnostics with over 14 years of tertiary hospital experience in Dhaka.',
    isVerified: true,
    verificationStatus: 'APPROVED',
    rating: 4.9,
    reviewCount: 24,
  },
  {
    email: 'tasnim.neuro@auracare.com',
    name: 'Dr. Tasnim Rahman',
    department: 'Neurology',
    specialty: 'Consultant Neurologist & Headache Specialist',
    bmdcNumber: 'BMDC-A-52104',
    clinicAffiliation: 'Evercare Neurosciences Institute, Bashundhara',
    city: 'Dhaka',
    consultationFee: 2000,
    experienceYears: 11,
    qualifications: ['MBBS', 'MD (Neurology)', 'MRCP (UK)'],
    languages: ['English', 'Bengali'],
    phone: '+880 1712-883120',
    image: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?w=500&auto=format&fit=crop&q=80',
    bio: 'Dr. Tasnim Rahman focuses on chronic migraine management, vertigo, peripheral neuropathy, and post-stroke neurorehabilitation through structured evidence-based care plans.',
    isVerified: true,
    verificationStatus: 'APPROVED',
    rating: 4.95,
    reviewCount: 19,
  },
  {
    email: 'mahmud.peds@auracare.com',
    name: 'Dr. Mahmudul Hasan',
    department: 'Pediatrics',
    specialty: 'Consultant Pediatrician & Neonatologist',
    bmdcNumber: 'BMDC-A-55612',
    clinicAffiliation: 'Square Child Care Pavilion, Panthapath',
    city: 'Dhaka',
    consultationFee: 1200,
    experienceYears: 9,
    qualifications: ['MBBS', 'FCPS (Pediatrics)', 'DCH'],
    languages: ['English', 'Bengali'],
    phone: '+880 1819-221940',
    image: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?w=500&auto=format&fit=crop&q=80',
    bio: 'Dedicated to newborn care, childhood respiratory illnesses, nutrition counseling, and developmental milestones with a calm, parent-friendly telehealth approach.',
    isVerified: true,
    verificationStatus: 'APPROVED',
    rating: 4.85,
    reviewCount: 31,
  },
  {
    email: 'nusrat.derma@auracare.com',
    name: 'Dr. Nusrat Jahan Chowdhury',
    department: 'Dermatology',
    specialty: 'Clinical & Aesthetic Dermatologist',
    bmdcNumber: 'BMDC-A-60918',
    clinicAffiliation: 'Labaid Skin & Laser Clinic, Dhanmondi',
    city: 'Dhaka',
    consultationFee: 1500,
    experienceYears: 8,
    qualifications: ['MBBS', 'DDV (BSMMU)', 'FCPS (Dermatology)'],
    languages: ['English', 'Bengali'],
    phone: '+880 1755-619044',
    image: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?w=500&auto=format&fit=crop&q=80',
    bio: 'Specializes in clinical management of eczema, hormonal acne, fungal infections, pediatric dermatology, and evidence-based scalp & hair loss therapies.',
    isVerified: true,
    verificationStatus: 'APPROVED',
    rating: 4.88,
    reviewCount: 27,
  },
  {
    email: 'kamrul.ortho@auracare.com',
    name: 'Dr. Kamrul Islam',
    department: 'Orthopedics',
    specialty: 'Orthopedic & Spine Specialist',
    bmdcNumber: 'BMDC-A-44109',
    clinicAffiliation: 'Imperial Orthopedic Center, Panchlaish',
    city: 'Chattogram',
    consultationFee: 1600,
    experienceYears: 15,
    qualifications: ['MBBS', 'MS (Orthopedics)', 'AO Spine Fellow'],
    languages: ['English', 'Bengali'],
    phone: '+880 1817-904312',
    image: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?w=500&auto=format&fit=crop&q=80',
    bio: 'Experienced orthopedic surgeon focusing on degenerative knee arthritis, lumbar disc prolapse, sports ligament injuries, and non-surgical rehabilitation protocols.',
    isVerified: true,
    verificationStatus: 'APPROVED',
    rating: 4.8,
    reviewCount: 18,
  },
  {
    email: 'sabina.med@auracare.com',
    name: 'Dr. Sabina Yasmin',
    department: 'General Medicine',
    specialty: 'Internal Medicine & Diabetology Consultant',
    bmdcNumber: 'BMDC-A-51230',
    clinicAffiliation: 'Ibn Sina Specialized Clinic, Sylhet',
    city: 'Sylhet',
    consultationFee: 1000,
    experienceYears: 12,
    qualifications: ['MBBS', 'FCPS (Medicine)', 'CCD (BIRDEM)'],
    languages: ['English', 'Bengali'],
    phone: '+880 1716-339102',
    image: 'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?w=500&auto=format&fit=crop&q=80',
    bio: 'Provides holistic primary and internal medicine consultations covering Type 2 diabetes, thyroid imbalances, seasonal fevers, gastric disorders, and preventive wellness.',
    isVerified: true,
    verificationStatus: 'APPROVED',
    rating: 4.92,
    reviewCount: 42,
  },
  {
    email: 'rafiq.cardio@auracare.com',
    name: 'Dr. Rafiqul Alam',
    department: 'Cardiology',
    specialty: 'Clinical Cardiologist & Echocardiography Expert',
    bmdcNumber: 'BMDC-A-47812',
    clinicAffiliation: 'Chattogram Cardiac Care Hospital, GEC Circle',
    city: 'Chattogram',
    consultationFee: 1500,
    experienceYears: 13,
    qualifications: ['MBBS', 'D-Card', 'MD (Cardiology)'],
    languages: ['English', 'Bengali'],
    phone: '+880 1814-775201',
    image: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?w=500&auto=format&fit=crop&q=80',
    bio: 'Focuses on heart failure optimization, arrhythmia evaluation, lipid management, and long-term post-angioplasty follow-up consultations.',
    isVerified: true,
    verificationStatus: 'APPROVED',
    rating: 4.78,
    reviewCount: 15,
  },
  {
    email: 'sharmeen.med@auracare.com',
    name: 'Dr. Sharmeen Akter',
    department: 'General Medicine',
    specialty: 'Family Physician & Preventive Medicine',
    bmdcNumber: 'BMDC-A-63195',
    clinicAffiliation: 'Praava Health Hub, Banani',
    city: 'Dhaka',
    consultationFee: 1100,
    experienceYears: 7,
    qualifications: ['MBBS', 'MCPS (Family Medicine)'],
    languages: ['English', 'Bengali'],
    phone: '+880 1790-551290',
    image: 'https://images.unsplash.com/photo-1614608682850-e0d6ed316d47?w=500&auto=format&fit=crop&q=80',
    bio: 'Passionate about accessible primary telehealth, chronic fatigue workups, women’s preventive screenings, and comprehensive family care.',
    isVerified: true,
    verificationStatus: 'APPROVED',
    rating: 4.86,
    reviewCount: 22,
  },
  // Pending doctor for Admin Verification Demo
  {
    email: 'tanvir.pending@auracare.com',
    name: 'Dr. Tanvir Hossain',
    department: 'Neurology',
    specialty: 'Associate Neurologist',
    bmdcNumber: 'BMDC-A-71842',
    clinicAffiliation: 'Dhaka Medical Specialty Clinic, Uttara',
    city: 'Dhaka',
    consultationFee: 1400,
    experienceYears: 6,
    qualifications: ['MBBS', 'MD (Neurology)'],
    languages: ['English', 'Bengali'],
    phone: '+880 1722-409112',
    image: 'https://images.unsplash.com/photo-1612349316228-5942a9b489c2?w=500&auto=format&fit=crop&q=80',
    bio: 'Focused on sleep medicine, tension headaches, and neuromuscular diagnostics. Awaiting BMDC credential verification.',
    licenseCertificateUrl: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=800&auto=format&fit=crop&q=80',
    isVerified: false,
    verificationStatus: 'PENDING',
    rating: 0,
    reviewCount: 0,
  },
];

async function upsertUserWithAccount({ email, name, password, role, phone = '', image = '' }) {
  const normalizedEmail = email.toLowerCase();
  let user = await collections.users.findOne({ email: normalizedEmail });

  if (!user) {
    const now = new Date();
    const doc = {
      name,
      email: normalizedEmail,
      emailVerified: true,
      image,
      phone,
      bio: '',
      role,
      isSuspended: false,
      isBlocked: false,
      banned: false,
      createdAt: now,
      updatedAt: now,
    };
    const res = await collections.users.insertOne(doc);
    user = { ...doc, _id: res.insertedId };
  }

  const userIdStr = String(user._id);
  const existingAccount = await collections.accounts.findOne({
    userId: user._id,
    providerId: 'credential',
  });
  const existingAccountStr = !existingAccount
    ? await collections.accounts.findOne({ userId: userIdStr, providerId: 'credential' })
    : existingAccount;

  if (!existingAccountStr) {
    await collections.accounts.insertOne({
      userId: user._id,
      accountId: userIdStr,
      providerId: 'credential',
      password: hashBetterAuthPassword(password),
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  return user;
}

export async function seedInitialData() {
  try {
    // 1. Seed Departments
    for (const dept of DEPARTMENTS_SEED) {
      await collections.departments.updateOne(
        { name: dept.name },
        {
          $setOnInsert: {
            ...dept,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        },
        { upsert: true }
      );
    }

    // 2. Seed Admin, Demo Patient, and Specialist Users
    await upsertUserWithAccount({
      email: 'admin@auracare.com',
      name: 'AuraCare Administrator',
      password: 'Admin@1234',
      role: 'ADMIN',
      phone: '+880 1700-000001',
      image: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&auto=format&fit=crop&q=80',
    });

    const patientUser = await upsertUserWithAccount({
      email: 'patient@auracare.com',
      name: 'Arafat Karim',
      password: 'Patient@1234',
      role: 'USER',
      phone: '+880 1715-908877',
      image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&auto=format&fit=crop&q=80',
    });

    const seededSpecialists = [];
    for (const spec of SPECIALISTS_SEED) {
      const docUser = await upsertUserWithAccount({
        email: spec.email,
        name: spec.name,
        password: 'Doctor@1234',
        role: 'OPERATOR',
        phone: spec.phone,
        image: spec.image,
      });

      let specialistDoc = await collections.specialists.findOne({ email: spec.email });
      if (!specialistDoc) {
        const toInsert = {
          ...spec,
          userId: String(docUser._id),
          isSuspended: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        const res = await collections.specialists.insertOne(toInsert);
        specialistDoc = { ...toInsert, _id: res.insertedId };
      }
      seededSpecialists.push(specialistDoc);
    }

    // 3. Seed Upcoming Consultation Slots for Approved Specialists (idempotent)
    const existingSlotCount = await collections.slots.countDocuments();
    if (existingSlotCount === 0) {
      const timeTemplates = [
        { startTime: '09:30', endTime: '10:00', mode: 'Online' },
        { startTime: '11:00', endTime: '11:30', mode: 'Online' },
        { startTime: '15:00', endTime: '15:30', mode: 'In-Person' },
        { startTime: '17:30', endTime: '18:00', mode: 'Online' },
      ];

      const slotsToInsert = [];
      for (const spec of seededSpecialists.filter((s) => s.verificationStatus === 'APPROVED')) {
        for (let dayOffset = 1; dayOffset <= 4; dayOffset++) {
          const dateStr = getFutureDate(dayOffset);
          for (const tpl of timeTemplates) {
            slotsToInsert.push({
              doctorId: String(spec._id),
              doctorUserId: spec.userId,
              doctorName: spec.name,
              clinicAffiliation: spec.clinicAffiliation,
              department: spec.department,
              date: dateStr,
              startTime: tpl.startTime,
              endTime: tpl.endTime,
              consultationFee: spec.consultationFee,
              mode: tpl.mode,
              isBooked: false,
              bookedAppointmentId: null,
              createdAt: new Date(),
              updatedAt: new Date(),
            });
          }
        }
      }
      if (slotsToInsert.length > 0) {
        await collections.slots.insertMany(slotsToInsert);
      }
    }

    // 4. Seed Sample Appointments, Payments, Prescription, Reviews & Wishlist (idempotent)
    const existingAppts = await collections.appointments.countDocuments();
    const demoDoctor = seededSpecialists[0]; // Dr. Farhan Ahmed (doctor@auracare.com)
    const neuroDoctor = seededSpecialists[1];

    if (existingAppts === 0 && demoDoctor && neuroDoctor) {
      const sampleAppts = [
        {
          bookingRef: 'AC-2026-1001',
          slotId: null,
          doctorId: String(demoDoctor._id),
          doctorName: demoDoctor.name,
          doctorBmdc: demoDoctor.bmdcNumber,
          department: demoDoctor.department,
          clinicAffiliation: demoDoctor.clinicAffiliation,
          city: demoDoctor.city,
          patientId: String(patientUser._id),
          patientName: patientUser.name,
          patientEmail: patientUser.email,
          contactPhone: patientUser.phone,
          symptoms: 'Mild occasional chest tightness during brisk walking and elevated evening blood pressure readings (142/92 mmHg).',
          medicalHistory: 'Family history of hypertension; no prior cardiac procedures.',
          date: getPastDate(0, 10).toISOString().split('T')[0],
          startTime: '10:00',
          endTime: '10:30',
          timeSlot: '10:00 - 10:30',
          mode: 'Online',
          consultationFee: demoDoctor.consultationFee,
          status: 'Completed',
          paymentStatus: 'Paid',
          attendance: 'Attended',
          transactionId: 'AURA-SEED-1001',
          hasReviewed: true,
          prescription: {
            diagnosis: 'Stage 1 Essential Hypertension — Mild Exertional Dyspnea Workup',
            medications: [
              {
                name: 'Losartan Potassium 50mg',
                dosage: '1 tablet',
                frequency: 'Once daily (morning)',
                duration: '30 days',
              },
              {
                name: 'Atorvastatin 10mg',
                dosage: '1 tablet',
                frequency: 'Once daily (after dinner)',
                duration: '30 days',
              },
            ],
            advice:
              'Maintain a low-sodium DASH diet (<2g sodium/day), monitor BP morning & evening, and complete Fasting Lipid Profile + 12-lead ECG before follow-up.',
            followUpDate: getFutureDate(14),
            issuedBy: demoDoctor.name,
            bmdcNumber: demoDoctor.bmdcNumber,
            issuedAt: getPastDate(0, 10),
          },
          createdAt: getPastDate(0, 8),
          updatedAt: getPastDate(0, 10),
        },
        {
          bookingRef: 'AC-2026-1002',
          slotId: null,
          doctorId: String(demoDoctor._id),
          doctorName: demoDoctor.name,
          doctorBmdc: demoDoctor.bmdcNumber,
          department: demoDoctor.department,
          clinicAffiliation: demoDoctor.clinicAffiliation,
          city: demoDoctor.city,
          patientId: String(patientUser._id),
          patientName: patientUser.name,
          patientEmail: patientUser.email,
          contactPhone: patientUser.phone,
          symptoms: 'Follow-up ECG review and blood pressure medication titration.',
          medicalHistory: 'Currently on Losartan 50mg daily.',
          date: getFutureDate(2),
          startTime: '11:00',
          endTime: '11:30',
          timeSlot: '11:00 - 11:30',
          mode: 'Online',
          consultationFee: demoDoctor.consultationFee,
          status: 'Confirmed',
          paymentStatus: 'Paid',
          attendance: 'Pending',
          transactionId: 'AURA-SEED-1002',
          hasReviewed: false,
          prescription: null,
          createdAt: getPastDate(1, 14),
          updatedAt: getPastDate(1, 14),
        },
        {
          bookingRef: 'AC-2026-1003',
          slotId: null,
          doctorId: String(neuroDoctor._id),
          doctorName: neuroDoctor.name,
          doctorBmdc: neuroDoctor.bmdcNumber,
          department: neuroDoctor.department,
          clinicAffiliation: neuroDoctor.clinicAffiliation,
          city: neuroDoctor.city,
          patientId: String(patientUser._id),
          patientName: patientUser.name,
          patientEmail: patientUser.email,
          contactPhone: patientUser.phone,
          symptoms: 'Recurring unilateral throbbing headaches with light sensitivity 2-3 times per week.',
          medicalHistory: 'Long screen hours; occasional caffeine withdrawal headaches.',
          date: getFutureDate(3),
          startTime: '15:00',
          endTime: '15:30',
          timeSlot: '15:00 - 15:30',
          mode: 'In-Person',
          consultationFee: neuroDoctor.consultationFee,
          status: 'Pending',
          paymentStatus: 'Unpaid',
          attendance: 'Pending',
          transactionId: null,
          hasReviewed: false,
          prescription: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        {
          bookingRef: 'AC-2026-0988',
          slotId: null,
          doctorId: String(demoDoctor._id),
          doctorName: demoDoctor.name,
          doctorBmdc: demoDoctor.bmdcNumber,
          department: demoDoctor.department,
          clinicAffiliation: demoDoctor.clinicAffiliation,
          city: demoDoctor.city,
          patientId: String(patientUser._id),
          patientName: 'Nadia Sultana',
          patientEmail: 'nadia.patient@auracare.com',
          contactPhone: '+880 1719-443211',
          symptoms: 'Routine preventive cardiac screening and lipid profile consultation.',
          medicalHistory: 'No prior cardiac disease.',
          date: getPastDate(2, 18).toISOString().split('T')[0],
          startTime: '09:30',
          endTime: '10:00',
          timeSlot: '09:30 - 10:00',
          mode: 'Online',
          consultationFee: demoDoctor.consultationFee,
          status: 'Completed',
          paymentStatus: 'Paid',
          attendance: 'Attended',
          transactionId: 'AURA-SEED-0988',
          hasReviewed: true,
          prescription: null,
          createdAt: getPastDate(2, 16),
          updatedAt: getPastDate(2, 18),
        },
      ];

      const insertedAppts = await collections.appointments.insertMany(sampleAppts);
      const apptIds = Object.values(insertedAppts.insertedIds);

      await collections.payments.insertMany([
        {
          transactionId: 'AURA-SEED-1001',
          bookingRef: 'AC-2026-1001',
          appointmentId: String(apptIds[0]),
          patientId: String(patientUser._id),
          patientName: patientUser.name,
          patientEmail: patientUser.email,
          doctorId: String(demoDoctor._id),
          doctorName: demoDoctor.name,
          department: demoDoctor.department,
          amount: demoDoctor.consultationFee,
          currency: 'BDT',
          paymentStatus: 'Paid',
          gateway: 'SSLCommerz',
          timestamp: getPastDate(0, 8),
          updatedAt: getPastDate(0, 8),
        },
        {
          transactionId: 'AURA-SEED-1002',
          bookingRef: 'AC-2026-1002',
          appointmentId: String(apptIds[1]),
          patientId: String(patientUser._id),
          patientName: patientUser.name,
          patientEmail: patientUser.email,
          doctorId: String(demoDoctor._id),
          doctorName: demoDoctor.name,
          department: demoDoctor.department,
          amount: demoDoctor.consultationFee,
          currency: 'BDT',
          paymentStatus: 'Paid',
          gateway: 'SSLCommerz',
          timestamp: getPastDate(1, 14),
          updatedAt: getPastDate(1, 14),
        },
        {
          transactionId: 'AURA-SEED-0988',
          bookingRef: 'AC-2026-0988',
          appointmentId: String(apptIds[3]),
          patientId: String(patientUser._id),
          patientName: 'Nadia Sultana',
          patientEmail: 'nadia.patient@auracare.com',
          doctorId: String(demoDoctor._id),
          doctorName: demoDoctor.name,
          department: demoDoctor.department,
          amount: demoDoctor.consultationFee,
          currency: 'BDT',
          paymentStatus: 'Paid',
          gateway: 'SSLCommerz',
          timestamp: getPastDate(2, 16),
          updatedAt: getPastDate(2, 16),
        },
      ]);

      // Seed Patient Reviews
      await collections.reviews.insertMany([
        {
          appointmentId: String(apptIds[0]),
          doctorId: String(demoDoctor._id),
          patientId: String(patientUser._id),
          patientName: 'Arafat Karim',
          patientImage: patientUser.image,
          rating: 5,
          comment:
            'Dr. Farhan listened carefully to my blood pressure logs and explained every medication clearly. The digital prescription and PDF invoice were ready right after the call.',
          createdAt: getPastDate(0, 10),
        },
        {
          appointmentId: null,
          doctorId: String(neuroDoctor._id),
          patientId: 'seed-patient-2',
          patientName: 'Samira Chowdhury',
          patientImage: '',
          rating: 5,
          comment:
            'I used the AuraCare AI Assistant for my migraines and booked Dr. Tasnim the same day. Best telehealth experience I have used in Dhaka.',
          createdAt: getPastDate(0, 5),
        },
        {
          appointmentId: null,
          doctorId: String(seededSpecialists[2]._id),
          patientId: 'seed-patient-3',
          patientName: 'Tariqul Islam',
          patientImage: '',
          rating: 5,
          comment:
            'Booking a pediatric slot with Dr. Mahmudul took under two minutes with transparent BDT fees and zero waiting room stress.',
          createdAt: getPastDate(1, 20),
        },
        {
          appointmentId: null,
          doctorId: String(seededSpecialists[3]._id),
          patientId: 'seed-patient-4',
          patientName: 'Maliha Rahman',
          patientImage: '',
          rating: 4.8,
          comment:
            'Dr. Nusrat’s treatment plan cleared my eczema flare-up within two weeks. Very professional and punctual.',
          createdAt: getPastDate(1, 9),
        },
      ]);

      // Seed Saved Specialists / Wishlist for Demo Patient
      await collections.wishlists.insertMany([
        {
          userId: String(patientUser._id),
          doctorId: String(demoDoctor._id),
          createdAt: new Date(),
        },
        {
          userId: String(patientUser._id),
          doctorId: String(neuroDoctor._id),
          createdAt: new Date(),
        },
      ]);
    }

    console.log('✅ AuraCare seed data verified/populated successfully.');
  } catch (error) {
    console.error('❌ Error during AuraCare seed:', error);
    throw error;
  }
}
