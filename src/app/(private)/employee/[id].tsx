import { useLocalSearchParams } from 'expo-router';

import { EmployeeScreen } from '~/screens/employee/employee.view';

export default function EmployeeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EmployeeScreen employeeId={id} />;
}
