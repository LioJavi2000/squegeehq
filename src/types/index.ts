export type CustomerStatus = 'lead' | 'active' | 'recurring' | 'inactive' | 'lost';
export type CustomerType = 'residential' | 'commercial';
export type JobStatus = 'requested' | 'scheduled' | 'in-progress' | 'completed' | 'invoiced' | 'paid' | 'cancelled';
export type RecurringFrequency = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'twice-yearly' | 'annually';
export type InvoiceStatus = 'unpaid' | 'paid' | 'overdue';
export type MapPinStatus = 'sold' | 'interested' | 'not-home' | 'not-interested' | 'callback';
export type PaymentMethod = 'cash' | 'check' | 'card' | 'zelle' | 'venmo' | 'other';
export type ExpenseCategory = 'supplies' | 'gas' | 'equipment' | 'marketing' | 'other';
export type ActivityType =
  | 'customer-added'
  | 'job-completed'
  | 'job-scheduled'
  | 'invoice-paid'
  | 'door-knock'
  | 'customer-converted'
  | 'invoice-created';

export interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
}

export interface PropertyDetails {
  stories: number;
  windowCount: number;
  hasScreens: boolean;
  hasHardWater: boolean;
  accessNotes: string;
}

export interface Customer {
  id?: number;
  name: string;
  phone: string;
  email: string;
  address: Address;
  billingAddress?: Address;
  type: CustomerType;
  status: CustomerStatus;
  notes: string;
  propertyDetails: PropertyDetails;
  preferredContact: 'phone' | 'email' | 'text';
  recurringPlan?: RecurringFrequency;
  createdAt: Date;
  updatedAt: Date;
}

export interface ServiceItem {
  serviceId: number;
  name: string;
  price: number;
  estimatedCost?: number;
}

export interface Job {
  id?: number;
  customerId: number;
  services: ServiceItem[];
  totalPrice: number;
  estimatedCost?: number;
  scheduledDate: Date;
  scheduledTime: string;
  estimatedDuration: number;
  assignedCrew: number[];
  jobNotes: string;
  status: JobStatus;
  isRecurring: boolean;
  recurringFrequency?: RecurringFrequency;
  parentJobId?: number;
  completedAt?: Date;
  clockedInAt?: Date;
  clockedOutAt?: Date;
  photos: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Expense {
  id?: number;
  amount: number;
  category: ExpenseCategory;
  description: string;
  date: Date;
  jobId?: number;
  createdAt: Date;
}

export interface Invoice {
  id?: number;
  jobId: number;
  customerId: number;
  lineItems: ServiceItem[];
  subtotal: number;
  total: number;
  status: InvoiceStatus;
  paymentMethod?: PaymentMethod;
  paidAt?: Date;
  dueDate: Date;
  createdAt: Date;
  notes?: string;
}

export interface MapPin {
  id?: number;
  lat: number;
  lng: number;
  address: string;
  status: MapPinStatus;
  notes: string;
  knockedAt: Date;
  followUpDate?: Date;
  followUpTime?: string;
  convertedToCustomerId?: number;
  neighborhood?: string;
}

export interface CrewMember {
  id?: number;
  name: string;
  phone: string;
  email: string;
  role: string;
  active: boolean;
}

export interface Service {
  id?: number;
  name: string;
  description: string;
  defaultPrice: number;
  category: string;
  active: boolean;
}

export interface ActivityLog {
  id?: number;
  type: ActivityType;
  description: string;
  relatedId?: number;
  relatedType?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

export interface BusinessSettings {
  id?: number;
  name: string;
  phone: string;
  email: string;
  address: Address;
  serviceArea: string;
  logo?: string;
  monthlyGoal?: number;
  venmoPhone?: string;
  zellePhone?: string;
  googleReviewLink?: string;
}
