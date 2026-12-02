import jwt from "jsonwebtoken";

const YETKISIZ = { error: { message: "Unauthorized" } };

export function auth(req, res, next) {
  const header = req.headers.authorization;

  if (typeof header !== "string" || !header.startsWith("Bearer ")) {
    return res.status(401).json(YETKISIZ);
  }

  const token = header.slice("Bearer ".length);
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload?.sub) return res.status(401).json(YETKISIZ);
    req.user = { id: payload.sub };
    next();
  } catch {
    res.status(401).json(YETKISIZ);
  }
}
