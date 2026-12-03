const logger = (req, res, next) => {
    console.log('url method:',req.method);
    console.log('url:', req.originalUrl);
    next();
};
export default logger;