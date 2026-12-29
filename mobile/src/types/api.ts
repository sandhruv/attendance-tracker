export type UserRole = 'employee' | 'hr';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: User;
}

export interface AttendanceSession {
  session_id: string;
  status: 'checked_in' | 'checked_out';
  check_in_time: string;
  check_out_time: string | null;
  duration_minutes: number | null;
}

export interface AttendancePage {
  items: AttendanceSession[];
  page: number;
  page_size: number;
  total: number;
}

export interface ActiveEmployee {
  employee_id: string;
  name: string;
  email: string;
  status: 'checked_in' | 'checked_out';
  session_id: string | null;
  check_in_time: string | null;
  latitude: number | null;
  longitude: number | null;
  accuracy: number | null;
  last_updated: string | null;
  location_freshness: 'recent' | 'stale' | 'unavailable';
}

export interface ActiveEmployeePage {
  total_employees: number;
  checked_in_count: number;
  checked_out_count: number;
  stale_location_count: number;
  items: ActiveEmployee[];
  page: number;
  page_size: number;
  total: number;
}

export interface RoutePoint {
  latitude: number;
  longitude: number;
  timestamp: string;
  accuracy: number | null;
  event_type: string;
  suspicious: boolean;
}

export interface EmployeeRoute {
  employee_id: string;
  employee_name: string;
  session_id: string;
  status: 'checked_in' | 'checked_out';
  check_in_time: string;
  check_out_time: string | null;
  duration_minutes: number | null;
  points: RoutePoint[];
  page: number;
  page_size: number;
  total_points: number;
}

export interface EmployeeDayRoutes {
  employee_id: string;
  employee_name: string;
  date: string;
  sessions: EmployeeRoute[];
}


export interface EmployeePublic {
  id: string;
  name: string;
  email: string;
  role: 'employee' | 'hr';
  is_active: boolean;
  created_at: string;
}

export interface EmployeeListPage {
  items: EmployeePublic[];
  page: number;
  page_size: number;
  total: number;
}

export interface AttendanceSummaryRow {
  employee_id: string;
  employee_name: string;
  email: string;
  session_id: string;
  check_in_time: string;
  check_out_time: string | null;
  duration_minutes: number | null;
  status: 'checked_in' | 'checked_out';
  location_count: number;
  late: boolean;
}

export interface AttendanceSummaryPage {
  items: AttendanceSummaryRow[];
  page: number;
  page_size: number;
  total: number;
}


export type LeaveType = 'annual' | 'sick' | 'unpaid' | 'other';
export type LeaveStatus = 'pending' | 'approved' | 'rejected';

export interface LeavePublic {
  id: string;
  employee_id: string;
  employee_name: string;
  employee_email: string;
  start_date: string;
  end_date: string;
  type: LeaveType;
  reason: string;
  status: LeaveStatus;
  review_note: string | null;
  created_at: string;
}

export interface LeavePage {
  items: LeavePublic[];
  page: number;
  page_size: number;
  total: number;
}
