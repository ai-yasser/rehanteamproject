export interface MobileUser {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'user' | 'admin';
  status: string;
  biometricEnabled?: boolean;
  hasSafetyPin?: boolean;
}

export interface EmergencyContact {
  _id: string;
  name: string;
  relationship: string;
  phone: string;
  isPrimary: boolean;
}

export interface SOSAlert {
  _id: string;
  status: 'active' | 'acknowledged' | 'resolved' | 'cancelled';
  triggerSource: string;
  initialLocation: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  locationStream: Array<{
    latitude: number;
    longitude: number;
    recordedAt: string;
  }>;
  alertTime: string;
}

export interface SafePlace {
  _id: string;
  name: string;
  category: string;
  address: string;
  contactNo: string;
  coordinates: { type: 'Point'; coordinates: [number, number] };
}

export interface ExternalService {
  _id: string;
  name: string;
  contactNo: string;
  category: string;
  description: string;
}

export interface IncidentReport {
  _id: string;
  incidentType: string;
  title: string;
  description: string;
  locationAddress: string;
  coordinates: { type: 'Point'; coordinates: [number, number] };
  mediaUrl?: string;
  status: 'pending' | 'verified' | 'resolved' | 'rejected';
  createdAt: string;
  userId?: { _id: string; fullName: string };
}

export interface SafetyTip {
  _id: string;
  title: string;
  description: string;
  category: string;
}

export interface CommunityCategory {
  _id: string;
  name: string;
  slug: string;
  description: string;
}

export interface CommunityPost {
  _id: string;
  title: string;
  content: string;
  likesCount: number;
  commentsCount: number;
  likedByMe?: boolean;
  createdAt: string;
  userId?: { _id: string; fullName: string };
  categoryId?: { _id: string; name: string };
}

export interface NotificationItem {
  _id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}
