import { Employee } from '~/models/employee.model';

export interface EmployeeSectionProps {
  employee: Employee;
  isOpen: boolean;
  onToggle: () => void;
  onDirtyChange: (isDirty: boolean) => void;
}
