export interface Report {
  id: string;
  userId: string | null;
  centerId: string | null;
  emergencyType: string;
  latitude: number;
  longitude: number;
  locationAccuracy?: number | null;
  locationAddress: string;
  details: string;
  status: string;
  severity?: string;
  note: string | null;
  createdAt: string;
  updatedAt: string | null;
}

export type ReportEventType =
  | 'created'
  | 'status_changed'
  | 'assigned'
  | 'location_updated'
  | 'cancelled';

export interface ReportEvent {
  type: ReportEventType;
  fromStatus: string | null;
  toStatus: string | null;
  centerId: string | null;
  note: string | null;
  createdAt: string;
}
