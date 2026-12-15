const AppError = require('../utils/app-error');

function validate(schemas) {
  return (req, res, next) => {
    req.validated = req.validated || {};
    const issues = [];
    for (const source of ['params', 'query', 'body']) {
      if (!schemas[source]) continue;
      const result = schemas[source].safeParse(req[source] ?? {});
      if (result.success) {
        req.validated[source] = result.data;
      } else {
        for (const issue of result.error.issues) {
          issues.push({ source, field: issue.path.join('.'), message: issue.message });
        }
      }
    }
    if (issues.length) return next(AppError.validation(issues));
    return next();
  };
}

module.exports = validate;
