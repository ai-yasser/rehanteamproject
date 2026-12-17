/**
 * Reusable Zod request body validation middleware.
 */
function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      }));
      return res.status(400).json({ error: 'Validation failed.', details });
    }
    req.validatedBody = parsed.data;
    next();
  };
}

module.exports = { validateBody };
