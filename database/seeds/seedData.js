/**
 * Idempotent Karachi / Pakistan seed data for SafeGuard.
 * Populates demo accounts, emergency helplines, nearby safe places,
 * safety tips, community categories/posts, and sample incident reports.
 */

const DEMO_DATA = {
  externalServices: [
    {
      name: 'Police Madadgar 15',
      contactNo: '15',
      category: 'police',
      description: '24/7 Sindh Police emergency response dispatch.',
      region: 'Karachi / Sindh',
    },
    {
      name: 'Rescue 1122',
      contactNo: '1122',
      category: 'rescue',
      description: 'Emergency medical, fire, and rescue response.',
      region: 'Pakistan',
    },
    {
      name: 'Women Protection Helpline',
      contactNo: '1094',
      category: 'women_helpline',
      description: 'Dedicated helpline for women safety, legal aid, and emergency support.',
      region: 'Pakistan',
    },
    {
      name: 'Edhi Ambulance Service',
      contactNo: '115',
      category: 'medical',
      description: 'Nationwide 24/7 rapid ambulance and shelter assistance.',
      region: 'Pakistan',
    },
    {
      name: 'Chhipa Welfare Helpline',
      contactNo: '1020',
      category: 'medical',
      description: 'Karachi 24/7 ambulance & emergency rescue network.',
      region: 'Karachi',
    },
    {
      name: 'CPLC Emergency Desk',
      contactNo: '1102',
      category: 'police',
      description: 'Citizens-Police Liaison Committee Karachi reporting desk.',
      region: 'Karachi',
    },
  ],

  nearbySafePlaces: [
    {
      name: 'Clifton Police Station',
      category: 'police_station',
      address: 'Block 5, Clifton, Karachi',
      coordinates: { type: 'Point', coordinates: [67.0299, 24.8138] },
      contactNo: '021-99250520',
    },
    {
      name: 'Gulshan-e-Iqbal Police Station',
      category: 'police_station',
      address: 'Block 13-D, Gulshan-e-Iqbal, Karachi',
      coordinates: { type: 'Point', coordinates: [67.0822, 24.9207] },
      contactNo: '021-99244055',
    },
    {
      name: 'Aga Khan University Hospital (AKUH)',
      category: 'hospital',
      address: 'National Stadium Road, Karachi',
      coordinates: { type: 'Point', coordinates: [67.0746, 24.8925] },
      contactNo: '021-111-911-911',
    },
    {
      name: 'Jinnah Postgraduate Medical Centre (JPMC)',
      category: 'hospital',
      address: 'Rafiqui H.J. Shaheed Road, Saddar, Karachi',
      coordinates: { type: 'Point', coordinates: [67.0439, 24.8515] },
      contactNo: '021-99201300',
    },
    {
      name: 'Liaquat National Hospital',
      category: 'hospital',
      address: 'Stadium Road, Karachi',
      coordinates: { type: 'Point', coordinates: [67.0684, 24.8891] },
      contactNo: '021-111-456-456',
    },
    {
      name: 'Panah Shelter Home',
      category: 'shelter',
      address: 'Karachi Women Crisis & Safe Shelter Center',
      coordinates: { type: 'Point', coordinates: [67.058, 24.872] },
      contactNo: '021-35861234',
    },
    {
      name: 'Metropolitan University Campus Security Desk',
      category: 'campus_security',
      address: 'Main Campus Gate, North Nazimabad / Gulshan Corridor, Karachi',
      coordinates: { type: 'Point', coordinates: [67.0652, 24.9388] },
      contactNo: '021-36640000',
    },
    {
      name: 'Saddar Women Help Desk',
      category: 'police_station',
      address: 'Preedy Street, Saddar Town, Karachi',
      coordinates: { type: 'Point', coordinates: [67.0281, 24.8615] },
      contactNo: '15',
    },
  ],

  safetyTips: [
    {
      title: 'Share Live Route Before Late-Evening Commutes',
      category: 'Commute Safety',
      description:
        'Before boarding a ride-hailing cab or public transport after sunset, activate Live Location Sharing in SafeGuard so your primary emergency contacts can monitor your path in real time.',
    },
    {
      title: 'Use Offline SMS Fallback in Low-Signal Zones',
      category: 'Emergency Preparedness',
      description:
        'If mobile data drops in basements, highways, or crowded areas, SafeGuard queues your SOS payload and immediately prepares a pre-filled SMS containing your GPS coordinates.',
    },
    {
      title: 'Verify Ride Details & Keep Doors Unlocked Until Departure',
      category: 'Ride-Share Safety',
      description:
        'Cross-check license plate, driver photo, and route before entering. Keep your phone charged above 20% and enable high-accuracy GPS permissions.',
    },
    {
      title: 'Identify Nearby Safe Zones Along Regular Routes',
      category: 'Situational Awareness',
      description:
        'Use the SafeGuard Safe Places map to locate 24/7 hospitals, police help desks, and campus security posts along your university or workplace commute.',
    },
    {
      title: 'Report Streetlight Outages & Unsafe Corners',
      category: 'Community Support',
      description:
        'Logging poorly lit alleys or repeated harassment hotspots helps warn fellow community members and escalates verified hazards to moderators.',
    },
  ],

  communityCategories: [
    {
      name: 'Commute & Transit Alerts',
      slug: 'commute-transit-alerts',
      description: 'Bus stops, ride-hailing experiences, and route safety updates.',
    },
    {
      name: 'Campus & Workplace Safety',
      slug: 'campus-workplace-safety',
      description: 'Safety resources and tips around universities and offices.',
    },
    {
      name: 'Self-Defense & Preparedness',
      slug: 'self-defense-preparedness',
      description: 'Practical safety habits, emergency readiness, and training.',
    },
    {
      name: 'General Support',
      slug: 'general-support',
      description: 'Peer advice, helpline experiences, and community encouragement.',
    },
  ],
};

async function runSeed({ models, bcrypt, encryptPayload }) {
  const {
    User,
    AdminConfig,
    EmergencyContact,
    ExternalService,
    NearbySafePlace,
    SafetyTip,
    CommunityCategory,
    CommunityPost,
    IncidentReport,
    SOSAlert,
    Notification,
  } = models;

  // 1. Admin & Demo User
  const adminPasswordHash = await bcrypt.hash('Admin@SafeGuard2026', 10);
  const userPasswordHash = await bcrypt.hash('SafeUser@2026', 10);

  const admin = await User.findOneAndUpdate(
    { email: 'admin@safeguard.pk' },
    {
      fullName: 'SafeGuard Operations Admin',
      email: 'admin@safeguard.pk',
      phone: '+923001112233',
      passwordHash: adminPasswordHash,
      role: 'admin',
      status: 'active',
      designation: 'Safety Command Moderator',
      isEmailVerified: true,
    },
    { upsert: true, new: true }
  );

  // Single-passcode AdminConfig (uses ADMIN_PASSCODE env var or default)
  const existingAdminCfg = await AdminConfig.findOne({ key: 'primary' });
  if (!existingAdminCfg) {
    const initialPasscode = process.env.ADMIN_PASSCODE || 'Admin@SafeGuard2026';
    const passcodeHash = await bcrypt.hash(initialPasscode, 10);
    await AdminConfig.create({ key: 'primary', passcodeHash, totpEnabled: false });
  }

  const demoUser = await User.findOneAndUpdate(
    { email: 'ayesha@safeguard.pk' },
    {
      fullName: 'Ayesha Khan',
      email: 'ayesha@safeguard.pk',
      phone: '+923214567890',
      passwordHash: userPasswordHash,
      role: 'user',
      status: 'active',
    },
    { upsert: true, new: true }
  );

  // 2. Emergency Contacts for Demo User
  const existingContacts = await EmergencyContact.countDocuments({ userId: demoUser._id });
  if (existingContacts === 0) {
    await EmergencyContact.insertMany([
      {
        userId: demoUser._id,
        name: 'Fatima Khan (Mother)',
        relationship: 'Mother',
        phone: '+923002223344',
        isPrimary: true,
      },
      {
        userId: demoUser._id,
        name: 'Rehan Shahid (Campus Buddy)',
        relationship: 'Friend',
        phone: '+923331234567',
        isPrimary: false,
      },
    ]);
  }

  // 3. External Services
  for (const svc of DEMO_DATA.externalServices) {
    await ExternalService.findOneAndUpdate({ name: svc.name }, svc, { upsert: true });
  }

  // 4. Nearby Safe Places
  for (const place of DEMO_DATA.nearbySafePlaces) {
    await NearbySafePlace.findOneAndUpdate({ name: place.name }, place, { upsert: true });
  }

  // 5. Safety Tips
  for (const tip of DEMO_DATA.safetyTips) {
    await SafetyTip.findOneAndUpdate(
      { title: tip.title },
      { ...tip, createdBy: admin._id },
      { upsert: true }
    );
  }

  // 6. Community Categories & Sample Posts
  const categoryDocs = [];
  for (const cat of DEMO_DATA.communityCategories) {
    const doc = await CommunityCategory.findOneAndUpdate({ slug: cat.slug }, cat, {
      upsert: true,
      new: true,
    });
    categoryDocs.push(doc);
  }

  const existingPosts = await CommunityPost.countDocuments();
  if (existingPosts === 0 && categoryDocs.length > 0) {
    await CommunityPost.insertMany([
      {
        userId: demoUser._id,
        categoryId: categoryDocs[0]._id,
        title: 'Well-lit Shuttle Pickup Point at Shahrah-e-Faisal',
        content:
          'For anyone commuting after 7 PM, the Nursery bus stop side near the pharmacy has bright lighting and security guards on duty.',
        likesCount: 4,
        commentsCount: 1,
      },
      {
        userId: demoUser._id,
        categoryId: categoryDocs[1]._id,
        title: 'Always Keep Emergency Contacts Updated Before Finals Week',
        content:
          'Late lab hours mean traveling home after dark. Make sure two family contacts are saved in SafeGuard so SMS fallback works immediately.',
        likesCount: 7,
        commentsCount: 0,
      },
    ]);
  }

  // 7. Sample Incident Reports (1 verified, 1 pending for Admin moderation demo)
  const existingReports = await IncidentReport.countDocuments();
  if (existingReports === 0) {
    await IncidentReport.insertMany([
      {
        userId: demoUser._id,
        incidentType: 'poor_lighting',
        title: 'Broken Streetlights Near University Road Pedestrian Bridge',
        description:
          'Three consecutive streetlights have been out for 4 days, making the pedestrian crossing very dark after 6:30 PM.',
        locationAddress: 'University Road, Gulshan-e-Iqbal, Karachi',
        coordinates: { type: 'Point', coordinates: [67.0885, 24.9265] },
        status: 'verified',
      },
      {
        userId: demoUser._id,
        incidentType: 'unsafe_area',
        title: 'Isolated Alley Shortcut Behind Commercial Market',
        description:
          'Reported suspicious loitering near the unlit service lane. Recommend taking the main avenue instead.',
        locationAddress: 'Tariq Road Service Lane, Karachi',
        coordinates: { type: 'Point', coordinates: [67.0604, 24.8719] },
        status: 'pending',
      },
    ]);
  }

  // 8. Sample Resolved SOS Alert for Analytics Demo
  const existingSOS = await SOSAlert.countDocuments();
  if (existingSOS === 0) {
    const encrypted = encryptPayload
      ? encryptPayload({ latitude: 24.8925, longitude: 67.0746, address: 'Stadium Road, Karachi' })
      : '';
    await SOSAlert.create({
      userId: demoUser._id,
      status: 'resolved',
      initialLocation: {
        latitude: 24.8925,
        longitude: 67.0746,
        address: 'Stadium Road, Karachi',
        encryptedPayload: encrypted,
      },
      locationStream: [
        {
          latitude: 24.8925,
          longitude: 67.0746,
          address: 'Stadium Road, Karachi',
          encryptedPayload: encrypted,
        },
      ],
      notes: 'Simulated QA drill verified and resolved.',
      resolvedAt: new Date(),
      resolvedBy: admin._id,
    });
  }

  // 9. Welcome Notification
  const existingNotifs = await Notification.countDocuments({ userId: demoUser._id });
  if (existingNotifs === 0) {
    await Notification.create({
      userId: demoUser._id,
      title: 'Welcome to SafeGuard',
      message:
        'Your safety profile is active. Add trusted emergency contacts and test your offline SMS fallback settings.',
      type: 'system',
    });
  }

  return { adminEmail: admin.email, demoUserEmail: demoUser.email };
}

module.exports = { DEMO_DATA, runSeed };
