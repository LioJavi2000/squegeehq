import Dexie, { type Table } from 'dexie';
import type {
  Customer,
  Job,
  Invoice,
  MapPin,
  CrewMember,
  Service,
  ActivityLog,
  BusinessSettings,
} from '../types';

export class SqueegeeDB extends Dexie {
  customers!: Table<Customer>;
  jobs!: Table<Job>;
  invoices!: Table<Invoice>;
  mapPins!: Table<MapPin>;
  crewMembers!: Table<CrewMember>;
  services!: Table<Service>;
  activityLog!: Table<ActivityLog>;
  settings!: Table<BusinessSettings>;

  constructor() {
    super('SqueegeeHQ');

    this.version(1).stores({
      customers: '++id, name, status, type, createdAt',
      jobs: '++id, customerId, status, scheduledDate, createdAt',
      invoices: '++id, jobId, customerId, status, dueDate, createdAt',
      mapPins: '++id, status, knockedAt',
      crewMembers: '++id, name, active',
      services: '++id, name, category, active',
      activityLog: '++id, type, createdAt',
      settings: '++id',
    });
  }
}

export const db = new SqueegeeDB();
