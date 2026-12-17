export interface UserRecord {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'user' | 'admin';
  status: 'active' | 'suspended';
  createdAt: string;
}

export interface LocationStreamEntry {
  latitude: number;
  longitude: number;
  address?: string;
  recordedAt: string;
}

export interface SOSAlertRecord {
  _id: string;
  userId: {
    _id: string;
    fullName: string;
    email: string;
    phone: string;
  };
  status: 'active' | 'acknowledged' | 'resolved' | 'cancelled';
  triggerSource: 'button' | 'offline_sync' | 'shake';
  initialLocation: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  locationStream: LocationStreamEntry[];
  notifiedContacts: Array<{ name: string; phone: string; channel: string }>;
  alertTime: string;
  resolvedAt?: string | null;
  notes?: string;
}

export interface IncidentReportRecord {
  _id: string;
  userId: {
    _id: string;
    fullName: string;
    email?: string;
    phone?: string;
  };
  incidentType: string;
  title: string;
  description: string;
  locationAddress: string;
  coordinates: { type: 'Point'; coordinates: [number, number] };
  mediaUrl?: string;
  status: 'pending' | 'verified' | 'resolved' | 'rejected';
  createdAt: string;
}

export interface AnalyticsSummary {
  totalUsers: number;
  activeSOS: number;
  totalSOS: number;
  pendingIncidents: number;
  verifiedIncidents: number;
  totalIncidents: number;
  averageRating: number;
  feedbackCount: number;
  incidentsByType?: Array<{ _id: string; count: number }>;
  sosByStatus?: Array<{ _id: string; count: number }>;
}

export interface SafetyTipRecord {
  _id: string;
  title: string;
  description: string;
  category: string;
}

export interface SafePlaceRecord {
  _id: string;
  name: string;
  category: string;
  address: string;
  contactNo: string;
  coordinates: { type: 'Point'; coordinates: [number, number] };
}

export interface ExternalServiceRecord {
  _id: string;
  name: string;
  contactNo: string;
  category: string;
  description: string;
  region: string;
}
