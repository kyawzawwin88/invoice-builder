export interface AppExpectation {
  pkg: string;
  port: number;
  name: string;
  useCase: string;
}

// Written out independently of the app catalog so the test verifies the catalog's values.
export const APPS: AppExpectation[] = [
  { pkg: "@invoice-builder/freelancers", port: 3001, name: "Freelancers", useCase: "Recurring invoices and payment chasing" },
  { pkg: "@invoice-builder/small-business", port: 3002, name: "Small businesses", useCase: "Manual invoicing and reconciliation" },
  { pkg: "@invoice-builder/recruitment", port: 3003, name: "Recruitment agencies", useCase: "Timesheet-based invoicing" },
  { pkg: "@invoice-builder/b2b-services", port: 3004, name: "B2B service agencies", useCase: "Milestone-based billing" },
  { pkg: "@invoice-builder/subcontractors", port: 3005, name: "Subcontractors", useCase: "Progress billing and outstanding payments" },
  { pkg: "@invoice-builder/cross-border", port: 3006, name: "Cross-border businesses", useCase: "Multi-currency billing" },
];
