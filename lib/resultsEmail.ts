/** Server only. The "email my results" form stays hidden until both settings exist. */
export const resultsEmailEnabled = () =>
  Boolean(process.env.RESEND_API_KEY && process.env.RESULTS_FROM_EMAIL);
