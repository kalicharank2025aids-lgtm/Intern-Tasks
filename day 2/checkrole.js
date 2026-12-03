
const checkRole = (...allowedRoles) => (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.roles)) {
        return res.status(403).json({ message: "Access denied" });
    }

    next();
};

export default checkRole;