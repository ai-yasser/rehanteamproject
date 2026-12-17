/**
 * Canonical Mongoose schema definitions for SafeGuard.
 * Uses dependency injection (`initModels(mongoose)`) so both `backend/`
 * and `database/seeds/` share one single source of truth without duplicate models.
 */

function initModels(mongoose) {
  const { Schema } = mongoose;

  if (mongoose.models.User) {
    return {
      User: mongoose.models.User,
      RefreshToken: mongoose.models.RefreshToken,
      AdminConfig: mongoose.models.AdminConfig,
      EmergencyContact: mongoose.models.EmergencyContact,
      Location: mongoose.models.Location,
      SOSAlert: mongoose.models.SOSAlert,
      IncidentReport: mongoose.models.IncidentReport,
      ReportUpdate: mongoose.models.ReportUpdate,
      Notification: mongoose.models.Notification,
      ExternalService: mongoose.models.ExternalService,
      SafetyTip: mongoose.models.SafetyTip,
      CommunityCategory: mongoose.models.CommunityCategory,
      CommunityPost: mongoose.models.CommunityPost,
      PostLike: mongoose.models.PostLike,
      PostComment: mongoose.models.PostComment,
      NearbySafePlace: mongoose.models.NearbySafePlace,
      AppFeedback: mongoose.models.AppFeedback,
    };
  }

  const geoPointSchema = new Schema(
    {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        required: true,
        validate: {
          validator: (arr) => Array.isArray(arr) && arr.length === 2,
          message: 'GeoJSON coordinates must be [longitude, latitude]',
        },
      },
    },
    { _id: false }
  );

  // 1. USER & ADMIN (Slide 21: role User/Admin, status, designation)
  const userSchema = new Schema(
    {
      fullName: { type: String, required: true, trim: true, maxlength: 100 },
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      phone: { type: String, required: true, trim: true, maxlength: 25 },
      passwordHash: { type: String, required: true, select: false },
      profilePicture: { type: String, default: '' },
      role: { type: String, enum: ['user', 'admin'], default: 'user', index: true },
      status: { type: String, enum: ['active', 'suspended'], default: 'active' },
      designation: { type: String, default: '' },
      expoPushToken: { type: String, default: '' },
      safetyPinHash: { type: String, default: '', select: false },
      duressPinHash: { type: String, default: '', select: false },
      biometricEnabled: { type: Boolean, default: false },
      isEmailVerified: { type: Boolean, default: false },
      failedLoginAttempts: { type: Number, default: 0 },
      lockUntil: { type: Date, default: null },
      otpCodeHash: { type: String, default: '', select: false },
      otpExpiresAt: { type: Date, default: null },
    },
    { timestamps: true }
  );

  // 1b. REFRESH TOKEN (Rotating 7-day token family with reuse detection)
  const refreshTokenSchema = new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      tokenHash: { type: String, required: true, unique: true },
      familyId: { type: String, required: true, index: true },
      deviceInfo: { type: String, default: 'android' },
      expiresAt: { type: Date, required: true, index: true },
      revokedAt: { type: Date, default: null },
    },
    { timestamps: true }
  );

  // 1c. ADMIN CONFIG (Single-passcode Web Admin + optional free TOTP 2FA)
  const adminConfigSchema = new Schema(
    {
      key: { type: String, unique: true, default: 'primary' },
      passcodeHash: { type: String, required: true, select: false },
      totpSecret: { type: String, default: '', select: false },
      totpEnabled: { type: Boolean, default: false },
      failedAttempts: { type: Number, default: 0 },
      lockUntil: { type: Date, default: null },
    },
    { timestamps: true }
  );

  // 2. EMERGENCY CONTACT (Slide 18 & 21)
  const emergencyContactSchema = new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      name: { type: String, required: true, trim: true, maxlength: 100 },
      relationship: { type: String, required: true, trim: true, maxlength: 60 },
      phone: { type: String, required: true, trim: true, maxlength: 25 },
      isPrimary: { type: Boolean, default: false },
    },
    { timestamps: true }
  );

  // 3. LOCATION (Slide 6 E2E encryption + Slide 21 Location)
  const locationSchema = new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      coordinates: { type: geoPointSchema, required: true },
      encryptedPayload: { type: String, default: '' }, // AES-256-GCM encrypted JSON {lat,lng,address}
      address: { type: String, default: '' },
      locationType: {
        type: String,
        enum: ['sos', 'live_share', 'check_in'],
        default: 'live_share',
      },
      shareToken: { type: String, index: true },
      expiresAt: { type: Date },
    },
    { timestamps: true }
  );
  locationSchema.index({ coordinates: '2dsphere' });

  // 4. SOS ALERT with nested LocationStream (Slide 10 & Slide 21)
  const locationStreamEntrySchema = new Schema(
    {
      latitude: { type: Number, required: true },
      longitude: { type: Number, required: true },
      address: { type: String, default: '' },
      encryptedPayload: { type: String, default: '' },
      recordedAt: { type: Date, default: Date.now },
    },
    { _id: false }
  );

  const sosAlertSchema = new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      status: {
        type: String,
        enum: ['active', 'acknowledged', 'resolved', 'cancelled'],
        default: 'active',
        index: true,
      },
      triggerSource: {
        type: String,
        enum: ['button', 'offline_sync', 'shake'],
        default: 'button',
      },
      initialLocation: {
        latitude: { type: Number, required: true },
        longitude: { type: Number, required: true },
        address: { type: String, default: '' },
        encryptedPayload: { type: String, default: '' },
      },
      locationStream: { type: [locationStreamEntrySchema], default: [] },
      notifiedContacts: [
        {
          contactId: { type: Schema.Types.ObjectId, ref: 'EmergencyContact' },
          name: String,
          phone: String,
          channel: { type: String, enum: ['push', 'sms_fallback', 'socket'], default: 'socket' },
        },
      ],
      offlineQueuedAt: { type: Date, default: null },
      alertTime: { type: Date, default: Date.now, index: true },
      resolvedAt: { type: Date, default: null },
      resolvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
      notes: { type: String, default: '' },
    },
    { timestamps: true }
  );

  // 5. INCIDENT REPORT (Slide 10, 18, 21)
  const incidentReportSchema = new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      incidentType: {
        type: String,
        enum: ['harassment', 'poor_lighting', 'unsafe_area', 'stalking', 'suspicious_activity', 'other'],
        required: true,
      },
      title: { type: String, required: true, trim: true, maxlength: 140 },
      description: { type: String, required: true, trim: true, maxlength: 2000 },
      locationAddress: { type: String, default: '' },
      coordinates: { type: geoPointSchema, required: true },
      mediaUrl: { type: String, default: '' },
      mediaPublicId: { type: String, default: '' },
      status: {
        type: String,
        enum: ['pending', 'verified', 'resolved', 'rejected'],
        default: 'pending',
        index: true,
      },
    },
    { timestamps: true }
  );
  incidentReportSchema.index({ coordinates: '2dsphere' });

  // 6. REPORT UPDATE (Slide 21: Admin moderation audit trail)
  const reportUpdateSchema = new Schema(
    {
      reportId: { type: Schema.Types.ObjectId, ref: 'IncidentReport', required: true, index: true },
      updatedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      previousStatus: { type: String, required: true },
      newStatus: { type: String, required: true },
      updateNote: { type: String, required: true, trim: true, maxlength: 1000 },
    },
    { timestamps: true }
  );

  // 7. NOTIFICATION (Slide 21)
  const notificationSchema = new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      title: { type: String, required: true, trim: true },
      message: { type: String, required: true, trim: true },
      type: { type: String, enum: ['sos', 'incident', 'system', 'community'], default: 'system' },
      isRead: { type: Boolean, default: false, index: true },
      metadata: { type: Schema.Types.Mixed, default: {} },
    },
    { timestamps: true }
  );

  // 8. EXTERNAL SERVICE (Slide 17 & 21: Emergency Services Directory)
  const externalServiceSchema = new Schema(
    {
      name: { type: String, required: true, trim: true },
      contactNo: { type: String, required: true, trim: true },
      category: { type: String, default: 'emergency' },
      description: { type: String, default: '' },
      region: { type: String, default: 'Karachi / Pakistan' },
      isActive: { type: Boolean, default: true },
    },
    { timestamps: true }
  );

  // 9. SAFETY TIP / CONTENT (Slide 18 & 21)
  const safetyTipSchema = new Schema(
    {
      contentType: { type: String, default: 'safety_tip' },
      title: { type: String, required: true, trim: true, maxlength: 160 },
      description: { type: String, required: true, trim: true },
      category: { type: String, required: true, trim: true, index: true },
      imageUrl: { type: String, default: '' },
      createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
    },
    { timestamps: true }
  );

  // 10. COMMUNITY CATEGORY (Slide 21)
  const communityCategorySchema = new Schema(
    {
      name: { type: String, required: true, trim: true },
      slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
      description: { type: String, default: '' },
    },
    { timestamps: true }
  );

  // 11. COMMUNITY POST (Slide 17 & 21)
  const communityPostSchema = new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      categoryId: { type: Schema.Types.ObjectId, ref: 'CommunityCategory', required: true, index: true },
      title: { type: String, required: true, trim: true, maxlength: 160 },
      content: { type: String, required: true, trim: true, maxlength: 3000 },
      likesCount: { type: Number, default: 0, min: 0 },
      commentsCount: { type: Number, default: 0, min: 0 },
    },
    { timestamps: true }
  );

  // 12. POST LIKE (Slide 21)
  const postLikeSchema = new Schema(
    {
      postId: { type: Schema.Types.ObjectId, ref: 'CommunityPost', required: true },
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true }
  );
  postLikeSchema.index({ postId: 1, userId: 1 }, { unique: true });

  // 13. POST COMMENT (Slide 21)
  const postCommentSchema = new Schema(
    {
      postId: { type: Schema.Types.ObjectId, ref: 'CommunityPost', required: true, index: true },
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
      comment: { type: String, required: true, trim: true, maxlength: 1000 },
    },
    { timestamps: true }
  );

  // 14. NEARBY SAFE PLACE (Slide 17 & 21)
  const nearbySafePlaceSchema = new Schema(
    {
      name: { type: String, required: true, trim: true },
      category: {
        type: String,
        enum: ['police_station', 'hospital', 'shelter', 'campus_security'],
        required: true,
      },
      address: { type: String, required: true, trim: true },
      coordinates: { type: geoPointSchema, required: true },
      contactNo: { type: String, default: '' },
      isVerified: { type: Boolean, default: true },
    },
    { timestamps: true }
  );
  nearbySafePlaceSchema.index({ coordinates: '2dsphere' });

  // 15. APP FEEDBACK (Slide 17: Rate App / Feedback)
  const appFeedbackSchema = new Schema(
    {
      userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
      rating: { type: Number, required: true, min: 1, max: 5 },
      comment: { type: String, default: '', maxlength: 1000 },
    },
    { timestamps: true }
  );

  return {
    User: mongoose.model('User', userSchema),
    RefreshToken: mongoose.model('RefreshToken', refreshTokenSchema),
    AdminConfig: mongoose.model('AdminConfig', adminConfigSchema),
    EmergencyContact: mongoose.model('EmergencyContact', emergencyContactSchema),
    Location: mongoose.model('Location', locationSchema),
    SOSAlert: mongoose.model('SOSAlert', sosAlertSchema),
    IncidentReport: mongoose.model('IncidentReport', incidentReportSchema),
    ReportUpdate: mongoose.model('ReportUpdate', reportUpdateSchema),
    Notification: mongoose.model('Notification', notificationSchema),
    ExternalService: mongoose.model('ExternalService', externalServiceSchema),
    SafetyTip: mongoose.model('SafetyTip', safetyTipSchema),
    CommunityCategory: mongoose.model('CommunityCategory', communityCategorySchema),
    CommunityPost: mongoose.model('CommunityPost', communityPostSchema),
    PostLike: mongoose.model('PostLike', postLikeSchema),
    PostComment: mongoose.model('PostComment', postCommentSchema),
    NearbySafePlace: mongoose.model('NearbySafePlace', nearbySafePlaceSchema),
    AppFeedback: mongoose.model('AppFeedback', appFeedbackSchema),
  };
}

module.exports = { initModels };
