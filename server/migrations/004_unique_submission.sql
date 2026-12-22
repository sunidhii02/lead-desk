-- One lead per form submission: double-taps/retries reuse the same submission_id.
CREATE UNIQUE INDEX idx_leads_submission_id
  ON leads(submission_id)
  WHERE submission_id IS NOT NULL;