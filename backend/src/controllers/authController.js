import { findUserByUsername } from "../services/userService.js";
import { verifyPassword } from "../utils/passwords.js";
import { isNonEmptyString } from "../utils/validation.js";
import { signToken } from "../utils/tokens.js";

export async function login(req, res, next) {
  const { username, password } = req.body;

  if (!isNonEmptyString(username) || !isNonEmptyString(password)) {
    return res.status(400).json({ message: "Username and password are required." });
  }

  try {
    const user = await findUserByUsername(username.trim());
    const isValidPassword = user ? await verifyPassword(password, user.passwordHash) : false;

    if (!user || !isValidPassword) {
      return res.status(401).json({ message: "Invalid username or password." });
    }

    const authUser = {
      username: user.username,
      role: user.role,
      name: user.name
    };

    const token = signToken(authUser);

    res.json({
      token,
      user: authUser
    });
  } catch (error) {
    next(error);
  }
}
