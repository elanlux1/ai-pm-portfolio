// Gemini failed after its retries. Keep the review in the queue (it is retried on the
// next poll) and email Laura the raw review the first time, so no review is lost.
const src = $('Review or Held Message?').item.json;
const count = Number(src.prior_fail_count || 0) + 1;
const err = $json.error;
return {
  json: {
    review_id: src.review_id,
    batch_no: src.batch_no,
    rating: src.rating,
    age_days: src.age_days,
    posted_at: src.posted_at,
    review_text_clean: src.review_text_clean,
    ai_fail_count: count,
    first_failure: count === 1,
    alert_status: 'ai_failed',
    error_message: typeof err === 'string' ? err : (err && err.message) || 'unknown error',
    classified_at: DateTime.now().setZone('Europe/Madrid').toISO(),
    model: 'models/gemini-3.5-flash-lite / prompt v3',
  },
};
