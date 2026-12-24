export interface Report {
  id: string;
  userId: string;
  centerId: string | null;
  emergencyType: string;
  latitude: number;
  longitude: number;
  locationAddress: string;
  details: string;
  status: string;
  note: string | null;
  createdAt: string;
  updatedAt: string | null;
}
