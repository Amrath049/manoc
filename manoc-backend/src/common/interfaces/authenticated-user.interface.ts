export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: string;
  adminSubRole: string | null;
}
