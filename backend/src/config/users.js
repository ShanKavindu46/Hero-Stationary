const users = [
  {
    username: process.env.ADMIN_USERNAME || "admin",
    password: process.env.ADMIN_PASSWORD || "admin123",
    role: "admin",
    name: "Admin"
  },
  {
    username: process.env.EMPLOYEE_USERNAME || "employee",
    password: process.env.EMPLOYEE_PASSWORD || "employee123",
    role: "employee",
    name: "Employee"
  }
];

export function findUser(username) {
  return users.find((user) => user.username === username);
}
