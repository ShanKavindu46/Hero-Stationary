import { createUser, deleteUser, findUserByUsername, getUsers, updateUserPassword } from "../services/userService.js";
import { httpError, isNonEmptyString, parseId } from "../utils/validation.js";

export async function listUsers(_req, res, next) {
  try {
    const users = await getUsers();
    res.json(users);
  } catch (error) {
    next(error);
  }
}

export async function createUserAccount(req, res, next) {
  const { name, username, password, role } = req.body;

  if (!isNonEmptyString(name) || !isNonEmptyString(username) || !isNonEmptyString(password)) {
    return res.status(400).json({ message: "Name, username, and password are required." });
  }

  const normalizedUsername = username.trim().toLowerCase();
  const trimmedName = name.trim();
  const trimmedPassword = password.trim();

  if (!/^[a-z0-9._-]{3,40}$/i.test(normalizedUsername)) {
    return res.status(400).json({ message: "Username must be 3-40 characters and use only letters, numbers, dots, underscores, or hyphens." });
  }

  if (trimmedPassword.length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters long." });
  }

  if (role !== "admin" && role !== "employee") {
    return res.status(400).json({ message: "Role must be admin or employee." });
  }

  try {
    const existingUser = await findUserByUsername(normalizedUsername);

    if (existingUser) {
      throw httpError(409, "That username is already in use.");
    }

    const user = await createUser({
      name: trimmedName,
      username: normalizedUsername,
      password: trimmedPassword,
      role
    });

    res.status(201).json(user);
  } catch (error) {
    next(error);
  }
}

export async function changeEmployeePassword(req, res, next) {
  const userId = parseId(req.params.id);
  const { password } = req.body;

  if (!userId) {
    return res.status(400).json({ message: "Invalid user id." });
  }

  if (!isNonEmptyString(password) || password.trim().length < 6) {
    return res.status(400).json({ message: "Password must be at least 6 characters long." });
  }

  try {
    const users = await getUsers();
    const user = users.find((entry) => entry.id === userId);

    if (!user) {
      throw httpError(404, "User not found.");
    }

    if (user.role !== "employee") {
      throw httpError(403, "Only employee passwords can be changed from this screen.");
    }

    await updateUserPassword(userId, password.trim());
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function deleteEmployeeAccount(req, res, next) {
  const userId = parseId(req.params.id);

  if (!userId) {
    return res.status(400).json({ message: "Invalid user id." });
  }

  try {
    const users = await getUsers();
    const user = users.find((entry) => entry.id === userId);

    if (!user) {
      throw httpError(404, "User not found.");
    }

    if (user.role !== "employee") {
      throw httpError(403, "Only employee accounts can be deleted from this screen.");
    }

    await deleteUser(userId);
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}
