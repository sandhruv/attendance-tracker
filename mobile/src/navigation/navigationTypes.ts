export type MainTabParamList = {
  Shift: undefined;
  History: undefined;
  Profile: undefined;
  Team: undefined;
  Reports: undefined;
  People: undefined;
};

export type RootStackParamList = {
  Login: undefined;
  Main: undefined;
  EmployeeRoute: {employeeId: string; employeeName: string};
  EmployeeDetail: {employeeId: string};
};
