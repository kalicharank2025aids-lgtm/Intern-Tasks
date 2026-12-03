export const AUTH_COOKIE_NAME = "authToken";
export const AUTH_TOKEN_TTL_MS = 60 * 60 * 1000;

export const getJwtSecret = () => {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not set");
    }

    return process.env.JWT_SECRET;
};

export const authCookieOptions = () => {
    const isProduction = process.env.NODE_ENV === "production";

    return {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        path: "/"
    };
};
